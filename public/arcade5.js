// Darts and King of the Keg. Uses the helpers in arcade.js and pingPong from arcade3.js.

// ---- Darts: two taps per dart. First locks the crosshair side to side, second locks it up and down. ----
function darts() {
  const DARTS = 3, MAX_S = 45, FLY = .3, REST = .7, CY = 400;
  const g = { done: false };
  const ps = ids(), col = W / ps.length, cx = i => col * (i + .5), R = Math.min(190, col * .42);
  // Rings from the outside in: [outer edge as a share of R, points, color]
  const RINGS = [[1, 5, '#2b1b5a'], [.8, 10, '#fff3d6'], [.6, 15, '#ff4f8b'], [.4, 20, '#fff3d6'], [.2, 25, '#5ee6b8'], [.08, 50, '#ffb627']];
  const points = d => { let pts = 0; for (const [edge, p] of RINGS) if (d <= edge) pts = p; return pts; };
  g.ps = ps.map((id, i) => ({ id, i, n: 0, stage: 'x', c0: 0, x: 0, y: 0, hits: [], score: 0, at: 0, best: 9 }));
  // The crosshair sweeps a little past the board on both sides, and speeds up with every dart
  const sweep = (p, t) => (pingPong((t - p.c0) * (1.1 + p.n * .35) + .5) * 2 - 1) * 1.15;

  function end() {
    const best = Math.max(...g.ps.map(p => p.score));
    // Ties go to whoever landed the single closest dart
    const top = g.ps.filter(p => p.score === best).sort((a, b) => a.best - b.best)[0];
    wrapUp(g, top.id, best ? `scored ${best} with ${DARTS} darts` : 'nobody hit the board, so it came down to luck');
  }
  g.start = () => {
    sendAll('button', { label: 'LOCK' });
    arena(g, 'Darts', 'First tap locks the crosshair side to side, second tap locks it up and down. 3 darts each.');
    g.cap = setTimeout(end, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || !d.tap || g.done || g.t <= 0) return;
    if (p.stage === 'x') { p.x = sweep(p, g.t); p.stage = 'y'; p.c0 = g.t; Sfx.play('tap'); }
    else if (p.stage === 'y') { p.y = sweep(p, g.t); p.stage = 'fly'; p.at = g.t; Sfx.play('flap'); }
  };
  g.step = (dt, t) => {
    for (const p of g.ps) {
      if (p.stage === 'fly' && t - p.at >= FLY) {
        const d = Math.hypot(p.x, p.y), pts = points(d);
        p.hits.push({ x: p.x, y: p.y }); p.score += pts; p.best = Math.min(p.best, d);
        p.stage = 'rest'; p.at = t;
        Sfx.play(pts >= 25 ? 'coin' : pts ? 'chop' : 'bad');
        floatText(cx(p.i) + p.x * R, CY + p.y * R - 30, pts ? `+${pts}` : 'MISS', pts >= 25 ? '#ffb627' : pts ? '#5ee6b8' : '#ff5a4f', 36);
        if (pts === 50) { burst(cx(p.i), CY, CONFETTI, 24); shake(8); }
      } else if (p.stage === 'rest' && t - p.at >= REST) {
        p.n++; p.c0 = t;
        p.stage = p.n < DARTS ? 'x' : 'done';
        if (p.stage === 'done') send(p.id, 'wait', { text: `All darts thrown. You scored ${p.score}.` });
      }
    }
    if (g.ps.every(p => p.stage === 'done')) end();
  };
  g.draw = (ctx, t) => {
    for (const p of g.ps) {
      const x0 = cx(p.i), color = hatColor(p.id);
      ctx.fillStyle = '#1a1033'; ctx.beginPath(); ctx.arc(x0, CY, R * 1.08, 0, Math.PI * 2); ctx.fill();
      for (const [edge, , ring] of RINGS) { ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(x0, CY, R * edge, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x0, CY, R * 1.08, 0, Math.PI * 2); ctx.stroke();
      for (const h of p.hits) {
        const hx = x0 + h.x * R, hy = CY + h.y * R;
        ctx.strokeStyle = '#1a1033'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 16, hy - 22); ctx.stroke();
        ctx.fillStyle = color; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(hx + 12, hy - 16); ctx.lineTo(hx + 30, hy - 26); ctx.lineTo(hx + 22, hy - 40); ctx.lineTo(hx + 8, hy - 26); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1a1033'; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
      }
      if (t > 0 && !g.done && (p.stage === 'x' || p.stage === 'y')) {
        const ax = x0 + (p.stage === 'x' ? sweep(p, t) : p.x) * R;
        ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.shadowColor = '#fff3d6'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(ax, CY - R * 1.2); ctx.lineTo(ax, CY + R * 1.2); ctx.stroke();
        if (p.stage === 'y') { const ay = CY + sweep(p, t) * R; ctx.beginPath(); ctx.moveTo(x0 - R * 1.2, ay); ctx.lineTo(x0 + R * 1.2, ay); ctx.stroke(); }
        ctx.shadowBlur = 0;
      }
      if (p.stage === 'fly') {
        // The dart flies in from the thrower and shrinks into the board
        const k = (t - p.at) / FLY, dx = x0 + p.x * R * k, dy = 800 + (CY + p.y * R - 800) * k;
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(dx, dy, 16 - k * 10, 0, Math.PI * 2); ctx.fill();
      }
      for (let k = 0; k < DARTS; k++) {
        ctx.fillStyle = k >= p.n + (p.stage === 'fly' || p.stage === 'rest' ? 1 : 0) ? '#fff3d6' : 'rgba(255,243,214,.2)';
        ctx.beginPath(); ctx.arc(x0 + (k - 1) * 26, CY + R * 1.08 + 34, 8, 0, Math.PI * 2); ctx.fill();
      }
      drawGuy(ctx, p.id, x0 - 50, H - 30, 80);
      label(ctx, players[p.id].name, x0 + 30, H - 84, 22);
      label(ctx, p.score, x0 + 30, H - 40, 40, '#5ee6b8');
    }
  };
  return g;
}

