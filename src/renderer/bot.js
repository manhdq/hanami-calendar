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
