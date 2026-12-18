/* global setupPetals */
const $ = (id) => document.getElementById(id);
let settings = {};
let avatarSrc = 'hana.svg';
let busy = false;

function addMessage(role, text, { undoId, error } = {}) {
  const row = document.createElement('div');
  row.className = `msg ${role}${error ? ' err' : ''}`;
  if (role === 'bot') {
    const mini = document.createElement('img');
    mini.className = 'mini';
    mini.src = avatarSrc;
    row.appendChild(mini);
  }
  const bubble = document.createElement('div');
  bubble.className = 'text';
  bubble.textContent = text;
  if (undoId) {
    const btn = document.createElement('button');
    btn.className = 'undo';
    btn.textContent = '↶ Hoàn tác';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const ok = await window.sakura.undoBot(undoId);
      btn.textContent = ok ? '✓ Đã hoàn tác' : 'Không hoàn tác được';
    });
    bubble.appendChild(btn);
  }
  row.appendChild(bubble);
  $('msgs').appendChild(row);
  $('msgs').scrollTop = $('msgs').scrollHeight;
  return row;
}

function showTyping() {
  const row = addMessage('bot', '');
  row.querySelector('.text').innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
  return row;
}

async function send(text) {
  text = text.trim();
  if (!text || busy) return;
  busy = true;
  $('send').disabled = true;
  $('status').textContent = 'Hana đang nghĩ…';
  addMessage('user', text);
  const typing = showTyping();
  try {
    const res = await window.sakura.askBot(text);
    typing.remove();
    addMessage('bot', res.reply, { undoId: res.undoId, error: res.error });
  } catch (err) {
    typing.remove();
    addMessage('bot', `Ối, có lỗi rồi (╥﹏╥)\n${err.message}`, { error: true });
  } finally {
    busy = false;
    $('send').disabled = false;
    $('status').textContent = 'Trợ lý lịch của bạn ✿';
    $('input').focus();
  }
}

async function applySettings() {
  settings = await window.sakura.getSettings();
  document.documentElement.style.zoom = String(settings.botScale || 1);
  document.body.classList.toggle('open', settings.botOpen);
  applyWhipMode(Boolean(settings.whipMode) && !settings.botOpen);
  // Bubble: full-body sprite (custom picture, or the default Hana chibi).
  // Chat avatar: the custom picture, or Hana's face.
  avatarSrc = settings.botAvatar || 'hana.svg';
  $('bubbleImg').src = settings.botAvatar || 'hana-full.svg';
  for (const img of [$('avatarImg'), ...document.querySelectorAll('.msg .mini')]) img.src = avatarSrc;
  setupPetals($('petals'), settings.petals && settings.botOpen, 6);
  if (settings.botOpen) setTimeout(() => $('input').focus(), 50);
}

/**
 * Drag to move: the mascot, or the chat header (not its buttons). The main
 * process moves the window by the mouse offset since the press. A press that
 * moves less than a few pixels is still a click.
 */
function draggable(el, onClick) {
  let start = null;
  let moved = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || whipOn() || e.target.closest('button:not(.bubble)')) return;
    start = { x: e.screenX, y: e.screenY };
    moved = false;
    e.preventDefault(); // no native image drag / text selection (they cancel the pointer)
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!start) return;
    if (!moved && Math.hypot(e.screenX - start.x, e.screenY - start.y) > 4) {
      moved = true;
      document.body.classList.add('dragging');
      window.sakura.dragBot('start');
    }
    if (moved) window.sakura.dragBot('move', e.screenX - start.x, e.screenY - start.y);
  });
  const stop = (e) => {
    if (!start) return;
    const { x, y } = start;
    start = null;
    if (moved) {
      // A cancelled pointer has no usable position: keep where the last move put it.
      if (e.type === 'pointerup') window.sakura.dragBot('end', e.screenX - x, e.screenY - y);
      else window.sakura.dragBot('end');
      document.body.classList.remove('dragging');
    } else if (e.type === 'pointerup' && onClick) {
      onClick();
    }
  };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
}

// The mascot opens the chat on a click (keyboard: Enter / Space).
draggable($('bubble'), () => window.sakura.setBotOpen(true));
$('bubble').addEventListener('click', (e) => {
  if (e.detail === 0 && !whipOn()) window.sakura.setBotOpen(true); // keyboard activation only
});
draggable(document.querySelector('.chat-head'));
// Right-click the mascot / avatar: chat, whip mode, picture, size…
for (const el of [$('bubble'), $('avatarImg').parentElement]) {
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    window.sakura.openBotMenu();
  });
}

// ---------------------------------------------------------- "Vụt roi" ----

const OUCH = [
  'Á!', 'Đau quá!', 'Ui da~', 'Á á á!', 'Huhu…', 'Ối!', 'Đừng mà~', 'Đau đó nha!',
  'Hic (╥﹏╥)', 'Em xin lỗi mà!', 'Ui ui ui!', 'Tha cho em~', 'Ứ ừ…', 'Đau đau đau!',
];
const MISS = ['Hụt rồi~ 😝', 'Hehe, không trúng!', 'Lêu lêu~', 'Né được nè!', 'Trượt rồi nha~'];
const pick = (list, not) => {
  let x;
  do x = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && x === not);
  return x;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

