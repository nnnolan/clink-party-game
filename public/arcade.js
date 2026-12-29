// Real-time minigames drawn on a canvas on the TV. Phones are just controllers.
// Uses globals from host.html: players, ids, show, send, sendAll, pick, finish, COUNTDOWN.
const W = 1600, H = 900;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hatColor = id => Avatar.PARTS.c[players[id].avatar.c].v;

// Distinct per-player colors for games where telling players apart matters (hat colors can repeat)
const PAL = ['#ff4f8b', '#5ee6b8', '#ffb627', '#4fb3ff', '#a06bff', '#ff7a3d', '#f4f4f4', '#9bd94b'];

const imgCache = {};
function avatarImg(av, lvl = 0) {
  const svg = Avatar.svg(av, 100, lvl);
  if (!imgCache[svg]) {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    imgCache[svg] = im;
  }
  return imgCache[svg];
}
// Any drink character (player or not) with its feet at (x, y). lvl: how tipsy it looks (0-3).
function drawAv(ctx, av, x, y, w, alpha = 1, lvl = 0) {
  let im = avatarImg(av, lvl);
  // A freshly tipsy picture takes a frame or two to load; show the sober one meanwhile
  if (!im.complete && lvl) im = avatarImg(av, 0);
  if (!im.complete) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, x - w / 2, y - w * 1.3, w, w * 1.3);
  ctx.globalAlpha = 1;
}
// A player's character. The more sips they have taken tonight, the more it blushes and sways.
function drawGuy(ctx, id, x, y, w, alpha) {
  const lvl = Avatar.tipsy(scores[id] || 0);
  if (lvl < 2) return drawAv(ctx, players[id].avatar, x, y, w, alpha, lvl);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(performance.now() / (lvl === 3 ? 240 : 400) + id.charCodeAt(0)) * (lvl === 3 ? .13 : .07));
  drawAv(ctx, players[id].avatar, 0, 0, w, alpha, lvl);
  ctx.restore();
}
function label(ctx, text, x, y, size = 22, color = '#fff3d6') {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---- Juice: particles, floating text and screen shake, shared by every canvas game ----
const fx = { parts: [], shake: 0 };
const CONFETTI = ['#ffb627', '#ff4f8b', '#5ee6b8', '#4fb3ff', '#a06bff'];
function burst(x, y, color, n = 14, speed = 420) {
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), v = rand(.3, 1) * speed;
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * .3, life: rand(.4, .9), age: 0, r: rand(3, 8), color: Array.isArray(color) ? pick(color) : color, grav: 1400 });
  }
}
function floatText(x, y, text, color = '#fff3d6', size = 30) {
  fx.parts.push({ x, y, vx: 0, vy: -90, life: 1, age: 0, text, size, color, grav: 0 });
}
function confetti() {
  for (let k = 0; k < 140; k++) fx.parts.push({ x: rand(0, W), y: rand(-300, -20), vx: rand(-60, 60), vy: rand(150, 420), life: 3.2, age: 0, r: rand(5, 10), color: pick(CONFETTI), grav: 120, flat: true, spin: rand(0, 6) });
}
const shake = amt => { fx.shake = Math.max(fx.shake, amt); };
function stepFx(ctx, dt) {
  fx.shake = Math.max(0, fx.shake - 60 * dt);
  for (const p of fx.parts) {
    p.age += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.age / p.life;
    if (k <= 0) continue;
    ctx.globalAlpha = Math.min(1, k * 2);
    if (p.text) label(ctx, p.text, p.x, p.y, p.size, p.color);
    else if (p.flat) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin + p.age * 5); ctx.fillStyle = p.color;
      ctx.fillRect(-p.r, -p.r * .5 * Math.cos(p.age * 9), p.r * 2, p.r * Math.cos(p.age * 9)); ctx.restore();
    } else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * k, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  fx.parts = fx.parts.filter(p => p.age < p.life);
}
// Slow bubbles rising behind every game, like looking through a glass
const BUBBLES = Array.from({ length: 34 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(4, 26), v: rand(14, 50), w: rand(0, 6) }));
function backdrop(ctx, t) {
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#2a1860'); gr.addColorStop(1, '#1b0f3d');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,243,214,.07)'; ctx.lineWidth = 3;
  for (const b of BUBBLES) {
    const y = H + 30 - ((b.y + (t + 10) * b.v) % (H + 60));
    ctx.beginPath(); ctx.arc(b.x + Math.sin(t * .8 + b.w) * 14, y, b.r, 0, Math.PI * 2); ctx.stroke();
  }
}

