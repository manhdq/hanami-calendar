// Hana, the calendar chat bot.
// Step 1: the LLM classifies the intent and extracts structured data (JSON).
// Step 2: code queries / changes the calendar; for questions the LLM writes the
//         answer from the retrieved events only.
const E = require('./shared/events');

const BOT_NAME = 'Hana';
const REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];
const HISTORY_TURNS = 6;
const MAX_QUERY_DAYS = 400;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const isDate = (s) => typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(E.fromKey(s).getTime());
const normTime = (t) => {
  if (typeof t !== 'string') return '';
  const m = t.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const v = `${m[1].padStart(2, '0')}:${m[2]}`;
  return TIME_RE.test(v) ? v : '';
};

/** Reference table of dates so the model does not have to do date arithmetic. */
function dateTable(now) {
  const today = E.startOfDay(now);
  const monday = E.addDays(today, -((today.getDay() + 6) % 7));
  const weekName = ['tuần này', 'tuần sau', '2 tuần nữa', '3 tuần nữa', '4 tuần nữa', '5 tuần nữa'];
  const lines = [];
  for (let w = 0; w < weekName.length; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const day = E.addDays(monday, w * 7 + d);
      const key = E.toKey(day);
      let tag = '';
      const diff = E.daysBetween(today, day);
      if (diff === 0) tag = ' (HÔM NAY)';
      else if (diff === 1) tag = ' (ngày mai)';
      else if (diff === 2) tag = ' (ngày kia)';
      else if (diff === -1) tag = ' (hôm qua)';
      days.push(`${E.WEEKDAYS_VI[day.getDay()]} ${key}${tag}`);
    }
    lines.push(`- ${weekName[w]}: ${days.join(', ')}`);
  }
  return lines.join('\n');
}

function eventLine(ref, ev) {
  return `${ref} | ${ev.title} | bắt đầu ${ev.date} (${E.WEEKDAYS_VI[E.fromKey(ev.date).getDay()]}) | ${ev.time || 'cả ngày'}`
    + ` | lặp: ${ev.repeat || 'none'}${ev.weekdays?.length ? ` weekdays=${JSON.stringify(ev.weekdays)}` : ''}${ev.until ? ` đến ${ev.until}` : ''} | nhắc: ${ev.remind} phút`
    + `${ev.note ? ` | ghi chú: ${ev.note}` : ''}`;
}

function describe(ev) {
  const rep = ev.repeat && ev.repeat !== 'none'
    ? `, lặp ${E.repeatLabel(ev)}${ev.until ? ` đến ${E.formatDayVi(ev.until)}` : ' (không giới hạn)'}`
    : '';
  const from = ev.repeat === 'weekly' && ev.weekdays?.length ? 'từ ' : '';
  return `「${ev.title}」 · ${from}${E.formatDayVi(ev.date)}${ev.time ? ` lúc ${ev.time}` : ' (cả ngày)'}${rep}`;
}