/** Tiny synthesized "vút" + "chát" (no sound files). */
let audio;
function whipSound(hit) {
  try {
    audio = audio || new AudioContext();
    const t = audio.currentTime;
    const noise = audio.createBuffer(1, audio.sampleRate * 0.4, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const play = (start, dur, f0, f1, vol) => {
      const src = audio.createBufferSource();
      src.buffer = noise;
      const bp = audio.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(f0, start);
      bp.frequency.exponentialRampToValueAtTime(f1, start + dur);
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(bp).connect(g).connect(audio.destination);
      src.start(start, 0, dur);
    };
    play(t, 0.22, 500, 3500, 0.12); // vút
    if (hit) play(t + 0.26, 0.08, 2500, 1200, 0.35); // chát
  } catch {
    /* no audio: the show goes on silently */
  }
}

/*
 * Whip mode: the whip replaces the cursor over the bot window, its lash tip
 * on the pointer. Each click swings it down onto that spot: a hit on the
 * mascot makes it flinch and whine, a miss gets teased.
 */
const TIP = { x: 6, y: 54 }; // lash tip inside whip.svg (130 × 110)
const REST = { x: 70, y: 118 }; // where the whip waits when the pointer is away
let whipX = REST.x;
let whipY = REST.y;
let ouchTimer;
let tearTimer;
let lastLine;

const whipOn = () => document.body.classList.contains('whip-mode');
const zoom = () => Number(document.documentElement.style.zoom) || 1;

function placeWhip(x, y) {
  whipX = x;
  whipY = y;
  $('whip').style.left = `${x - TIP.x}px`;
  $('whip').style.top = `${y - TIP.y}px`;
}

function say(text) {
  $('ouch').textContent = text;
  restart($('ouch'), 'show');
  clearTimeout(ouchTimer);
  ouchTimer = setTimeout(() => $('ouch').classList.remove('show'), 1400);
}

/** Is (x, y) — viewport pixels — on the mascot? (a bit inside its box) */
function onMascot(x, y) {
  const r = $('bubble').getBoundingClientRect();
  const m = 10 * zoom();
  return x > r.left + m && x < r.right - m && y > r.top + m && y < r.bottom - m / 2;
}

function swing(e) {
  const hit = onMascot(e.clientX, e.clientY);
  const at = { x: whipX, y: whipY };
  restart($('whip'), 'swing');
  whipSound(hit);
  setTimeout(() => {
    if (!hit) {
      if (Math.random() < 0.5) say(pick(MISS, lastLine));
      return;
    }
    $('pow').style.left = `${at.x - 16}px`;
    $('pow').style.top = `${at.y - 20}px`;
    restart($('pow'), 'show');
    restart($('bubble'), 'hurt');
    $('tear').classList.add('show');
    clearTimeout(tearTimer);
    tearTimer = setTimeout(() => $('tear').classList.remove('show'), 1800);
    lastLine = pick(OUCH, lastLine);
    say(lastLine);
  }, 260); // when the lash lands
}

document.addEventListener('pointermove', (e) => {
  if (whipOn()) placeWhip(e.clientX / zoom(), e.clientY / zoom());
});
document.documentElement.addEventListener('pointerleave', () => {
  if (whipOn()) placeWhip(REST.x, REST.y);
});
document.addEventListener('pointerdown', (e) => {
  if (!whipOn() || e.button !== 0) return;
  e.preventDefault();
  placeWhip(e.clientX / zoom(), e.clientY / zoom());
  swing(e);
});

function applyWhipMode(on) {
  document.body.classList.toggle('whip-mode', on);
  $('whipStage').hidden = !on;
  if (on) placeWhip(REST.x, REST.y);
  else {
    $('ouch').classList.remove('show');
    $('tear').classList.remove('show');
  }
}
// Little idle wiggle every now and then.
setInterval(() => {
  if (document.body.classList.contains('open') || Math.random() > 0.35) return;
  $('bubble').classList.add('wiggle');
  setTimeout(() => $('bubble').classList.remove('wiggle'), 650);
}, 20000);
$('closeBtn').addEventListener('click', () => window.sakura.setBotOpen(false));
$('settingsBtn').addEventListener('click', () => window.sakura.openSettings());
$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value;
  $('input').value = '';
  send(text);
});
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('composer').requestSubmit();
  }
});
$('input').addEventListener('input', () => {
  $('input').style.height = 'auto';
  $('input').style.height = `${Math.min($('input').scrollHeight, 90)}px`;
});
$('chips').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => send(b.textContent)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.sakura.setBotOpen(false); });
window.sakura.onSettingsChanged(applySettings);

addMessage('bot', 'Chào bạn~ Mình là Hana 🌸\nBạn có thể hỏi mình "tuần này có lịch gì?" hoặc nhờ mình đặt lịch, ví dụ:\n"đặt lịch họp 3h chiều thứ 3 tuần sau"\n"thêm sinh nhật mẹ 5/1 hằng năm"\n"đi gym 6h tối thứ 2, 4, 6 hàng tuần"');
applySettings();
