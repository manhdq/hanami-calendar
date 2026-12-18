// Falling sakura petals, pure CSS animation (cheap enough to run all day).
function setupPetals(container, enabled, count = 14) {
  container.innerHTML = '';
  if (!enabled) return;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'petal';
    const size = 0.6 + Math.random() * 0.7;
    p.style.left = `${Math.random() * 100}%`;
    p.style.transform = `scale(${size})`;
    p.style.width = `${14 * size}px`;
    p.style.height = `${11 * size}px`;
    p.style.opacity = String(0.45 + Math.random() * 0.4);
    const fall = 14 + Math.random() * 16;
    const sway = 2.5 + Math.random() * 3;
    p.style.animationDuration = `${fall}s, ${sway}s`;
    p.style.animationDelay = `${-Math.random() * fall}s, ${-Math.random() * sway}s`;
    container.appendChild(p);
  }
}