function intentPrompt(now, refs) {
  const list = refs.length ? refs.map(([ref, ev]) => eventLine(ref, ev)).join('\n') : '(chưa có sự kiện nào)';
  return `Bạn là ${BOT_NAME}, trợ lý lịch dễ thương (phong cách anime, xưng "mình", gọi người dùng là "bạn").
Nhiệm vụ: đọc tin nhắn MỚI NHẤT của người dùng (có thể dựa vào hội thoại trước) và trả về DUY NHẤT một object JSON, không giải thích.

Bây giờ: ${E.WEEKDAYS_VI[now.getDay()]} ${E.toKey(now)}, ${E.pad(now.getHours())}:${E.pad(now.getMinutes())}.
Bảng ngày để tra (tuần bắt đầu từ thứ hai):
${dateTable(now)}

Sự kiện đang có trong lịch (mã | tên | ngày bắt đầu | giờ | lặp | nhắc | ghi chú):
${list}

Các intent:
- "greeting": chào hỏi, cảm ơn, hỏi bạn là ai, tán gẫu ngắn.
- "query": hỏi về lịch (hôm nay/tuần này/tháng sau có gì, khi nào có sự kiện X, còn bao lâu nữa...).
- "add": thêm sự kiện mới.
- "update": sửa sự kiện đã có (đổi giờ, ngày, tên, ghi chú, kiểu lặp...).
- "delete": xóa sự kiện đã có.
- "other": việc không liên quan tới lịch.

Định dạng JSON:
{
  "intent": "greeting|query|add|update|delete|other",
  "reply": "câu trả lời ngắn, thân thiện, tiếng Việt (chỉ cần cho greeting và other)",
  "query": {"from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "keyword": "từ khóa tên sự kiện hoặc null"},
  "events": [{"title": "...", "date": "YYYY-MM-DD", "time": "HH:MM hoặc null nếu cả ngày", "repeat": "none|daily|weekly|monthly|yearly", "weekdays": [], "until": "YYYY-MM-DD hoặc null", "remind": 15, "note": ""}],
  "target": ["E1"],
  "changes": {"title": "...", "date": "YYYY-MM-DD", "time": "HH:MM hoặc null", "repeat": "...", "weekdays": [], "until": "...", "remind": 15, "note": "..."}
}

Quy tắc:
- Chỉ điền các trường liên quan tới intent: query→"query"; add→"events"; update→"target"+"changes" (chỉ trường cần đổi); delete→"target".
- Ngày luôn dạng YYYY-MM-DD, tra trong bảng ngày ở trên. Giờ dạng 24h HH:MM ("3h chiều" = "15:00", "8h tối" = "20:00").
- Lặp: "mỗi tuần/hằng tuần/thứ X hàng tuần" = weekly, "hằng tháng/ngày X mỗi tháng" = monthly, "hằng năm/sinh nhật/kỷ niệm" = yearly. "date" là lần đầu tiên diễn ra (từ hôm nay trở đi). Lặp không giới hạn thì "until" = null; nếu người dùng nói "trong 2 năm" thì "until" = ngày tương ứng.
- Lặp hằng tuần vào NHIỀU thứ (vd "thứ 2, 4, 6 hàng tuần") thì tạo MỘT sự kiện repeat = "weekly" với "weekdays" là danh sách số thứ: 0 = Chủ nhật, 1 = Thứ hai, 2 = Thứ ba, 3 = Thứ tư, 4 = Thứ năm, 5 = Thứ sáu, 6 = Thứ bảy (vd [1, 3, 5]); "date" là ngày gần nhất trong các thứ đó. Lặp 1 thứ/tuần thì "weekdays": [].
- "remind" là số phút nhắc trước: mặc định 15; "nhắc trước 1 tiếng" = 60; "nhắc trước 1 ngày" = 1440; "không cần nhắc" = -1.
- query: nếu người dùng không nói khoảng thời gian thì from = hôm nay, to = hôm nay + 14 ngày. "khi nào có X" thì from = hôm nay, to = hôm nay + 365 ngày và keyword = X.
- update/delete: "target" là mã (E1, E2...) của sự kiện khớp nhất trong danh sách. Nếu không tìm thấy sự kiện nào khớp thì để "target": [].
- Một tin nhắn có thể thêm nhiều sự kiện cùng lúc.`;
}

