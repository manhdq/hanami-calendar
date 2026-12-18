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
    if (e.button !== 0 || e.target.closest('button:not(.bubble)')) return;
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
  if (e.detail === 0) window.sakura.setBotOpen(true); // keyboard activation only
});
draggable(document.querySelector('.chat-head'));
// Right-click the mascot / avatar: chat, "Vụt roi", picture, size…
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
const AFTER = [
  'Hic… mình đã làm gì sai đâu (╥﹏╥)',
  'Đau lắm đó… lần sau nhẹ tay thôi nha 🥺',
  'Huhu, mình sẽ ngoan mà… 🌸',
  'Đầu mình u một cục rồi nè (｡•́︿•̀｡)',
];
const pick = (list, not) => {
  let x;
  do x = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && x === not);
  return x;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

/** Tiny synthesized "vút" + "chát" (no sound files). */
let audio;
function whipSound() {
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
    play(t + 0.28, 0.08, 2500, 1200, 0.35); // chát
  } catch {
    /* no audio: the show goes on silently */
  }
}

let whipBusy = false;
async function whip() {
  if (whipBusy) return;
  whipBusy = true;
  const open = document.body.classList.contains('open');
  const target = open ? $('avatarImg') : $('bubble');
  $('whipStage').hidden = false;
  let last;
  for (let hit = 0; hit < 3; hit++) {
    restart($('whip'), 'swing');
    whipSound();
    await sleep(290); // the lash lands
    restart($('pow'), 'show');
    restart(target, 'hurt');
    $('tear').classList.add('show');
    last = pick(OUCH, last);
    $('ouch').textContent = last;
    restart($('ouch'), 'show');
    await sleep(hit < 2 ? 520 : 900);
  }
  $('whip').classList.remove('swing');
  $('whipStage').hidden = true;
  $('ouch').classList.remove('show');
  $('tear').classList.remove('show');
  target.classList.remove('hurt');
  if (open) addMessage('bot', pick(AFTER));
  window.sakura.whipDone();
  whipBusy = false;
}
window.sakura.onWhip(() => {
  // In bubble mode main grows the window first; give it a frame to settle.
  setTimeout(whip, 60);
});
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
