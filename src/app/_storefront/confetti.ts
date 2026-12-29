export function burstConfetti() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff6fb5', '#c084fc', '#f97316'];
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden';
  document.body.appendChild(container);

  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('span');
    const size = 6 + Math.random() * 6;
    const left = 30 + Math.random() * 40;
    const angle = -90 + (Math.random() - 0.5) * 60;
    const velocity = 400 + Math.random() * 400;
    const spin = (Math.random() - 0.5) * 720;
    const color = colors[Math.floor(Math.random() * colors.length)];

    piece.style.cssText = `
      position:absolute;
      left:${left}%;
      bottom:0;
      width:${size}px;
      height:${size * 0.6}px;
      background:${color};
      border-radius:${Math.random() > 0.5 ? '50%' : '1px'};
      opacity:1;
    `;
    container.appendChild(piece);

    const rad = (angle * Math.PI) / 180;
    const vx = Math.cos(rad) * velocity;
    const vy = Math.sin(rad) * velocity;

    piece.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(${vx * 0.6}px, ${vy * 0.6 + 200}px) rotate(${spin}deg)`,
          opacity: 0.8,
          offset: 0.6,
        },
        {
          transform: `translate(${vx}px, ${vy + 600}px) rotate(${spin * 2}deg)`,
          opacity: 0,
        },
      ],
      { duration: 1800 + Math.random() * 800, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)', fill: 'forwards' },
    );
  }

  setTimeout(() => container.remove(), 3000);
}
