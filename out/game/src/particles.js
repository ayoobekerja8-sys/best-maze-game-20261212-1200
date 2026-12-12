export function createParticles(seed = 1) {
  let state = seed >>> 0 || 1;
  function random() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }

  const list = [];
  const MAX = 260;

  function spawn(options) {
    if (list.length >= MAX) list.shift();
    list.push({
      x: options.x,
      y: options.y,
      vx: options.vx,
      vy: options.vy,
      life: options.life ?? 1,
      decay: options.decay ?? 0.9,
      size: options.size ?? 0.2,
      color: options.color ?? '#ff2e88',
      spin: options.spin ?? 0,
      angle: options.angle ?? 0,
      gravity: options.gravity ?? 0,
      square: options.square ?? false,
    });
  }

  function confetti(x, y, colors, count = 90, spread = 0.55) {
    for (let i = 0; i < count; i += 1) {
      const angle = (random() * 0.9 + 0.05) * Math.PI * 2;
      const speed = 0.8 + random() * 3.4;
      spawn({
        x: x + (random() - 0.5) * 0.4,
        y: y + (random() - 0.5) * 0.4,
        vx: Math.cos(angle) * speed * spread * 1.6,
        vy: Math.sin(angle) * speed * spread - 1.2,
        life: 0.8 + random() * 0.9,
        decay: 0.55 + random() * 0.5,
        size: 0.10 + random() * 0.16,
        color: colors[Math.floor(random() * colors.length)],
        spin: (random() - 0.5) * 10,
        gravity: 1.4,
        square: true,
      });
    }
  }

  function burst(x, y, color, count = 26, speed = 2.4) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const power = speed * (0.25 + random());
      spawn({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: 0.55 + random() * 0.4,
        decay: 1.5,
        size: 0.06 + random() * 0.10,
        color,
        gravity: 0.2,
      });
    }
  }

  function sparkle(x, y, color) {
    spawn({
      x,
      y,
      vx: (random() - 0.5) * 0.6,
      vy: (random() - 0.5) * 0.6,
      life: 0.5,
      decay: 1.4,
      size: 0.05 + random() * 0.06,
      color,
    });
  }

  function update(dt, t, applyTo) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      p.angle += p.spin * dt;
      if (applyTo !== undefined) applyTo(p, t);
    }
  }

  function draw(context, cell, offsetX, offsetY) {
    for (const p of list) {
      context.globalAlpha = Math.max(0, Math.min(1, p.life));
      context.fillStyle = p.color;
      const size = p.size * cell;
      const x = offsetX + p.x * cell;
      const y = offsetY + p.y * cell;
      if (p.square) {
        context.save();
        context.translate(x, y);
        context.rotate(p.angle);
        context.fillRect(-size / 2, -size / 2, size, size * 1.7);
        context.restore();
      } else {
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function clear() {
    list.length = 0;
  }

  return { spawn, confetti, burst, sparkle, update, draw, clear, list, random };
}
