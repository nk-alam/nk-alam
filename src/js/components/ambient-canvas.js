// Lightweight, reduced-motion-aware constellation backdrop (modern replacement for particles.js)

export function initAmbientCanvas(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let animationId = null;
  let particles = [];
  let width = 0;
  let height = 0;

  function getParticleColors() {
    const cs = getComputedStyle(document.documentElement);
    const isDark =
      document.querySelector('meta[name="color-scheme"]')?.content === 'dark' ||
      (document.querySelector('meta[name="color-scheme"]')?.content !== 'light' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    return {
      dot: isDark ? 'rgba(88, 166, 255, 0.45)' : 'rgba(9, 105, 218, 0.25)',
      line: isDark ? 'rgba(63, 185, 80, 0.14)' : 'rgba(26, 127, 55, 0.1)',
      accent: cs.getPropertyValue('--accent-emerald').trim() || '#3fb950',
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(48, Math.max(18, Math.floor((width * height) / 38000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1.4 + Math.random() * 1.6,
    }));
  }

  function drawFrame(step = true) {
    ctx.clearRect(0, 0, width, height);
    const colors = getParticleColors();
    const maxDist = 145;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (step) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      }

      ctx.fillStyle = colors.dot;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dist = Math.hypot(dx, dy);
        if (dist < maxDist) {
          ctx.strokeStyle = colors.line;
          ctx.lineWidth = 1 - dist / maxDist;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    }
  }

  function loop() {
    drawFrame(true);
    animationId = requestAnimationFrame(loop);
  }

  function syncMotion() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    if (motionQuery.matches) {
      drawFrame(false);
    } else {
      loop();
    }
  }

  resize();
  syncMotion();

  window.addEventListener('resize', resize, { passive: true });
  motionQuery.addEventListener('change', syncMotion);

  return () => {
    if (animationId) cancelAnimationFrame(animationId);
    window.removeEventListener('resize', resize);
    motionQuery.removeEventListener('change', syncMotion);
  };
}
