// The playable bits of the homepage. Each block is one toy: Bobbles (hero), Dronix, Doxie Larry, Larry Lee.
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

function fit(canvas) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}

/* ---------- Bobbles: drop, merge, summon hybrids ---------- */
{
  const canvas = $('#jar'), hero = $('.hero'), scoreEl = $('#bobble-score');
  // Colours, sizes and hybrid names are the game's own (GameManager.cs).
  const COLORS = [[140, 200, 120], [120, 190, 220], [240, 210, 100], [240, 150, 90], [230, 100, 100], [190, 110, 210], [110, 120, 220], [250, 250, 250]];
  const HYBRIDS = ['Mossling', 'Leaf Beetle', 'Clover Frog', 'Fern Gecko', 'Lily Fox', 'Bramble Owl', 'Treant Stag', 'Verdant Dragon'];
  let g, W, H, unit, balls = [], bits = [], words = [], score = 0, combo = 0, comboT = 0, plane = null, idle = 0, sprites = [];
  let look = null;
  const radius = t => (0.5 + t * 0.25) * unit / 2;

  function makeSprites() {
    sprites = COLORS.map((c, t) => {
      const r = radius(t), s = document.createElement('canvas'), k = 2;
      s.width = s.height = Math.ceil(r * 2 * k);
      const q = s.getContext('2d');
      q.scale(k, k);
      const m = f => `rgb(${c.map(v => Math.min(255, v * f) | 0)})`;
      const body = q.createRadialGradient(r * 0.65, r * 0.55, r * 0.1, r, r, r);
      body.addColorStop(0, m(1.15)); body.addColorStop(0.55, m(0.92)); body.addColorStop(1, m(0.5));
      q.fillStyle = body;
      q.beginPath(); q.arc(r, r, r - 0.5, 0, 7); q.fill();
      q.save(); q.translate(r * 0.6, r * 0.4); q.rotate(-0.7); q.scale(1, 0.62);
      const gl = q.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
      gl.addColorStop(0, 'rgba(255,255,255,.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      q.fillStyle = gl; q.beginPath(); q.arc(0, 0, r * 0.42, 0, 7); q.fill(); q.restore();
      q.fillStyle = 'rgba(255,255,255,.85)'; q.beginPath(); q.arc(r * 0.5, r * 0.34, r * 0.09, 0, 7); q.fill();
      return s;
    });
  }

  function add(x, y, tier, kind, pop) {
    const b = { x, y, vx: rand(-20, 20), vy: 0, t: tier, k: kind, r: radius(tier), age: 0, pop: pop ? 1 : 0, sq: 0, blink: rand(1, 6), ex: 0, ey: 0 };
    balls.push(b);
    return b;
  }

  function burst(x, y, c, n) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.3), v = rand(60, 260); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, life: 1, r: rand(2, 6) }); }
  }
  function say(text, x, y, c) { words.push({ text, x: Math.max(90, Math.min(W - 90, x)), y, c, life: 1 }); }
  function gain(n) { score += n; scoreEl.textContent = score.toLocaleString('en-GB'); }

  function merge(a, b) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, c = COLORS[a.t];
    balls = balls.filter(o => o !== a && o !== b);
    combo = comboT > 0 ? combo + 1 : 1; comboT = 1.6;
    burst(x, y, c, 14);
    if (a.k !== b.k) {
      const h = add(x, y, a.t, 2, true); h.vy = -160;
      gain((a.t + 1) * 100); say(`${HYBRIDS[a.t]}! +${(a.t + 1) * 100}`, x, y - h.r - 14, '#ffe27a');
    } else if (a.t < COLORS.length - 1) {
      add(x, y, a.t + 1, a.k, true).vy = -110;
      gain((a.t + 1) * 10);
    } else { burst(x, y, c, 60); gain(1000); say('Full size! +1000', x, y, '#fff'); }
    if (combo > 1) say(`Combo x${combo}`, x, y - radius(a.t) - 44, '#ff9a3c');
  }

  function step(dt) {
    comboT -= dt;
    for (const b of balls) {
      b.age += dt; b.pop = Math.max(0, b.pop - dt * 5); b.sq = Math.max(0, b.sq - dt * 4);
      b.vy += 1500 * dt; b.vx *= 0.999; b.x += b.vx * dt; b.y += b.vy * dt;
    }
    const dead = balls.filter(b => b.k === 2 && b.age > 1.6);
    for (const b of dead) burst(b.x, b.y, [255, 217, 77], 24);
    if (dead.length) balls = balls.filter(b => !dead.includes(b));

    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        if (pass === 0 && a.t === b.t && a.k < 2 && b.k < 2 && a.age > 0.2 && b.age > 0.2) { merge(a, b); return; }
        const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, push = (min - d) * 0.8, s = ma + mb;
        a.x -= nx * push * mb / s; a.y -= ny * push * mb / s; b.x += nx * push * ma / s; b.y += ny * push * ma / s;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * (rel < -120 ? 1.25 : 1);
          a.vx -= nx * imp * mb / s; a.vy -= ny * imp * mb / s; b.vx += nx * imp * ma / s; b.vy += ny * imp * ma / s;
          if (rel < -200) a.sq = b.sq = 1;
        }
      }
      const floor = H - 88;
      for (const b of balls) {
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
        if (b.y > floor - b.r) { b.y = floor - b.r; if (b.vy > 200) b.sq = 1; b.vy = b.vy > 80 ? -b.vy * 0.3 : 0; b.vx *= 0.985; }
      }
    }
  }

  function crowded() { return balls.length > 36 || balls.some(b => b.age > 2 && b.y - b.r < H * 0.42 && Math.abs(b.vy) < 40); }

  // As in the game, a paper plane clears a crowded jar.
  function flyPlane(dt) {
    if (!plane) { if (crowded()) { plane = { x: -80 }; say('Paper plane!', W / 2, H * 0.4, '#fff'); } return; }
    plane.x += dt * Math.max(500, W * 0.7);
    const gone = balls.filter(b => b.t < 4 && b.k < 2 && Math.abs(b.x - plane.x) < 40);
    for (const b of gone) { burst(b.x, b.y, COLORS[b.t], 12); gain(20); }
    if (gone.length) balls = balls.filter(b => !gone.includes(b));
    if (plane.x > W + 100) plane = null;
  }

  function leaf(x, y, l, w, a) {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#2f9e44';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-w, -l * 0.6, 0, -l); g.quadraticCurveTo(w, -l * 0.6, 0, 0); g.fill(); g.restore();
  }

  function drawBall(b, dt) {
    const r = b.r, worried = b.k > 0, dying = b.k === 2 && b.age > 1.3 ? Math.max(0.01, (1.6 - b.age) / 0.3) : 1;
    const s = (1 + b.pop * 0.3) * dying, wob = b.sq * Math.cos((1 - b.sq) * 6.3) * 0.12;
    g.save(); g.translate(b.x, b.y); g.scale(s * (1 + wob), s * (1 - wob));
    if (b.k === 2) { g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(0, 0, r * 1.2, 0, 7); g.fill(); }
    g.drawImage(sprites[b.t], -r, -r, r * 2, r * 2);
    if (worried) { leaf(-r * 0.05, -r * 0.8, r * 0.75, r * 0.32, -0.55); leaf(r * 0.08, -r * 0.8, r * 0.65, r * 0.28, 0.6); }

    let tx = 0, ty = 0.03;
    if (look) { const dx = look.x - b.x, dy = look.y - b.y, d = Math.hypot(dx, dy) || 1; tx = dx / d; ty = dy / d; }
    b.ex += (tx - b.vx * 0.001 - b.ex) * Math.min(1, dt * 9); b.ey += (ty - b.vy * 0.0008 - b.ey) * Math.min(1, dt * 9);
    b.blink -= dt; if (b.blink < -0.13) b.blink = rand(2, 7);
    const er = r * (worried ? 0.31 : 0.26), pr = r * (worried ? 0.12 : 0.13), ey = -r * 0.14;
    for (const side of [-1, 1]) {
      const x = side * r * 0.35;
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, er, b.blink < 0 ? er * 0.12 : er, 0, 0, 7); g.fill();
      if (b.blink >= 0) {
        const m = er - pr - 0.5, l = Math.max(1, Math.hypot(b.ex, b.ey));
        g.fillStyle = '#14141e'; g.beginPath(); g.arc(x + b.ex / l * m * 0.8, ey + b.ey / l * m * 0.8, pr, 0, 7); g.fill();
      }
      if (worried) { g.save(); g.translate(x, ey - er * 1.25); g.rotate(side * 0.35); g.fillStyle = '#14141e'; g.fillRect(-r * 0.17, -r * 0.03, r * 0.34, r * 0.06); g.restore(); }
    }
    g.strokeStyle = '#14141e'; g.lineWidth = Math.max(1.5, r * 0.06); g.lineCap = 'round'; g.beginPath();
    if (worried) { g.moveTo(-r * 0.18, r * 0.44); g.quadraticCurveTo(0, r * 0.28, r * 0.18, r * 0.44); } else { g.moveTo(-r * 0.18, r * 0.34); g.lineTo(r * 0.18, r * 0.34); }
    g.stroke(); g.restore();
  }

  function draw(dt) {
    g.clearRect(0, 0, W, H);
    for (const b of balls) drawBall(b, dt);
    for (const p of bits) {
      p.life -= dt * 1.7; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt;
      g.globalAlpha = Math.max(0, p.life); g.fillStyle = `rgb(${p.c})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    }
    g.globalAlpha = 1; bits = bits.filter(p => p.life > 0);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const w of words) {
      w.life -= dt * 0.7; w.y -= dt * 36; g.globalAlpha = Math.max(0, Math.min(1, w.life * 2));
      g.font = '26px "Lilita One", sans-serif'; g.lineWidth = 6; g.strokeStyle = '#1b0b45'; g.strokeText(w.text, w.x, w.y); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y);
    }
    g.globalAlpha = 1; words = words.filter(w => w.life > 0);
    if (plane) {
      const y = H * 0.55 + Math.sin(plane.x / 90) * 20;
      g.save(); g.translate(plane.x, y); g.rotate(-0.08);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(60, 0); g.lineTo(-46, -34); g.lineTo(-24, 2); g.fill();
      g.fillStyle = '#c3cff0'; g.beginPath(); g.moveTo(60, 0); g.lineTo(-24, 2); g.lineTo(-34, 24); g.fill(); g.restore();
    }
  }

  function advance(dt) { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) step(dt / n); }

  function setup() {
    const was = W;
    ({ g, w: W, h: H } = fit(canvas));
    unit = Math.max(62, Math.min(92, W * 0.085));
    makeSprites();
    if (was) { for (const b of balls) { b.r = radius(b.t); b.x *= W / was; } } else {
      const start = [5, 2, 4, 0, 3, 6, 1, 4, 2, 5, 3, 0, 1, 4, 2, 6, 0, 3, 1, 5];
      const n = Math.min(start.length, Math.max(11, Math.round(W / 68)));
      for (let i = 0; i < n; i++) add((i + 0.5) * W / n, H * 0.5 + (i % 3) * 60, start[i], i % 4 === 3 ? 1 : 0).age = -2;
      for (let i = 0; i < 240; i++) step(1 / 120);
      bits = []; words = []; score = 0; scoreEl.textContent = '0';
    }
    draw(0);
  }

  const drop = (x, y) => { add(Math.max(20, Math.min(W - 20, x)), y, pick([0, 0, 1, 1, 2, 2, 3]), Math.random() < 0.4 ? 1 : 0); idle = -6; if (!Site.on) { for (let i = 0; i < 160; i++) step(1 / 120); draw(0); } };
  const local = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  hero.addEventListener('pointermove', e => { look = local(e); });
  hero.addEventListener('pointerleave', () => { look = null; });
  hero.addEventListener('click', e => {
    if (e.target.closest('a, button')) return;
    const p = local(e), hit = balls.find(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r);
    if (hit) { hit.vy = -620; hit.vx = (hit.x - p.x) * 8; hit.sq = 1; idle = -6; } else drop(p.x, p.y);
  });
  $('#drop').addEventListener('click', () => drop(rand(W * 0.15, W * 0.85), H * 0.1));

  setup();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (canvas.clientWidth !== W || Math.abs(canvas.clientHeight - H) > 120) setup(); }, 150); });
  Site.loop(canvas, dt => {
    idle += dt;
    if (idle > 2.6) { idle = 0; if (balls.length < 22) add(rand(W * 0.08, W * 0.92), -40, pick([0, 1, 2, 3]), Math.random() < 0.4 ? 1 : 0); }
    advance(dt); flyPlane(dt); draw(dt);
  });
}

/* ---------- Dronix: shift colour, absorb, blast ---------- */
{
  const canvas = $('#swarm'), stage = canvas.parentElement, chainEl = $('#chain');
  const COL = ['#35e6ff', '#ff3fd0', '#ffc52e'];
  let g, W, H, drones = [], shots = [], foes = [], pops = [], ship, chain = 0, fire = 0, wave = 0, t = 0, user = 0, target = 0, art = {};
  const stars = Array.from({ length: 70 }, () => [Math.random(), Math.random(), rand(0.3, 1)]);

  // Outlines are drawn once with a glow, then stamped.
  const SHAPES = {
    dart: q => { q.moveTo(0, 13); q.lineTo(-13, -11); q.lineTo(-4, -5); q.lineTo(0, -13); q.lineTo(4, -5); q.lineTo(13, -11); q.closePath(); q.moveTo(0, 7); q.lineTo(0, -5); },
    twin: q => { q.arc(-6, -2, 6, 0, 7); q.moveTo(12, -2); q.arc(6, -2, 6, 0, 7); q.moveTo(-2, 2); q.lineTo(-2, 12); q.moveTo(2, 2); q.lineTo(2, 12); },
    crown: q => { q.moveTo(-14, -9); q.lineTo(-8, 9); q.lineTo(8, 9); q.lineTo(14, -9); q.lineTo(5, -1); q.lineTo(0, -10); q.lineTo(-5, -1); q.closePath(); },
    hex: q => { for (let i = 0; i < 6; i++) q.lineTo(Math.cos(i * 1.047) * 13, Math.sin(i * 1.047) * 13); q.closePath(); q.moveTo(5, 0); q.arc(0, 0, 5, 0, 7); },
    ship: q => { q.moveTo(0, -22); q.lineTo(6, -4); q.lineTo(20, 12); q.lineTo(7, 10); q.lineTo(5, 17); q.lineTo(-5, 17); q.lineTo(-7, 10); q.lineTo(-20, 12); q.lineTo(-6, -4); q.closePath(); q.moveTo(0, -8); q.lineTo(0, 9); q.moveTo(32, 0); q.arc(0, 0, 32, 0, 7); },
  };
  for (const [name, path] of Object.entries(SHAPES)) art[name] = COL.map(c => {
    const s = document.createElement('canvas'); s.width = s.height = 192;
    const q = s.getContext('2d'); q.translate(96, 96); q.scale(2, 2); q.strokeStyle = c; q.shadowColor = c; q.lineJoin = 'round'; q.lineWidth = 2;
    for (const b of [18, 6]) { q.shadowBlur = b; q.beginPath(); path(q); q.stroke(); }
    return s;
  });

  function spawn() {
    wave++;
    const cols = Math.max(5, Math.min(14, Math.floor(W / 74))), kinds = ['dart', 'twin', 'crown', 'hex'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) {
      if (wave % 3 === 1 && (c + r) % 4 === 3) continue;
      drones.push({ hx: (c - (cols - 1) / 2) * 54, hy: 36 + r * 44, col: (wave + (wave % 2 ? c >> 1 : r)) % 3, hp: 2, kind: kinds[(c + r + wave) % 4], in: -c * 0.05 - r * 0.12, x: 0, y: -60 });
    }
  }
  function setup() { ({ g, w: W, h: H } = fit(canvas)); if (!ship) { ship = { x: W / 2, col: 0, flash: 0 }; spawn(); for (const d of drones) d.in = 1; place(); } draw(); }
  function place() { const sway = Math.sin(t * 0.7) * Math.min(60, W * 0.06); for (const d of drones) { const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, d.in)), 3); d.x = W / 2 + d.hx + sway; d.y = -60 + (d.hy + 60) * e + Math.sin(t * 2 + d.hx * 0.02) * 5; } }
  function shift() { ship.col = (ship.col + 1) % 3; ship.flash = 1; if (!Site.on) draw(); }

  function step(dt) {
    t += dt; user -= dt; ship.flash = Math.max(0, ship.flash - dt * 3);
    for (const d of drones) d.in += dt * 1.2;
    place();
    if (user <= 0 && drones.length) {           // flies itself until someone takes over
      const near = drones.filter(d => d.col === ship.col).sort((a, b) => Math.abs(a.x - ship.x) - Math.abs(b.x - ship.x))[0];
      if (near) target = near.x; else shift();
    }
    ship.x += (target - ship.x) * Math.min(1, dt * (user > 0 ? 14 : 3));
    ship.x = Math.max(34, Math.min(W - 34, ship.x));
    fire -= dt; if (fire <= 0) { fire = 0.16; shots.push({ x: ship.x, y: H - 76, col: ship.col }); }
    for (const s of shots) s.y -= 640 * dt;
    if (drones.length && Math.random() < dt * 1.3) { const d = pick(drones); if (d.in >= 1) foes.push({ x: d.x, y: d.y + 14, col: d.col }); }
    for (const f of foes) {
      f.y += 190 * dt;
      if (Math.hypot(f.x - ship.x, f.y - (H - 46)) < 32) {
        f.y = H + 99; ship.flash = 1;
        if (f.col !== ship.col) chain = 0;
        pops.push({ x: ship.x, y: H - 46, col: f.col, life: 1, big: f.col === ship.col ? 40 : 20 });
      }
    }
    for (const s of shots) for (const d of drones) if (d.hp > 0 && s.y > -20 && Math.abs(s.x - d.x) < 16 && Math.abs(s.y - d.y) < 16) {
      d.hp -= s.col === d.col ? 2 : 1; s.y = -99;
      if (d.hp <= 0) { chain = s.col === d.col ? Math.min(8, chain + 1) : 0; pops.push({ x: d.x, y: d.y, col: d.col, life: 1, big: 34 }); }
      break;
    }
    chainEl.textContent = chain > 1 ? `Chain x${chain}` : 'Match the drones\u2019 colour';
    shots = shots.filter(s => s.y > -30); foes = foes.filter(f => f.y < H + 20); drones = drones.filter(d => d.hp > 0);
    for (const p of pops) p.life -= dt * 2; pops = pops.filter(p => p.life > 0);
    if (!drones.length) spawn();
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    for (const [x, y, s] of stars) { g.globalAlpha = s * 0.7; g.fillStyle = '#cfd6ff'; g.fillRect(x * W, (y * H + t * 60 * s) % H, 1.5, 1.5 + s * 5); }
    g.globalAlpha = 1;
    for (const d of drones) g.drawImage(art[d.kind][d.col], d.x - 40, d.y - 40, 80, 80);
    for (const s of shots) { g.fillStyle = COL[s.col]; g.fillRect(s.x - 1.75, s.y, 3.5, 15); }
    for (const f of foes) { g.fillStyle = COL[f.col]; g.beginPath(); g.arc(f.x, f.y, 4.5, 0, 7); g.fill(); }
    for (const p of pops) { g.globalAlpha = p.life; g.strokeStyle = COL[p.col]; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 6 + (1 - p.life) * p.big, 0, 7); g.stroke(); g.globalAlpha = 1; }
    g.drawImage(art.ship[ship.col], ship.x - 48, H - 94, 96, 96);
    if (ship.flash) { g.globalAlpha = ship.flash * 0.8; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(ship.x, H - 46, 32 + (1 - ship.flash) * 16, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  setup();
  addEventListener('resize', () => { if (canvas.clientWidth !== W) setup(); });
  stage.addEventListener('pointermove', e => { target = e.clientX - canvas.getBoundingClientRect().left; user = 4; });
  canvas.addEventListener('click', e => { target = e.clientX - canvas.getBoundingClientRect().left; user = 4; shift(); });
  $('#shift').addEventListener('click', shift);
  Site.loop(canvas, dt => { step(dt); draw(); });
}

/* ---------- Doxie Larry: stretch to the carrot ---------- */
{
  const stage = $('#garden'), dog = $('#dog'), head = $('#dog-head'), carrot = $('#carrot'), out = $('#treats');
  let w = 52, v = 0, want = 52, user = 0, t = 0, eaten = 0, gone = 0, happy = 0, blink = 3, at = 0.72, mood = '';
  const unit = () => parseFloat(getComputedStyle(dog).getPropertyValue('--u')) || 3;
  let u = unit();
  const nose = () => dog.offsetLeft + (w + 18) * u;                       // screen x of Larry's nose
  const reach = x => Math.max(52, (x - dog.offsetLeft) / u - 18);
  const placeCarrot = () => { carrot.style.left = at * 100 + '%'; };
  const setMood = m => { if (m !== mood) { mood = m; head.src = `art/larry/larry_head${m}.webp`; } };
  const show = () => dog.style.setProperty('--w', w.toFixed(2));

  function step(dt) {
    t += dt; user -= dt; happy -= dt; blink -= dt;
    if (blink < -0.13) blink = rand(2, 5);
    if (user <= 0) want = !gone && t % 5 > 2 ? reach(at * stage.clientWidth + 12) : 52;   // shows how it's done until someone takes over
    v += ((want - w) * 90 - v * 15) * dt; w = Math.max(48, w + v * dt);
    if (gone > 0) { gone -= dt; if (gone <= 0) { at = rand(0.6, 0.86); placeCarrot(); carrot.classList.remove('eaten'); gone = 0; } }
    else if (nose() >= carrot.offsetLeft) {
      gone = 1.8; happy = 1.4; eaten++; carrot.classList.add('eaten');
      out.textContent = eaten === 1 ? '1 carrot eaten' : `${eaten} carrots eaten`;
    }
    setMood(happy > 0 ? '_happy' : blink < 0 ? '_blink' : '');
    show();
  }
  const follow = e => { if (e.target.closest('button')) return; want = reach(e.clientX - stage.getBoundingClientRect().left); user = 2.5; };
  stage.addEventListener('pointermove', follow);
  stage.addEventListener('pointerdown', follow);
  stage.addEventListener('pointerleave', () => { user = Math.min(user, 0.6); });
  $('#stretch').addEventListener('click', () => {
    want = reach(at * stage.clientWidth + 12); user = 1.2;
    if (!Site.on) { for (let i = 0; i < 90; i++) step(1 / 60); }
  });
  addEventListener('resize', () => { u = unit(); });
  placeCarrot(); w = Math.min(120, reach(at * stage.clientWidth) - 8); show();
  Site.loop(stage, step);
}

/* ---------- Larry Lee: kick the ninja ---------- */
{
  const stage = $('#temple'), hero = $('#lee'), ninja = $('#ninja'), boom = $('#boom'), out = $('#kicks');
  let busy = false, kicks = 0, timer = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function kick() {
    if (busy) return;
    busy = true;
    const gap = ninja.offsetLeft - hero.offsetLeft - hero.offsetWidth * 0.75;
    hero.classList.add('air');
    if (Site.on) await hero.animate([{ transform: 'none' }, { transform: `translate(${gap * 0.5}px,-70px) rotate(-8deg)`, offset: 0.55 }, { transform: `translate(${gap}px,-24px)` }], { duration: 380, easing: 'ease-in', fill: 'forwards' }).finished;
    else hero.style.transform = `translate(${gap}px,-24px)`;
    boom.style.left = ninja.offsetLeft + ninja.offsetWidth * 0.2 + 'px';
    boom.classList.add('on'); ninja.classList.add('hit');
    kicks++; out.textContent = kicks === 1 ? '1 ninja booted' : `${kicks} ninjas booted`;
    if (Site.on) ninja.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${stage.clientWidth * 0.5}px,-190px) rotate(300deg)`, opacity: 1 }], { duration: 750, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'forwards' });
    await wait(280); boom.classList.remove('on'); await wait(220);
    hero.classList.remove('air'); hero.style.transform = '';
    if (Site.on) await hero.animate([{ transform: `translate(${gap}px,0)` }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' }).finished;
    hero.getAnimations().forEach(a => a.cancel()); ninja.getAnimations().forEach(a => a.cancel());
    ninja.classList.remove('hit');
    ninja.style.left = rand(innerWidth < 700 ? 58 : 48, innerWidth < 700 ? 66 : 76) + '%';
    if (Site.on) await ninja.animate([{ transform: 'translateX(60vw)' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' }).finished;
    busy = false;
  }
  stage.addEventListener('click', kick);        // covers the button inside it too
  Site.whileVisible(stage, () => { timer = setInterval(kick, 4200); }, () => clearInterval(timer));
}

/* ---------- Scenery drifts as the page scrolls ---------- */
{
  const layers = [...document.querySelectorAll('[data-drift]')];
  let queued = false;
  const move = () => {
    queued = false;
    if (!Site.on) return;
    for (const el of layers) {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) el.style.backgroundPositionX = (r.top * el.dataset.drift).toFixed(1) + 'px';
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true });
  move();
}
