import { useEffect, useRef } from 'react';

// Hiệu ứng banner, đặt khớp với ảnh nền khổ 1536 × 1024:
// nắng mặt trời, mây mù trôi trong thung lũng, chim bay, hoa đào rơi.
const W = 1536;
const H = 470;
const PETALS = 38;

function makePetal(initial) {
  return {
    x: Math.random() * (W + 200) - 100,
    y: initial ? Math.random() * H : -20 - Math.random() * 80,
    size: 5 + Math.random() * 6,
    speed: 0.35 + Math.random() * 0.55,
    drift: 0.25 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    sway: 0.6 + Math.random() * 1.2,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.04,
    tone: Math.random(),
  };
}

function Petals() {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = el.getContext('2d');
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    el.width = W * ratio;
    el.height = H * ratio;
    ctx.scale(ratio, ratio);

    const petals = Array.from({ length: PETALS }, () => makePetal(true));
    let frame = 0;
    let last = performance.now();

    const draw = (now) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of petals) {
        p.phase += 0.02 * dt;
        p.y += p.speed * dt;
        p.x += (p.drift + Math.sin(p.phase) * p.sway) * dt;
        p.rot += p.spin * dt;
        if (p.y > H + 20 || p.x > W + 40) Object.assign(p, makePetal(false));

        const flip = Math.abs(Math.cos(p.phase * 1.3)) * 0.7 + 0.3;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, flip);
        ctx.globalAlpha = p.y > H - 80 ? Math.max(0, (H - p.y) / 80) : 0.92;
        ctx.fillStyle = p.tone > 0.6 ? '#f7a8c4' : p.tone > 0.25 ? '#fbc4d6' : '#fde2ea';
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.6, p.size * 0.7, p.size * 0.7, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.7, -p.size * 0.9, -p.size * 0.6, 0, -p.size);
        ctx.fill();
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); }
    };
    frame = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvas} className="hero-fx__petals" />;
}

const Bird = ({ style }) => (
  <span className="hero-fx__bird" style={style}>
    <svg viewBox="0 0 24 10"><path d="M1 6Q6 0 12 6Q18 0 23 6" /></svg>
  </span>
);

export default function HeroFx() {
  return (
    <div className="hero-fx" aria-hidden="true">
      <div className="hero-fx__rays" />
      <div className="hero-fx__sun" />
      <div className="hero-fx__mist hero-fx__mist--back" />
      <div className="hero-fx__mist hero-fx__mist--front" />
      <div className="hero-fx__birds">
        <Bird style={{ '--y': '0px', '--d': '0s', '--s': '1' }} />
        <Bird style={{ '--y': '14px', '--d': '-.35s', '--s': '.8' }} />
        <Bird style={{ '--y': '-10px', '--d': '-.7s', '--s': '.65' }} />
      </div>
      <Petals />
    </div>
  );
}
