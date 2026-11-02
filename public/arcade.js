// Real-time minigames drawn on a canvas on the TV. Phones are just controllers.
// Uses globals from host.html: players, ids, show, send, sendAll, pick, finish, COUNTDOWN.
const W = 1600, H = 900;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hatColor = id => Avatar.PARTS.c[players[id].avatar.c].v;

const imgCache = {};
function avatarImg(id) {
  const svg = Avatar.svg(players[id].avatar, 100);
  if (!imgCache[svg]) {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    imgCache[svg] = im;
  }
  return imgCache[svg];
}
// Character with its feet at (x, y)
function drawGuy(ctx, id, x, y, w, alpha = 1) {
  const im = avatarImg(id);
  if (!im.complete) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, x - w / 2, y - w * 1.3, w, w * 1.3);
  ctx.globalAlpha = 1;
}
function label(ctx, text, x, y, size = 22, color = '#fff3d6') {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Runs g.step(dt, t) and g.draw(ctx, t) every frame. t is seconds since GO (negative during the countdown).
function arena(g, title, hint) {
  show(`<h1 style="margin:0 0 10px">${title}</h1><canvas id="cv" width="${W}" height="${H}"></canvas><p style="margin:10px 0 0">${hint}</p>`);
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  cv.style.cssText = `width:${Math.min(innerWidth * .84, (innerHeight * .9 - 170) * W / H)}px; border-radius:16px; background:#241650`;
  const t0 = performance.now();
  let prev = t0;
  g.t = -COUNTDOWN / 1000;
  const frame = now => {
    const dt = Math.min(.05, (now - prev) / 1000);
    prev = now;
    g.t = (now - t0 - COUNTDOWN) / 1000;
    if (g.t > 0 && !g.done) g.step(dt, g.t);
    ctx.clearRect(0, 0, W, H);
    g.draw(ctx, g.t);
    if (g.t < 0) label(ctx, Math.ceil(-g.t), W / 2, H / 2 + 70, 200, '#ffb627');
    if (g.done) {
      ctx.fillStyle = 'rgba(26,16,51,.6)';
      ctx.fillRect(0, H / 2 - 90, W, 150);
      return label(ctx, `${players[g.winner].name} wins!`, W / 2, H / 2 + 15, 80, '#ffb627');
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function wrapUp(g, winner, why) {
  if (g.done) return;
  g.done = true;
  g.winner = winner;
  clearTimeout(g.cap);
  setTimeout(() => finish(winner, why), 1800);
}
// For last-one-standing games: call when someone dies
function knockOut(g, p) {
  p.dead = true;
  g.out.push(p.id);
  send(p.id, 'wait', { text: 'You are out! Watch the screen.' });
  const alive = g.ps.filter(q => !q.dead);
  if (alive.length === 0) wrapUp(g, p.id, 'lasted the longest');
  else if (alive.length === 1 && g.ps.length > 1) wrapUp(g, alive[0].id, 'last one standing');
}

// ---- Bar Hop: auto-scrolling platforms, tap to jump, last one standing ----
function barHop() {
  const GRAV = 2600, JUMP = 1100, MAX_S = 60;
  const g = { done: false, out: [] };
  let scroll = 0, speed = 360;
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
  g.start = () => {
    sendAll('button', { label: 'JUMP' });
    arena(g, 'Bar Hop', 'Tap to jump. Fall in a gap or hit a wall and you are out.');
    g.cap = setTimeout(() => wrapUp(g, pick(g.ps.filter(p => !p.dead)).id, 'survived the whole run'), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (p && d.tap && g.t > 0) p.buf = g.t;
  };
  g.step = (dt, t) => {
    speed = 360 + t * 12;
    scroll += speed * dt;
    extend();
    for (const p of g.ps) {
      if (p.dead) { p.vy += GRAV * dt; p.y += p.vy * dt; continue; }
      // Small jump buffer and coyote time so wifi lag doesn't eat jumps
      if (t - p.buf < .15 && t - p.ground < .1) { p.vy = -JUMP; p.ground = -9; p.buf = -9; }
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
    }
  };
  g.draw = ctx => {
    for (const q of plats) {
      ctx.fillStyle = '#3a2766';
      ctx.fillRect(q.x - scroll, q.y, q.w, H - q.y);
      ctx.fillStyle = '#ffb627';
      ctx.fillRect(q.x - scroll, q.y, q.w, 12);
    }
    g.ps.forEach((p, i) => {
      drawGuy(ctx, p.id, p.x, p.y, 84, p.dead ? .35 : 1);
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
    if (p && d.tap && g.t > 0 && !p.dead) p.vy = -FLAP;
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
    if (d.press !== seq[p.n]) { p.stun = g.t; return; }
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
    if (d.boost && g.t > 0 && g.t >= p.boostReady) { p.boostUntil = g.t + BOOST_S; p.boostReady = g.t + BOOST_CD; }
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
        const kick = va - vb + 120;
        a.vx -= nx * kick; a.vy -= ny * kick; b.vx += nx * kick; b.vy += ny * kick;
      }
    }
    for (const p of g.ps) {
      const s = trackS(p.x, p.y);
      if (s - p.s < -P / 2) p.lap++;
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