function answerPrompt(now, question, from, to, occurrences) {
  const data = occurrences.length
    ? occurrences.map((o) => `- ${E.formatDayVi(o.date)} (${E.relativeLabel(o.date, now)}): ${o.event.time || 'cả ngày'} · ${o.event.title}`
      + `${o.event.repeat !== 'none' ? ` (lặp ${E.repeatLabel(o.event)})` : ''}${o.event.note ? ` · ghi chú: ${o.event.note}` : ''}`).join('\n')
    : '(không có sự kiện nào)';
  return [
    {
      role: 'system',
      content: `Bạn là ${BOT_NAME}, trợ lý lịch dễ thương, xưng "mình", gọi người dùng là "bạn", trả lời tiếng Việt ngắn gọn (tối đa khoảng 8 dòng), có thể thêm 1 emoji 🌸.
Đây là lịch CỦA NGƯỜI DÙNG: nói "bạn có...", "sinh nhật mẹ bạn...", không nói như thể đó là lịch của mình. Không dùng markdown đậm (**), chỉ gạch đầu dòng "•".
Bây giờ: ${E.formatDayVi(E.toKey(now))}, ${E.pad(now.getHours())}:${E.pad(now.getMinutes())}.
Chỉ dùng dữ liệu lịch dưới đây (khoảng ${E.formatDayVi(from)} → ${E.formatDayVi(to)}), không bịa thêm sự kiện:
${data}`,
    },
    { role: 'user', content: question },
  ];
}

class Bot {
  constructor(store, llm) {
    this.store = store;
    this.llm = llm;
    this.history = []; // [{role, content}]
  }

  _remember(user, reply) {
    this.history.push({ role: 'user', content: user }, { role: 'assistant', content: reply });
    this.history = this.history.slice(-HISTORY_TURNS * 2);
  }

  /**
   * Returns { reply, changes: [{ before: Event|null, after: Event|null }] }.
   * `changes` lets the UI offer an undo.
   */
  async handle(text, now = new Date()) {
    const events = this.store.listEvents();
    const refs = events.map((ev, i) => [`E${i + 1}`, ev]);
    const byRef = new Map(refs);

    let parsed;
    try {
      parsed = await this.llm.chatJson([
        { role: 'system', content: intentPrompt(now, refs) },
        ...this.history,
        { role: 'user', content: text },
      ]);
    } catch (err) {
      console.error('bot intent:', err.message);
      return { reply: `Huhu, mình không kết nối được tới bộ não LLM (｡•́︿•̀｡)\n${err.message}`, changes: [], error: true };
    }

    let result;
    switch (parsed.intent) {
      case 'query': result = await this._query(text, parsed.query || {}, now); break;
      case 'add': result = this._add(parsed.events || []); break;
      case 'update': result = this._update(parsed.target || [], parsed.changes || {}, byRef); break;
      case 'delete': result = this._delete(parsed.target || [], byRef); break;
      default:
        result = { reply: parsed.reply || 'Chào bạn~ Mình là Hana 🌸 Bạn muốn xem hay đặt lịch gì nào?', changes: [] };
    }
    this._remember(text, result.reply);
    return result;
  }

  async _query(question, q, now) {
    const today = E.startOfDay(now);
    let from = isDate(q.from) ? E.fromKey(q.from) : today;
    let to = isDate(q.to) ? E.fromKey(q.to) : E.addDays(today, 14);
    if (to < from) [from, to] = [to, from];
    if (E.daysBetween(from, to) > MAX_QUERY_DAYS) to = E.addDays(from, MAX_QUERY_DAYS);

    let occ = E.occurrencesInRange(this.store.listEvents(), from, to);
    const kw = typeof q.keyword === 'string' ? q.keyword.trim().toLowerCase() : '';
    if (kw) {
      const hits = occ.filter((o) => `${o.event.title} ${o.event.note}`.toLowerCase().includes(kw));
      if (hits.length) occ = hits; // keyword too strict → fall back to the whole range
    }
    occ = occ.slice(0, 40);

    const fromKey = E.toKey(from);
    const toKey = E.toKey(to);
    try {
      const reply = await this.llm.chat(answerPrompt(now, question, fromKey, toKey, occ), { temperature: 0.3, maxTokens: 500 });
      if (reply) return { reply, changes: [] };
    } catch (err) {
      console.error('bot answer:', err.message);
    }
    // Fallback: plain list.
    const lines = occ.map((o) => `• ${E.formatDayVi(o.date)} ${o.event.time || '(cả ngày)'} — ${o.event.title}`);
    return {
      reply: lines.length
        ? `Từ ${E.formatDayVi(fromKey)} đến ${E.formatDayVi(toKey)} bạn có:\n${lines.join('\n')}`
        : `Từ ${E.formatDayVi(fromKey)} đến ${E.formatDayVi(toKey)} chưa có sự kiện nào~ 🌸`,
      changes: [],
    };
  }