// Runs g.step(dt, t) and g.draw(ctx, t) every frame. t is seconds since GO (negative during the countdown).
function arena(g, title, hint) {
  show(`<h1 style="margin:0 0 10px">${title}</h1><canvas id="cv" width="${W}" height="${H}"></canvas><p style="margin:10px 0 0">${hint}</p>`);
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  cv.style.cssText = `width:${Math.min(innerWidth * .84, (innerHeight * .9 - 170) * W / H)}px`;
  fx.parts = []; fx.shake = 0;
  const t0 = performance.now();
  // quiet games skip the 3-2-1-GO and start right away
  const lead = g.quiet ? 0 : COUNTDOWN;
  let prev = t0, beep = 99, doneAt = 0;
  g.t = -lead / 1000;
  const frame = now => {
    if (!cv.isConnected) return;
    const dt = Math.min(.05, (now - prev) / 1000);
    prev = now;
    g.t = (now - t0 - lead) / 1000;
    if (g.t > 0 && !g.done) g.step(dt, g.t);
    ctx.save();
    backdrop(ctx, g.t);
    if (fx.shake > .5) ctx.translate(rand(-1, 1) * fx.shake, rand(-1, 1) * fx.shake);
    g.draw(ctx, g.t);
    stepFx(ctx, dt);
    ctx.restore();
    // Countdown: each number pops in with a beep
    const n = Math.ceil(-g.t);
    if (g.quiet) beep = 0;
    else if (n !== beep && n >= 0) { beep = n; Sfx.play(n ? 'tick' : 'go'); }
    if (g.t < 0) label(ctx, n, W / 2, H / 2 + 70, 200 * (1 + .5 * Math.pow(n + g.t, 3)), '#ffb627');
    else if (g.t < .6 && !g.done && !g.quiet) { ctx.globalAlpha = 1 - g.t / .6; label(ctx, 'GO!', W / 2, H / 2 + 70, 200 + g.t * 200, '#5ee6b8'); ctx.globalAlpha = 1; }
    if (g.done) {
      doneAt ||= now;
      const k = Math.min(1, (now - doneAt) / 250);
      ctx.fillStyle = 'rgba(26,16,51,.75)';
      ctx.fillRect(0, H / 2 - 90 * k, W, 150 * k);
      ctx.fillStyle = '#ffb627';
      ctx.fillRect(0, H / 2 - 90 * k, W, 5); ctx.fillRect(0, H / 2 + 60 * k - 5, W, 5);
      if (k === 1) label(ctx, `${players[g.winner].name} wins!`, W / 2, H / 2 + 15, 80, '#ffb627');
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function wrapUp(g, winner, why, sips) {
  // game !== g: this game was skipped by the host, so its result no longer counts
  if (g.done || game !== g) return;
  g.done = true;
  g.winner = winner;
  clearTimeout(g.cap);
  confetti();
  Sfx.play('win');
  setTimeout(() => { if (game === g) finish(winner, why, sips); }, 2200);
}
// For last-one-standing games: call when someone dies
function knockOut(g, p) {
  p.dead = true;
  g.out.push(p.id);
  if (g.out.length === 1) firstOut[p.id] = (firstOut[p.id] || 0) + 1;
  Sfx.play('out');
  shake(14);
  if (typeof p.x === 'number') burst(clamp(p.x, 40, W - 40), clamp(p.y, 40, H - 40), ['#ff5a4f', '#ffb627', '#fff3d6'], 22);
  send(p.id, 'wait', { text: 'You are out! Watch the screen.', buzz: 300 });
  const alive = g.ps.filter(q => !q.dead);
  if (alive.length === 0) wrapUp(g, p.id, 'lasted the longest');
  else if (alive.length === 1 && g.ps.length > 1) wrapUp(g, alive[0].id, 'last one standing');
}

// ---- Bar Hop: auto-scrolling platforms, tap to jump, last one standing. Flying bottles come in low and high. ----
function barHop() {
  const GRAV = 3400, JUMP = 1260, MAX_S = 60, FLY_V = 260, FLY_FROM = 6, LANE_X = 340;
  const g = { done: false, out: [] };
  let scroll = 0, speed = 360, nextFly = FLY_FROM;
  // Flyers move in world space: wx drifts left on top of the scrolling. low: jump over it. high: stay down.
  const flyers = g.flyers = [];
  g.scroll = () => scroll;
  const plats = g.plats = [{ x: -200, w: 1800, y: 680 }];
  g.ps = ids().map((id, i) => ({ id, x: 340 + i * 30, y: 680, vy: 0, ground: 0, buf: -9, dead: false }));

  function extend() {
    let p = plats[plats.length - 1];
    while (p.x + p.w < scroll + W + 400) {
      const y = clamp(p.y + rand(-110, 150), 380, 800);
      const gap = rand(.2, y < p.y ? .36 : .5) * (speed + 60);
      p = { x: p.x + p.w + gap, w: rand(260, 620), y };
      plats.push(p);
    }
    while (plats[0].x + plats[0].w < scroll - 300) plats.shift();
  }
  function spawnFlyer(t) {
    const low = Math.random() < .55, sx = W + 120;
    // Set its height off the platform it will meet you on
    const arrive = (sx - LANE_X) / (speed + FLY_V), meetX = scroll + speed * arrive + LANE_X;
    const under = plats.find(q => meetX >= q.x && meetX <= q.x + q.w) || [...plats].reverse().find(q => q.x <= meetX) || plats[0];
    flyers.push({ wx: scroll + sx, y: under.y - (low ? 48 : 175), low, t0: t });
    Sfx.play('flap');
    // More often as the night goes on
    nextFly = t + rand(2.2, 4.5) * Math.max(.5, 1 - t / 60);
  }
  g.start = () => {
    sendAll('button', { label: 'JUMP' });
    arena(g, 'Bar Hop', 'Tap to jump. Fall in a gap, hit a wall or a flying bottle and you are out.');
    g.cap = setTimeout(() => wrapUp(g, pick(g.ps.filter(p => !p.dead)).id, 'survived the whole run'), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (p && d.tap && g.t > 0) p.buf = g.t;
  };
  g.step = (dt, t) => {
    // Speeds up by 3% every second, so it keeps getting faster the longer you last
    speed = Math.min(1150, 340 * Math.pow(1.03, t));
    scroll += speed * dt;
    extend();
    if (t > nextFly) spawnFlyer(t);
    for (const f of flyers) f.wx -= FLY_V * dt;
    while (flyers.length && flyers[0].wx < scroll - 200) flyers.shift();
    for (const p of g.ps) {
      if (p.dead) { p.vy += GRAV * dt; p.y += p.vy * dt; continue; }
      // Small jump buffer and coyote time so wifi lag doesn't eat jumps
      if (t - p.buf < .15 && t - p.ground < .1) { p.vy = -JUMP; p.ground = -9; p.buf = -9; Sfx.play('jump'); }
      const wx = p.x + scroll, was = p.y;
      const plat = plats.find(q => wx >= q.x && wx <= q.x + q.w);
      p.vy += GRAV * dt;
      p.y += p.vy * dt;
      if (plat && p.vy >= 0 && was <= plat.y + 1 && p.y >= plat.y) { p.y = plat.y; p.vy = 0; p.ground = t; }
      // Clipping a ledge by a little pulls you up onto it; hitting the wall properly knocks you out
      else if (plat && p.y > plat.y + 14) {
        if (p.y - plat.y < 40) { p.y = plat.y; p.vy = 0; p.ground = t; }
        else { p.vy = -400; knockOut(g, p); }
      }
      if (p.y > H + 120 && !p.dead) knockOut(g, p);
      // Your character stands about 100 tall above its feet
      if (!p.dead) for (const f of flyers) if (!f.hit && Math.abs(f.wx - scroll - p.x) < 56 && f.y > p.y - 112 && f.y < p.y + 14) {
        f.hit = true; p.vy = -600; knockOut(g, p); break;
      }
    }
  };
  g.draw = ctx => {
    // Neon skyline drifting by at two depths
    for (const [depth, color, base] of [[.12, '#2f1d66', 520], [.3, '#38237a', 640]]) {
      ctx.fillStyle = color;
      for (let k = Math.floor(scroll * depth / 150) - 1; k < scroll * depth / 150 + 12; k++) {
        const hgt = 120 + ((k * 7919) % 13 + 13) % 13 * 22;
        ctx.fillRect(k * 150 - scroll * depth, base - hgt, 120, H);
      }
    }
    for (const q of plats) {
      ctx.fillStyle = '#4a3187';
      ctx.fillRect(q.x - scroll, q.y, q.w, H - q.y);
      ctx.fillStyle = '#ffb627';
      ctx.shadowColor = '#ffb627'; ctx.shadowBlur = 18;
      ctx.fillRect(q.x - scroll, q.y, q.w, 12);
      ctx.shadowBlur = 0;
    }
    // Flying bottles, flapping
    for (const f of flyers) {
      const x = f.wx - scroll, flap = Math.sin((g.t - f.t0) * 18);
      ctx.save(); ctx.translate(x, f.y + Math.sin((g.t - f.t0) * 5) * 6);
      // Neck first: it flies to the left
      ctx.scale(-1.6, 1.6);
      ctx.shadowColor = '#fff3d6'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#fff3d6';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(4, s * flap * 40 - 20, 20, s * flap * 34 - 10); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = f.low ? '#3a9a5a' : '#a0522d';
      ctx.beginPath(); ctx.roundRect(-34, -13, 50, 26, 10); ctx.fill();
      ctx.fillRect(14, -6, 22, 12);
      ctx.fillStyle = '#ffb627'; ctx.fillRect(32, -7, 8, 14);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(-24, -7, 22, 14);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a1033'; ctx.beginPath(); ctx.arc(6, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    g.ps.forEach((p, i) => {
      // Stretch when rising or falling, like a cartoon
      const st = p.dead ? 0 : clamp(Math.abs(p.vy) / 4000, 0, .22);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1 - st, 1 + st);
      drawGuy(ctx, p.id, 0, 0, 84, p.dead ? .35 : 1);
      ctx.restore();
      if (!p.dead) label(ctx, players[p.id].name, p.x, p.y - 118 - (i % 2) * 24, 20);
    });
    label(ctx, `${g.ps.filter(p => !p.dead).length} left`, W - 90, 50, 30);
  };
  return g;
}

// ---- Fizz Flap: everyone flaps through the same course at once ----
function fizzFlap() {
  const GRAV = 1900, FLAP = 620, GAP = 280, PW = 120, RAD = 30, MAX_S = 60;
  const g = { done: false, out: [] };
  let scroll = 0, speed = 320, nextPipe = 1300;
  g.scroll = () => scroll;
  const pipes = g.pipes = [];
  g.ps = ids().map((id, i) => ({ id, x: 340 + i * 22, y: 360 + (i % 3) * 60, vy: 0, dead: false }));

  g.start = () => {
    sendAll('button', { label: 'FLAP' });
    arena(g, 'Fizz Flap', 'Tap to flap. Hit a pipe or the floor and you are out.');
    g.cap = setTimeout(() => wrapUp(g, pick(g.ps.filter(p => !p.dead)).id, 'survived the whole course'), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (p && d.tap && g.t > 0 && !p.dead) { p.vy = -FLAP; Sfx.play('flap'); }
  };
  g.step = (dt, t) => {
    speed = 320 + t * 6;
    scroll += speed * dt;
    while (nextPipe < scroll + W + 200) {
      pipes.push({ x: nextPipe, gy: rand(130, H - 130 - GAP) });
      nextPipe += rand(380, 460);
    }
    while (pipes.length && pipes[0].x + PW < scroll - 200) pipes.shift();
    for (const p of g.ps) {
      p.vy += GRAV * dt;
      p.y += p.vy * dt;
      if (p.dead) continue;
      if (p.y < RAD) { p.y = RAD; p.vy = 0; }
      const wx = p.x + scroll;
      const hit = pipes.some(q => wx + RAD > q.x && wx - RAD < q.x + PW && (p.y - RAD < q.gy || p.y + RAD > q.gy + GAP));
      if (hit || p.y + RAD > H) { p.vy = -300; knockOut(g, p); }
    }
  };
  g.draw = (ctx, t) => {
    for (const q of pipes) {
      const x = q.x - scroll;
      ctx.fillStyle = '#5ee6b8';
      ctx.fillRect(x, 0, PW, q.gy);
      ctx.fillRect(x, q.gy + GAP, PW, H - q.gy - GAP);
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.fillRect(x + 14, 0, 16, q.gy);
      ctx.fillRect(x + 14, q.gy + GAP, 16, H - q.gy - GAP);
      ctx.fillStyle = '#3cbf93';
      ctx.fillRect(x - 10, q.gy - 30, PW + 20, 30);
      ctx.fillRect(x - 10, q.gy + GAP, PW + 20, 30);
    }
    g.ps.forEach((p, i) => {
      const y = t < 0 ? p.y + Math.sin(t * 4 + i) * 12 : p.y;
      ctx.save();
      ctx.translate(p.x, y);
      ctx.rotate(clamp(p.vy / 1400, -.5, p.dead ? 3 : .8));
      drawGuy(ctx, p.id, 0, 46, 72, p.dead ? .35 : 1);
      ctx.restore();
      if (!p.dead) label(ctx, players[p.id].name, p.x, y - 60, 20);
    });
    label(ctx, `${g.ps.filter(p => !p.dead).length} left`, W - 90, 50, 30);
  };
  return g;
}

// ---- Chop Shop: chop the side of the pole with the glowing notch. First to the bottom wins. ----
function chopShop() {
  const GOAL = 30, STUN = .8, SEG = 76, SHOWN = 7, MAX_S = 30;
  const g = { done: false };
  const seq = Array.from({ length: GOAL }, () => pick(['L', 'R']));
  g.ps = ids().map(id => ({ id, n: 0, stun: -9, side: 'L', chips: [] }));

  g.start = () => {
    sendAll('pad', {});
    arena(g, 'Chop Shop', 'Chop the side with the glowing notch. Wrong side stuns you!');
    g.cap = setTimeout(() => {
      const best = Math.max(...g.ps.map(p => p.n));
      wrapUp(g, pick(g.ps.filter(p => p.n === best)).id, `chopped ${best} logs`);
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || !d.press || g.done || g.t <= 0 || g.t < p.stun + STUN) return;
    p.side = d.press;
    if (d.press !== seq[p.n]) { p.stun = g.t; Sfx.play('bad'); return; }
    Sfx.play('chop');
    p.chips.push({ x: 0, y: 0, vx: d.press === 'L' ? 700 : -700, vy: -300, r: 0 });
    if (++p.n >= GOAL) wrapUp(g, id, 'chopped the whole pole first');
  };
  g.step = dt => {
    for (const p of g.ps) for (const c of p.chips) {
      c.vy += 1800 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vx * dt / 200;
    }
    for (const p of g.ps) p.chips = p.chips.filter(c => c.y < 600);
  };
  g.draw = (ctx, t) => {
    const n = g.ps.length, col = W / n, ground = H - 130;
    const pw = Math.min(150, col * .5);
    g.ps.forEach((p, i) => {
      const stunned = t - p.stun < STUN;
      const cx = col * (i + .5) + (stunned ? Math.sin(t * 60) * 6 : 0);
      for (let k = 0; k < SHOWN && p.n + k < GOAL; k++) {
        const y = ground - (k + 1) * SEG, side = seq[p.n + k];
        ctx.fillStyle = k % 2 ? '#8a5226' : '#9c5f2c';
        ctx.fillRect(cx - pw / 2, y, pw, SEG - 3);
        // The notch: a glowing bite taken out of the side you need to chop. The current log glows brightest.
        const ex = side === 'L' ? cx - pw / 2 : cx + pw / 2;
        ctx.globalAlpha = k === 0 ? 1 : .45;
        ctx.shadowColor = '#ffb627';
        ctx.shadowBlur = k === 0 ? 30 : 0;
        ctx.fillStyle = '#ffb627';
        ctx.beginPath(); ctx.arc(ex, y + SEG / 2 - 1.5, SEG * .36, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#241650';
        ctx.beginPath(); ctx.arc(ex, y + SEG / 2 - 1.5, SEG * .26, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (stunned) {
        ctx.fillStyle = 'rgba(255,90,79,.35)';
        ctx.fillRect(cx - pw / 2, ground - SHOWN * SEG, pw, SHOWN * SEG);
        label(ctx, 'STUNNED', cx, ground - SHOWN * SEG - 16, 22, '#ff5a4f');
      }
      for (const c of p.chips) {
        ctx.save();
        ctx.translate(cx + c.x, ground - SEG / 2 + c.y);
        ctx.rotate(c.r);
        ctx.fillStyle = '#9c5f2c';
        ctx.fillRect(-pw / 2, -SEG / 2, pw, SEG - 3);
        ctx.restore();
      }
      const gx = col * (i + .5) + (p.side === 'L' ? -1 : 1) * (pw / 2 + 42);
      drawGuy(ctx, p.id, gx, ground + 4, 80);
      label(ctx, players[p.id].name, col * (i + .5), ground + 50, 22);
      label(ctx, `${p.n}/${GOAL}`, col * (i + .5), ground + 85, 26, '#5ee6b8');
    });
    ctx.fillStyle = '#3a2766';
    ctx.fillRect(0, ground, W, 6);
  };
  return g;
}

// ---- Rocket Racers: top-down oval, hold left/right to steer, boost on a cooldown ----
function rocketRacers() {
  const CX = 800, CY = 450, L = 380, R = 280, TW = 200, CAR = 30, LAPS = 3, MAX_S = 90;
  const BOOST_S = .9, BOOST_CD = 3.5;
  const P = 4 * L + 2 * Math.PI * R;
  const g = { done: false };
  // Grid starts just past the finish line, two cars per row, facing right along the top straight
  g.ps = ids().sort(() => Math.random() - .5).map((id, i) => {
    const x = CX - L + 340 - (i >> 1) * 75, y = CY - R + (i % 2 ? 48 : -48);
    return { id, x, y, a: 0, vx: 0, vy: 0, left: false, right: false, boostUntil: -9, boostReady: 0, lap: 0, s: trackS(x, y) };
  });

  // Distance along the centerline, 0 at the finish line (top-left), increasing clockwise
  function trackS(x, y) {
    const dx = x - CX, dy = y - CY;
    if (dx > L) return 2 * L + R * (Math.atan2(dy, dx - L) + Math.PI / 2);
    if (dx < -L) {
      let a = Math.atan2(dy, dx + L);
      if (a < 0) a += 2 * Math.PI;
      return 4 * L + Math.PI * R + R * (a - Math.PI / 2);
    }
    return dy < 0 ? dx + L : 2 * L + Math.PI * R + (L - dx);
  }
  const progress = p => p.lap * P + p.s;

  g.start = () => {
    sendAll('pad', { hold: true, boost: BOOST_CD * 1000 });
    arena(g, 'Rocket Racers', `Hold left/right to steer, hit BOOST to zoom. ${LAPS} laps!`);
    g.cap = setTimeout(() => {
      const lead = g.ps.reduce((a, b) => progress(a) >= progress(b) ? a : b);
      wrapUp(g, lead.id, 'was out in front');
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
    if (d.boost && g.t > 0 && g.t >= p.boostReady) { p.boostUntil = g.t + BOOST_S; p.boostReady = g.t + BOOST_CD; Sfx.play('whoosh'); }
  };
  g.step = (dt, t) => {
    for (const p of g.ps) {
      p.a += (p.right - p.left) * 3.2 * dt;
      const boosting = t < p.boostUntil;
      const acc = boosting ? 1400 : 700, max = boosting ? 720 : 400;
      const hx = Math.cos(p.a), hy = Math.sin(p.a);
      // Split into forward + sideways speed: accelerate up to max (easing back down after a boost), kill most sideways drift
      let fwd = p.vx * hx + p.vy * hy, side = -p.vx * hy + p.vy * hx;
      fwd = Math.min(fwd + acc * dt, Math.max(max, fwd * Math.pow(.3, dt)));
      side *= Math.pow(.02, dt);
      p.vx = hx * fwd - hy * side;
      p.vy = hy * fwd + hx * side;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Walls: keep within TW/2 of the centerline, bounce off
      const qx = clamp(p.x, CX - L, CX + L), dx = p.x - qx, dy = p.y - CY;
      const r = Math.hypot(dx, dy) || 1, off = r - R, lim = TW / 2 - CAR;
      if (Math.abs(off) > lim) {
        const nx = dx / r, ny = dy / r, sign = Math.sign(off), r2 = R + sign * lim;
        p.x = qx + nx * r2;
        p.y = CY + ny * r2;
        const vn = p.vx * nx + p.vy * ny;
        if (vn * sign > 0) { p.vx -= 1.6 * vn * nx; p.vy -= 1.6 * vn * ny; }
        p.vx *= .9; p.vy *= .9;
      }
    }
    // Bumping: push apart and trade speed along the hit direction
    for (let i = 0; i < g.ps.length; i++) for (let j = i + 1; j < g.ps.length; j++) {
      const a = g.ps[i], b = g.ps[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (!d || d >= CAR * 2) continue;
      const nx = dx / d, ny = dy / d, push = (CAR * 2 - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny;
      if (va - vb > 0) {
        Sfx.play('bump');
        const kick = va - vb + 120;
        a.vx -= nx * kick; a.vy -= ny * kick; b.vx += nx * kick; b.vy += ny * kick;
      }
    }
    for (const p of g.ps) {
      const s = trackS(p.x, p.y);
      if (s - p.s < -P / 2) { p.lap++; Sfx.play('coin'); floatText(p.x, p.y - 70, p.lap >= LAPS ? 'FINISH!' : `Lap ${p.lap + 1}`, '#ffb627'); }
      if (s - p.s > P / 2) p.lap--;
      p.s = s;
      if (p.lap >= LAPS) return wrapUp(g, p.id, 'first across the line');
    }
  };
  g.draw = (ctx, t) => {
    const oval = () => {
      ctx.beginPath();
      ctx.moveTo(CX - L, CY - R);
      ctx.lineTo(CX + L, CY - R);
      ctx.arc(CX + L, CY, R, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(CX - L, CY + R);
      ctx.arc(CX - L, CY, R, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
    };
    oval(); ctx.lineWidth = TW + 12; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
    oval(); ctx.lineWidth = TW; ctx.strokeStyle = '#3a2d6b'; ctx.stroke();
    oval(); ctx.lineWidth = 3; ctx.setLineDash([24, 20]); ctx.strokeStyle = '#5b4a91'; ctx.stroke(); ctx.setLineDash([]);
    for (let k = 0; k < 10; k++) for (let m = 0; m < 2; m++) {
      ctx.fillStyle = (k + m) % 2 ? '#fff' : '#111';
      ctx.fillRect(CX - L - 10 + m * 10, CY - R - TW / 2 + k * TW / 10, 10, TW / 10);
    }
    // Standings in the infield
    const order = [...g.ps].sort((a, b) => progress(b) - progress(a));
    order.forEach((p, i) => label(ctx, `${i + 1}. ${players[p.id].name}  lap ${clamp(p.lap + 1, 1, LAPS)}/${LAPS}`, CX, CY - 110 + i * 32, 24));
    for (const p of g.ps) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      if (t < p.boostUntil) {
        if (Math.random() < .5) burst(p.x - Math.cos(p.a) * 40, p.y - Math.sin(p.a) * 40, ['#ffb627', '#ff7a3d'], 1, 120);
        ctx.fillStyle = '#ffb627';
        ctx.beginPath(); ctx.moveTo(-34, -13); ctx.lineTo(-80 - Math.random() * 20, 0); ctx.lineTo(-34, 13); ctx.fill();
      }
      ctx.fillStyle = hatColor(p.id);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      drawGuy(ctx, p.id, p.x, p.y + 16, 50);
      label(ctx, players[p.id].name, p.x, p.y - 56, 20);
    }
  };
  return g;
}

// Shared by the bumping games: push overlapping discs apart and trade speed along the hit direction
function bump(ps, radius, kick) {
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j];
    if (a.dead || b.dead) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (!d || d >= radius * 2) continue;
    const nx = dx / d, ny = dy / d, push = (radius * 2 - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny;
    if (va - vb > 0) {
      Sfx.play('bump');
      if (va - vb > 200) { burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#fff3d6', 6, 260); shake(5); }
      const k = va - vb + kick;
      a.vx -= nx * k; a.vy -= ny * k; b.vx += nx * k; b.vy += ny * k;
    }
  }
}

// ---- Sumo Coasters: slide around a shrinking table, shove everyone off ----
function sumoCoasters() {
  const CX = W / 2, CY = H / 2, R0 = 400, RMIN = 170, DISC = 36, MAX_S = 50, SHOVE = 420, SHOVE_CD = 2.5;
  const g = { done: false, out: [] };
  let R = R0;
  // Start in a ring facing the middle, so the first few seconds are a pile-up
  g.ps = ids().map((id, i, all) => {
    const a = i / all.length * Math.PI * 2;
    return { id, x: CX + Math.cos(a) * 200, y: CY + Math.sin(a) * 200, a: a + Math.PI, vx: 0, vy: 0, left: false, right: false, ready: 0, shoved: -9, dead: false, fell: 0 };
  });

  g.start = () => {
    sendAll('pad', { hold: true, boost: SHOVE_CD * 1000, label: 'SHOVE' });
    arena(g, 'Sumo Coasters', 'Hold left/right to turn, SHOVE to charge. Last one on the table wins.');
    g.cap = setTimeout(() => {
      const alive = g.ps.filter(p => !p.dead);
      const best = alive.reduce((a, b) => Math.hypot(a.x - CX, a.y - CY) <= Math.hypot(b.x - CX, b.y - CY) ? a : b);
      wrapUp(g, best.id, 'held the middle of the table');
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || p.dead) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
    if (d.boost && g.t > 0 && g.t >= p.ready) {
      p.vx += Math.cos(p.a) * SHOVE; p.vy += Math.sin(p.a) * SHOVE;
      p.ready = g.t + SHOVE_CD; p.shoved = g.t; Sfx.play('whoosh');
    }
  };
  g.step = (dt, t) => {
    R = t < 8 ? R0 : Math.max(RMIN, R0 - (t - 8) * 9);
    for (const p of g.ps) {
      if (p.dead) { p.fell += dt; p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      p.a += (p.right - p.left) * 3.6 * dt;
      // Constant thrust + friction: slippery, tops out around 270
      p.vx += Math.cos(p.a) * 380 * dt; p.vy += Math.sin(p.a) * 380 * dt;
      const f = Math.pow(.25, dt);
      p.vx *= f; p.vy *= f;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    bump(g.ps, DISC, 90);
    for (const p of g.ps) if (!p.dead && Math.hypot(p.x - CX, p.y - CY) > R + DISC * .3) knockOut(g, p);
  };
  g.draw = (ctx, t) => {
    ctx.fillStyle = 'rgba(255,90,79,.12)';
    ctx.beginPath(); ctx.arc(CX, CY, R0, 0, Math.PI * 2); ctx.fill();
    // A round wooden bar table
    ctx.fillStyle = '#7a4a24';
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 5;
    for (let y = CY - R0; y < CY + R0; y += 46) { ctx.beginPath(); ctx.moveTo(CX - R0, y); ctx.bezierCurveTo(CX - 100, y + 14, CX + 100, y - 14, CX + R0, y); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,243,214,.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX, CY, R * .6, 0, Math.PI * 2); ctx.stroke();
    // Fallen players shrink away; living ones on top
    for (const p of [...g.ps].sort((a, b) => b.dead - a.dead)) {
      const s = p.dead ? Math.max(0, 1 - p.fell * 1.5) : 1;
      if (!s) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(s, s);
      ctx.rotate(p.a);
      if (t - p.shoved < .3) {
        ctx.fillStyle = '#ffb627';
        ctx.beginPath(); ctx.moveTo(-DISC, -14); ctx.lineTo(-DISC - 40, 0); ctx.lineTo(-DISC, 14); ctx.fill();
      }
      ctx.fillStyle = hatColor(p.id);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, DISC, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.moveTo(DISC + 14, 0); ctx.lineTo(DISC - 2, -10); ctx.lineTo(DISC - 2, 10); ctx.fill();
      ctx.restore();
      drawGuy(ctx, p.id, p.x, p.y + 18 * s, 54 * s, p.dead ? .5 : 1);
      if (!p.dead) label(ctx, players[p.id].name, p.x, p.y - 58, 20);
    }
    label(ctx, `${g.ps.filter(p => !p.dead).length} left`, W - 90, 50, 30);
  };
  return g;
}

// ---- Stack Attack: drop plates from a swinging tray. Real physics (Matter.js): wobbly towers come down. ----
function stackAttack() {
  const { Engine, Bodies, Composite } = Matter;
  const PW = 110, PH = 18, MAX_S = 30, TRAY_Y = 140, BASE = H - 110, RELOAD = 1.1, SWING = 1.2, STEP = 1 / 60, ABOVE = 240;
  const g = { done: false, ang: 0 };
  const n = ids().length, col = W / n, amp = Math.min(col * .3, 90);
  const cx = i => col * (i + .5);
  // Every player gets their own physics world, but all trays swing on the same shared pattern
  const trayX = i => cx(i) + amp * Math.sin(g.ang);
  g.ps = ids().map((id, i) => {
    const engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 2.6;
    Composite.add(engine.world, Bodies.rectangle(cx(i), BASE + 20, PW + 20, 40, { isStatic: true, friction: 1 }));
    // ty: the tray's height in the world. It rides ABOVE px over the tower so drops stay short.
    return { id, i, engine, plates: [], ready: 0, acc: 0, cam: 0, ty: BASE - ABOVE, crash: -9 };
  });
  // Tower height: top of the highest plate that has settled above the base
  const towerTop = p => p.plates.reduce((m, b) => b.position.y < BASE && b.speed < .5 ? Math.min(m, b.bounds.min.y) : m, BASE);
  const height = p => Math.max(0, Math.round((BASE - towerTop(p)) / PH));

  g.start = () => {
    sendAll('button', { label: 'DROP' });
    arena(g, 'Stack Attack', 'Tap to drop a plate. Wobbly towers fall over, so stack carefully!');
    g.cap = setTimeout(() => {
      const best = Math.max(...g.ps.map(height));
      wrapUp(g, pick(g.ps.filter(p => height(p) === best)).id, `built a tower ${best} plate${best === 1 ? '' : 's'} high`);
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || !d.tap || g.done || g.t <= 0 || g.t < p.ready) return;
    const plate = Bodies.rectangle(trayX(p.i), p.ty - PH, PW, PH, { friction: .9, frictionStatic: 1, restitution: 0, density: .002, chamfer: { radius: 5 } });
    Composite.add(p.engine.world, plate);
    p.plates.push(plate);
    p.ready = g.t + RELOAD;
    Sfx.play('pop');
  };
  g.step = (dt, t) => {
    g.ang += SWING * dt;
    for (const p of g.ps) {
      // Fixed physics steps keep stacking stable regardless of frame rate
      for (p.acc += dt; p.acc >= STEP; p.acc -= STEP) Engine.update(p.engine, STEP * 1000);
      for (const b of p.plates) if (b.position.y > BASE + 80 && !b.fell) { b.fell = true; p.crash = t; Sfx.play('crash'); shake(8); }
      p.plates = p.plates.filter(b => {
        if (b.position.y < H + 600) return true;
        Composite.remove(p.engine.world, b);
        return false;
      });
      // Tray follows the tower; the camera only scrolls once the tray would go above the top of the screen
      p.ty += (towerTop(p) - ABOVE - p.ty) * Math.min(1, 3 * dt);
      p.cam = Math.max(0, TRAY_Y - p.ty);
    }
  };
  function plate(ctx, color) {
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.roundRect(-PW / 2, -PH / 2, PW, PH, 6); ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-PW / 2 + 10, -2, PW - 20, 4);
  }
  g.draw = (ctx, t) => {
    g.ps.forEach(p => {
      const x0 = cx(p.i), color = hatColor(p.id);
      ctx.save();
      ctx.beginPath(); ctx.rect(col * p.i, 0, col, H); ctx.clip();
      ctx.translate(0, p.cam);
      const tx = trayX(p.i), ty = p.ty;
      ctx.strokeStyle = '#4c3a85'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0 - amp - 60, ty + 4); ctx.lineTo(x0 + amp + 60, ty + 4); ctx.stroke();
      ctx.fillStyle = '#c9905a';
      ctx.fillRect(tx - 60, ty, 120, 8);
      if (t >= p.ready) { ctx.save(); ctx.translate(tx, ty - PH / 2); plate(ctx, color); ctx.restore(); }
      ctx.fillStyle = '#3a2766';
      ctx.fillRect(x0 - PW / 2 - 10, BASE, PW + 20, H);
      ctx.fillStyle = '#ffb627';
      ctx.fillRect(x0 - PW / 2 - 10, BASE, PW + 20, 6);
      for (const b of p.plates) {
        ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
        plate(ctx, color);
        ctx.restore();
      }
      ctx.restore();
      if (t - p.crash < 1) label(ctx, 'CRASH!', x0, 60, 30, '#ff5a4f');
      drawGuy(ctx, p.id, x0 - PW / 2 - 4, H - 24, 56);
      label(ctx, players[p.id].name, x0 + 16, H - 62, 20);
      label(ctx, height(p), x0 + 16, H - 26, 28, '#5ee6b8');
    });
  };
  return g;
}

// ---- Tug of War: two even teams mash to drag the rope. Only dealt with an even player count. ----
function tugOfWar() {
  const GOAL = 320, PULL = 10, MAX_S = 20, GROUND = 640;
  const g = { done: false, pos: 0, taps: {}, jig: {} };
  const all = shuffle(ids()), half = all.length / 2;
  // pos < 0 means the rope is moving left (toward Pink)
  const teams = [
    { name: 'Pink', color: '#ff4f8b', ids: all.slice(0, half), dir: -1 },
    { name: 'Mint', color: '#5ee6b8', ids: all.slice(half), dir: 1 },
  ];
  const teamOf = id => teams.find(t => t.ids.includes(id));
  const win = team => {
    const top = team.ids.reduce((a, b) => (g.taps[a] || 0) >= (g.taps[b] || 0) ? a : b);
    wrapUp(g, top, `top puller for Team ${team.name} (${g.taps[top] || 0} pulls)`);
  };

  g.start = () => {
    teams.forEach(t => t.ids.forEach(id => send(id, 'button', { label: `PULL! Team ${t.name}`, color: t.color })));
    arena(g, 'Tug of War', 'Mash PULL to drag the rope to your side!');
    g.cap = setTimeout(() => win(g.pos === 0 ? pick(teams) : teams[g.pos < 0 ? 0 : 1]), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const team = teamOf(id);
    if (!team || !d.tap || g.done || g.t <= 0) return;
    g.taps[id] = (g.taps[id] || 0) + 1;
    g.jig[id] = g.t;
    Sfx.play('tap');
    // Each tap pulls by PULL split across the team, so team size never matters
    g.pos += team.dir * PULL / team.ids.length;
    if (Math.abs(g.pos) >= GOAL) win(teams[g.pos < 0 ? 0 : 1]);
  };
  g.step = () => {};
  g.draw = (ctx, t) => {
    const mid = W / 2;
    ctx.fillStyle = '#3a2766';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    teams.forEach(team => {
      // Win lines: the rope's flag has to reach your team's line
      const x = mid + team.dir * GOAL;
      ctx.fillStyle = team.color;
      ctx.fillRect(x - 4, GROUND - 260, 8, 270);
      const pulls = team.ids.reduce((s, id) => s + (g.taps[id] || 0), 0);
      label(ctx, `Team ${team.name}`, mid + team.dir * 520, 80, 40, team.color);
      label(ctx, `${pulls} pulls`, mid + team.dir * 520, 124, 26);
    });
    ctx.setLineDash([12, 12]); ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mid, GROUND - 260); ctx.lineTo(mid, GROUND + 10); ctx.stroke(); ctx.setLineDash([]);
    const ropeY = GROUND - 80;
    ctx.strokeStyle = '#c9905a'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60 + g.pos, ropeY); ctx.lineTo(W - 60 + g.pos, ropeY); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffb627';
    ctx.beginPath(); ctx.moveTo(mid + g.pos, ropeY); ctx.lineTo(mid + g.pos - 22, ropeY + 50); ctx.lineTo(mid + g.pos + 22, ropeY + 50); ctx.fill();
    // Players line up along their half of the rope and lean back, jolting when they pull
    teams.forEach(team => team.ids.forEach((id, k) => {
      const x = mid + g.pos + team.dir * (170 + k * 88);
      const jolt = t - (g.jig[id] ?? -9) < .12 ? 8 : 0;
      ctx.save();
      ctx.translate(x + team.dir * jolt, GROUND);
      ctx.rotate(team.dir * .18);
      drawGuy(ctx, id, 0, 0, 80);
      ctx.restore();
      label(ctx, players[id].name, x, GROUND + 40, 22, team.color);
    }));
  };
  return g;
}