// ---- King of the Keg: stand on the keg, alone, to wear the crown. Run into people to knock them off. ----
function kingOfTheKeg() {
  const FLOOR = 800, PW = 64, GOAL = 8, MAX_S = 45, ACC = 2400, VMAX = 520, JUMP = 950, GRAV = 2600, KEG = 230;
  const g = { done: false };
  // One-way platforms: you land on them from above and can run behind them at floor level
  const PLATS = [{ x0: 470, x1: 640, top: 115 }, { x0: 960, x1: 1130, top: 115 }, { x0: 660, x1: 940, top: KEG }];
  const floorAt = (x, h) => PLATS.reduce((m, q) => x > q.x0 && x < q.x1 && h >= q.top - 1 ? Math.max(m, q.top) : m, 0);
  // Everyone starts on the floor, split between the two sides
  g.ps = ids().map((id, i, all) => {
    const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), per = Math.ceil(all.length / 2);
    return { id, x: W / 2 + side * (420 + k * 300 / per), vx: 0, h: 0, vh: 0, left: false, right: false, ground: true, crown: 0, hurt: -9 };
  });
  let king = null;
  const kings = () => g.ps.filter(p => p.ground && p.h === KEG);

  g.start = () => {
    sendAll('pad', { hold: true, boost: 400, label: 'JUMP' });
    arena(g, 'King of the Keg', `Stand on the keg, alone, to wear the crown. Knock everyone else off. First to ${GOAL} seconds wins.`);
    g.cap = setTimeout(() => {
      const best = Math.max(...g.ps.map(p => p.crown));
      wrapUp(g, pick(g.ps.filter(p => p.crown === best)).id, best ? `held the keg for ${best.toFixed(1)} seconds` : 'nobody held the keg, so a random winner');
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
    if (d.boost && p.ground && g.t > 0) { p.vh = JUMP; p.ground = false; Sfx.play('jump'); }
  };
  g.step = (dt, t) => {
    for (const p of g.ps) {
      const dir = p.right - p.left;
      p.vx = dir ? clamp(p.vx + dir * ACC * dt, -VMAX, VMAX) : p.vx * Math.pow(.002, dt);
      p.x += p.vx * dt;
      if (p.x < 40 || p.x > W - 40) { p.x = clamp(p.x, 40, W - 40); p.vx = 0; }
      const under = floorAt(p.x, p.h);
      p.vh -= GRAV * dt;
      p.h += p.vh * dt;
      if (p.h <= under && p.vh <= 0) { p.h = under; p.vh = 0; p.ground = true; }
      else p.ground = false;
    }
    // Shoving: whoever is moving faster sends the other one flying
    for (let i = 0; i < g.ps.length; i++) for (let j = i + 1; j < g.ps.length; j++) {
      const [a, b] = g.ps[i].x <= g.ps[j].x ? [g.ps[i], g.ps[j]] : [g.ps[j], g.ps[i]];
      if (b.x - a.x >= PW || Math.abs(a.h - b.h) > 70) continue;
      const push = (PW - (b.x - a.x)) / 2;
      a.x -= push; b.x += push;
      const impact = a.vx - b.vx;
      if (impact <= 60) continue;
      const victim = Math.abs(a.vx) >= Math.abs(b.vx) ? b : a, hitter = victim === a ? b : a, way = victim === b ? 1 : -1;
      victim.vx = way * (impact * .8 + 320); victim.vh = 380; victim.ground = false; victim.hurt = t;
      hitter.vx *= .3;
      Sfx.play('bump'); shake(6);
      burst((a.x + b.x) / 2, FLOOR - a.h - 50, '#fff3d6', 8, 280);
    }
    // The crown only counts while exactly one player is on the keg
    const up = kings();
    const now = up.length === 1 ? up[0] : null;
    if (now && now !== king) Sfx.play('coin');
    king = now;
    if (king) {
      king.crown += dt;
      if (king.crown >= GOAL) wrapUp(g, king.id, `held the keg for ${GOAL} seconds`);
    }
  };
  g.draw = (ctx, t) => {
    ctx.fillStyle = '#3a2766'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    // Crates
    for (const q of PLATS.slice(0, 2)) {
      ctx.fillStyle = '#8a5226'; ctx.strokeStyle = '#5c3414'; ctx.lineWidth = 6;
      ctx.fillRect(q.x0, FLOOR - q.top, q.x1 - q.x0, q.top); ctx.strokeRect(q.x0 + 3, FLOOR - q.top + 3, q.x1 - q.x0 - 6, q.top - 6);
      ctx.beginPath(); ctx.moveTo(q.x0 + 6, FLOOR - q.top + 6); ctx.lineTo(q.x1 - 6, FLOOR - 6); ctx.moveTo(q.x1 - 6, FLOOR - q.top + 6); ctx.lineTo(q.x0 + 6, FLOOR - 6); ctx.stroke();
    }
    // The keg, glowing while someone holds it
    const kq = PLATS[2], kx = kq.x0, kw = kq.x1 - kq.x0, ky = FLOOR - KEG;
    if (king) { ctx.shadowColor = '#ffb627'; ctx.shadowBlur = 50; }
    ctx.fillStyle = '#9c5f2c'; ctx.beginPath(); ctx.roundRect(kx, ky, kw, KEG, 30); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#bdbdcb';
    for (const y of [ky + 26, ky + KEG / 2 - 9, ky + KEG - 44]) ctx.fillRect(kx, y, kw, 18);
    ctx.fillStyle = '#ffb627'; ctx.fillRect(kx + 20, ky, kw - 40, 8);
    ctx.fillStyle = '#bdbdcb'; ctx.fillRect(kx + kw / 2 - 10, ky + KEG - 90, 20, 40); ctx.fillRect(kx + kw / 2 - 26, ky + KEG - 60, 52, 12);
    if (kings().length > 1) label(ctx, 'CONTESTED!', W / 2, ky - 190, 40, '#ff5a4f');
    for (const p of g.ps) {
      const y = FLOOR - p.h, hit = t - p.hurt < .35;
      ctx.save(); ctx.translate(p.x, y);
      if (hit) ctx.rotate((p.vx > 0 ? 1 : -1) * .5);
      drawGuy(ctx, p.id, 0, 0, 88, hit ? .6 : 1);
      ctx.restore();
      if (p === king) {
        ctx.fillStyle = '#ffb627'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
        ctx.beginPath(); [[-22, 0], [22, 0], [24, -26], [11, -13], [0, -32], [-11, -13], [-24, -26]].forEach(([dx, dy], k) => k ? ctx.lineTo(p.x + dx, y - 150 + dy) : ctx.moveTo(p.x + dx, y - 150 + dy));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      label(ctx, players[p.id].name, p.x, FLOOR + 40, 22);
    }
    // Crown time, as a row of meters along the top
    const gap = Math.min(190, 1400 / g.ps.length);
    g.ps.forEach((p, i) => {
      const x = W / 2 + (i - (g.ps.length - 1) / 2) * gap;
      drawGuy(ctx, p.id, x - 50, 96, 44);
      ctx.fillStyle = '#1a1033'; ctx.fillRect(x - 22, 56, 90, 16);
      ctx.fillStyle = p === king ? '#ffb627' : '#5ee6b8'; ctx.fillRect(x - 22, 56, 90 * Math.min(1, p.crown / GOAL), 16);
      label(ctx, p.crown.toFixed(1), x + 23, 100, 20);
    });
    if (t > 0) label(ctx, Math.max(0, Math.ceil(MAX_S - t)), W - 70, 60, 40, '#ffb627');
  };
  return g;
}