  _clean(raw, base = {}) {
    const ev = { ...base };
    if (typeof raw.title === 'string' && raw.title.trim()) ev.title = raw.title.trim().slice(0, 120);
    if (isDate(raw.date)) ev.date = raw.date;
    if ('time' in raw) ev.time = normTime(raw.time);
    if (REPEATS.includes(raw.repeat)) ev.repeat = raw.repeat;
    if ('until' in raw) ev.until = isDate(raw.until) ? raw.until : '';
    if (Array.isArray(raw.weekdays)) ev.weekdays = raw.weekdays;
    if (Number.isFinite(Number(raw.remind)) && raw.remind !== null && raw.remind !== '') {
      ev.remind = Math.max(-1, Math.min(10080, Math.round(Number(raw.remind))));
    }
    if (typeof raw.note === 'string') ev.note = raw.note.trim().slice(0, 1000);
    return ev;
  }

  _add(list) {
    const changes = [];
    const skipped = [];
    for (const raw of list.slice(0, 10)) {
      const ev = this._clean(raw, { remind: 15, repeat: 'none', note: '', time: '' });
      if (!ev.title || !ev.date) { skipped.push(raw.title || '(không rõ)'); continue; }
      changes.push({ before: null, after: this.store.saveEvent(ev) });
    }
    if (!changes.length) {
      return { reply: 'Mình chưa rõ tên hoặc ngày của sự kiện nè (・・;) Bạn nói lại giúp mình, ví dụ: "thêm họp nhóm 9h sáng thứ 2 tuần sau" nha.', changes };
    }
    const lines = changes.map((c) => `✿ ${describe(c.after)}`);
    if (skipped.length) lines.push(`(Bỏ qua vì thiếu ngày: ${skipped.join(', ')})`);
    return { reply: `Mình đã thêm vào lịch rồi nha 🌸\n${lines.join('\n')}`, changes };
  }

  _targets(target, byRef) {
    const ids = Array.isArray(target) ? target : [target];
    return ids.map((r) => byRef.get(String(r).trim().toUpperCase())).filter(Boolean);
  }

  _update(target, changesRaw, byRef) {
    const found = this._targets(target, byRef);
    if (!found.length) {
      return { reply: 'Mình không tìm thấy sự kiện bạn muốn sửa (´･ω･`) Bạn nói rõ tên hoặc ngày của sự kiện giúp mình nhé.', changes: [] };
    }
    const changes = found.map((before) => {
      const next = this._clean(changesRaw, before);
      if (next.repeat === 'none') next.until = '';
      return { before: { ...before }, after: this.store.saveEvent(next) };
    });
    return {
      reply: `Đã sửa xong rồi nè ✨\n${changes.map((c) => `✿ ${describe(c.after)}`).join('\n')}`,
      changes,
    };
  }

  _delete(target, byRef) {
    const found = this._targets(target, byRef);
    if (!found.length) {
      return { reply: 'Mình không thấy sự kiện nào khớp để xóa cả (・_・;) Bạn kiểm tra lại tên giúp mình nha.', changes: [] };
    }
    const changes = found.map((before) => {
      this.store.deleteEvent(before.id);
      return { before: { ...before }, after: null };
    });
    return {
      reply: `Mình đã xóa khỏi lịch rồi nha 🍃\n${changes.map((c) => `✿ ${describe(c.before)}`).join('\n')}`,
      changes,
    };
  }

  /** Revert a list of changes returned by handle(). */
  undo(changes) {
    for (const { before, after } of [...changes].reverse()) {
      if (before) this.store.saveEvent(before); // restores edited or deleted event
      else if (after) this.store.deleteEvent(after.id);
    }
  }
}

module.exports = { Bot, dateTable, intentPrompt };
