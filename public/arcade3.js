// Bar classics + the Clink! toast game. Uses the helpers in arcade.js (arena, wrapUp, drawGuy, label, burst, shake...)
// and addSip() from host.html for sips dealt mid-game.

// 0 -> 1 -> 0 -> 1... for meters that sweep back and forth
const pingPong = u => 1 - Math.abs(1 - (u % 2));

// ---- Beer Pong: a crosshair wanders over your rack. Tap to throw at it. First to sink all 6 wins. ----
function beerPong() {
  const MAX_S = 40, R = 30, RELOAD = .7, FLIGHT = .55, RY = 320;
  const g = { done: false };
  const n = ids().length, col = W / n, cx = i => col * (i + .5);
  // 3-2-1 triangle, pointing at the thrower
  const SPOTS = [[-1, -1], [0, -1], [1, -1], [-.5, 0], [.5, 0], [0, 1]].map(([a, b]) => [a * R * 2.15, b * R * 1.9]);
  // Everyone's crosshair follows the same path, so it is fair
  const aim = t => [Math.sin(t * 2.3) * R * 3.1, Math.sin(t * 3.7 + 1) * R * 2.5];
  g.ps = ids().map((id, i) => ({ id, i, cups: SPOTS.map(() => true), ready: 0, balls: [], sunk: 0, throws: 0 }));

  g.start = () => {
    sendAll('button', { label: 'THROW' });
    arena(g, 'Beer Pong', 'Tap to throw when the crosshair is over a cup. First to sink all 6 wins.');
    g.cap = setTimeout(() => {
      const best = Math.max(...g.ps.map(p => p.sunk));
      const top = g.ps.filter(p => p.sunk === best).sort((a, b) => a.throws - b.throws)[0];
      wrapUp(g, top.id, `sank ${best} cup${best === 1 ? '' : 's'}`);
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || !d.tap || g.done || g.t <= 0 || g.t < p.ready) return;
    const [ax, ay] = aim(g.t);
    p.balls.push({ t0: g.t, ax, ay });
    p.throws++;
    p.ready = g.t + RELOAD;
    Sfx.play('flap');
  };
  g.step = (dt, t) => {
    for (const p of g.ps) {
      for (const b of p.balls) {
        if (b.landed || t - b.t0 < FLIGHT) continue;
        b.landed = true;
        const k = SPOTS.findIndex(([x, y], i) => p.cups[i] && Math.hypot(b.ax - x, b.ay - y) < R * .85);
        if (k < 0) { b.miss = true; Sfx.play('tap'); continue; }
        p.cups[k] = false; p.sunk++;
        Sfx.play('coin');
        burst(cx(p.i) + SPOTS[k][0], RY + SPOTS[k][1], ['#ffb627', '#fffaf0'], 12, 300);
        if (p.sunk === SPOTS.length) wrapUp(g, p.id, `cleared the rack in ${p.throws} throws`);
      }
      p.balls = p.balls.filter(b => t - b.t0 < FLIGHT + .5);
    }
  };
  g.draw = (ctx, t) => {
    const [ax, ay] = aim(Math.max(0, t));
    for (const p of g.ps) {
      const x0 = cx(p.i), tw = Math.min(col - 24, 300);
      ctx.fillStyle = '#1d5c5a'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x0 - tw / 2, 120, tw, 570, 18); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,243,214,.25)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0 - tw / 2 + 14, 500); ctx.lineTo(x0 + tw / 2 - 14, 500); ctx.stroke();
      SPOTS.forEach(([x, y], i) => {
        ctx.beginPath(); ctx.arc(x0 + x, RY + y, R, 0, Math.PI * 2);
        if (!p.cups[i]) { ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(255,243,214,.25)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); return; }
        ctx.fillStyle = '#ff4f4f'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffb627'; ctx.beginPath(); ctx.arc(x0 + x, RY + y, R * .62, 0, Math.PI * 2); ctx.fill();
      });
      if (t > 0 && !g.done && p.sunk < SPOTS.length) {
        const hx = x0 + ax, hy = RY + ay, lit = t >= p.ready;
        ctx.strokeStyle = lit ? '#fff3d6' : 'rgba(255,243,214,.3)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(hx, hy, 16, 0, Math.PI * 2);
        ctx.moveTo(hx - 26, hy); ctx.lineTo(hx + 26, hy); ctx.moveTo(hx, hy - 26); ctx.lineTo(hx, hy + 26); ctx.stroke();
      }
      for (const b of p.balls) {
        const k = Math.min(1, (t - b.t0) / FLIGHT), after = t - b.t0 - FLIGHT;
        if (after > 0 && !b.miss) continue;
        // Misses bounce on toward the back of the table and fade
        const bx = x0 + b.ax * k, by = 780 + (RY + b.ay - 780) * k - Math.sin(k * Math.PI) * 170 - (after > 0 ? after * 260 : 0);
        ctx.globalAlpha = after > 0 ? Math.max(0, 1 - after * 2) : 1;
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.arc(bx, by, 9 + Math.sin(k * Math.PI) * 7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      drawGuy(ctx, p.id, x0, H - 40, 84);
      label(ctx, players[p.id].name, x0, H - 12, 20);
      label(ctx, `${SPOTS.length - p.sunk} left`, x0, 100, 28, '#5ee6b8');
    }
    if (t > 0) label(ctx, Math.max(0, Math.ceil(MAX_S - t)), W - 70, 60, 40, '#ffb627');
  };
  return g;
}

// ---- Shuffle Shot: hold to charge, let go to slide down the bar. Closest to the edge without falling off. ----
function shuffleShot() {
  const TRIES = 3, X0 = 270, X1 = 1450, D = X1 - X0, FRICTION = 700, MAX_S = 45;
  // Full power overshoots the bar by a fifth, so the sweet spot is about 90%
  const VMAX = Math.sqrt(2 * FRICTION * 1.22 * D);
  const g = { done: false };
  const n = ids().length, laneH = Math.min(150, (H - 120) / n), top = (H - laneH * n) / 2 + 20;
  g.ps = ids().map((id, i) => ({ id, i, tries: TRIES, state: 'idle', c0: 0, x: 0, v: 0, best: 0, at: 0 }));
  const power = (p, t) => Math.max(.08, pingPong((t - p.c0) * 1.5));
  const cm = d => Math.round((D - d) / D * 300);

  function end() {
    const best = Math.max(...g.ps.map(p => p.best));
    if (!best) return wrapUp(g, pick(g.ps).id, 'nobody stayed on the bar, so a random winner');
    wrapUp(g, pick(g.ps.filter(p => p.best === best)).id, `stopped ${cm(best)} cm from the edge`);
  }
  g.start = () => {
    sendAll('hold', { label: 'HOLD to charge' });
    arena(g, 'Shuffle Shot', 'Hold to charge, let go to slide. Closest to the edge without falling off wins. Best of 3.');
    g.cap = setTimeout(end, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || g.done || g.t <= 0) return;
    if (d.down && p.state === 'idle') { p.state = 'charge'; p.c0 = g.t; }
    if (d.up && p.state === 'charge') {
      p.v = power(p, g.t) * VMAX; p.x = 0; p.tries--; p.state = 'slide';
      Sfx.play('whoosh');
    }
  };
  g.step = (dt, t) => {
    for (const p of g.ps) {
      if (p.state === 'slide') {
        p.v -= FRICTION * dt; p.x += Math.max(0, p.v) * dt;
        if (p.x > D) { p.state = 'fall'; p.at = t; Sfx.play('crash'); shake(10); burst(X1 + 30, top + laneH * (p.i + 1) - 20, ['#fff3d6', '#9fd8ff'], 16); }
        else if (p.v <= 0) {
          p.state = 'rest'; p.at = t;
          if (p.x > p.best) { p.best = p.x; Sfx.play('lock'); floatText(X0 + p.x, top + laneH * p.i + 20, `${cm(p.x)} cm`, '#5ee6b8'); }
        }
      } else if ((p.state === 'fall' || p.state === 'rest') && t - p.at > .9) p.state = p.tries ? 'idle' : 'done';
    }
    if (g.ps.every(p => p.state === 'done')) end();
  };
  g.draw = (ctx, t) => {
    for (const p of g.ps) {
      const y = top + laneH * p.i, base = y + laneH - 22, color = hatColor(p.id);
      // The bar, with a gold zone near the edge
      ctx.fillStyle = '#8a5226'; ctx.fillRect(X0 - 40, base, D + 40, 16);
      ctx.fillStyle = '#b3733a'; ctx.fillRect(X0 - 40, base, D + 40, 5);
      ctx.fillStyle = 'rgba(255,182,39,.5)'; ctx.fillRect(X1 - D * .15, base, D * .15, 16);
      ctx.fillStyle = '#ffb627'; ctx.fillRect(X1 - D * .05, base, D * .05, 16);
      if (p.best) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(X0 + p.best, base - 2); ctx.lineTo(X0 + p.best - 10, base - 22); ctx.lineTo(X0 + p.best + 10, base - 22); ctx.fill(); }
      label(ctx, players[p.id].name, 110, base - 34, 22);
      label(ctx, p.best ? `${cm(p.best)} cm` : '', 110, base - 6, 20, '#5ee6b8');
      for (let k = 0; k < TRIES; k++) {
        ctx.fillStyle = k < p.tries ? '#fff3d6' : 'rgba(255,243,214,.2)';
        ctx.beginPath(); ctx.arc(88 + k * 22, base + 18, 7, 0, Math.PI * 2); ctx.fill();
      }
      // Power meter, with a notch where the edge is
      const mh = laneH - 40, mx = 205, my = base - mh + 10;
      ctx.fillStyle = '#1a1033'; ctx.fillRect(mx, my, 18, mh);
      if (p.state === 'charge') {
        const k = power(p, t);
        ctx.fillStyle = k > .93 ? '#ff5a4f' : '#5ee6b8';
        ctx.fillRect(mx, my + mh * (1 - k), 18, mh * k);
      }
      ctx.fillStyle = '#ffb627'; ctx.fillRect(mx - 5, my + mh * (1 - .905) - 2, 28, 4);
      // The glass is you
      const size = Math.min(84, laneH * .62);
      if (p.state === 'fall') {
        const k = t - p.at;
        ctx.save(); ctx.translate(X1 + 40 + k * 120, base + k * k * 900); ctx.rotate(k * 5);
        drawGuy(ctx, p.id, 0, 0, size); ctx.restore();
      } else if (p.state !== 'done' || p.best) {
        const x = p.state === 'slide' || p.state === 'rest' ? p.x : p.state === 'done' ? p.best : 0;
        drawGuy(ctx, p.id, X0 + x, base, size, p.state === 'done' ? .6 : 1);
      }
    }
    ctx.fillStyle = 'rgba(255,90,79,.5)'; ctx.fillRect(X1, top, 4, laneH * n);
    label(ctx, 'EDGE', X1 + 60, top + 6, 22, '#ff5a4f');
  };
  return g;
}

// ---- Pour Decisions: hold to pour, stop on the line. The tap sputters. Overflow is a spill. ----
function pourDecisions() {
  const POUR_S = 7, SHOW_S = 2.6, CYCLE = POUR_S + SHOW_S, SPILL = .3;
  const g = { done: false, order: -1, showing: false };
  const targets = shuffle([rand(.3, .45), rand(.55, .7), rand(.82, .93)]);
  const n = ids().length, col = W / n, cx = i => col * (i + .5);
  const GW = Math.min(170, col * .62), GH = 400, GB = 650;
  g.ps = ids().map((id, i) => ({ id, i, lvl: 0, pour: false, bust: false, total: 0, miss: null }));
  // Tap pressure wobbles, the same for everyone
  const rate = t => .15 + .13 * (.5 + .5 * Math.sin(t * 2.6));
  const pct = v => Math.round(v * 100);

  g.start = () => {
    sendAll('hold', { label: 'HOLD to pour' });
    arena(g, 'Pour Decisions', 'Hold to pour. Stop right on the line. Overflow and it is a spill!');
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.down) p.pour = true;
    if (d.up) p.pour = false;
  };
  g.step = (dt, t) => {
    const k = Math.floor(t / CYCLE), u = t - k * CYCLE;
    if (k !== g.order && k < targets.length) { g.order = k; g.showing = false; g.ps.forEach(p => { if (p.bust) { p.pour = false; send(p.id, 'hold', { label: 'HOLD to pour' }); } p.lvl = 0; p.bust = false; p.miss = null; }); Sfx.play('card'); }
    if (u >= POUR_S && !g.showing) {
      g.showing = true;
      for (const p of g.ps) { p.miss = p.bust ? SPILL : Math.abs(p.lvl - targets[g.order]); p.total += p.miss; }
      Sfx.play('draw');
    }
    if (k >= targets.length) {
      const best = Math.min(...g.ps.map(p => p.total));
      const w = pick(g.ps.filter(p => p.total === best));
      return wrapUp(g, w.id, `only ${pct(best)}% off across ${targets.length} pours`);
    }
    if (g.showing) return;
    for (const p of g.ps) {
      if (!p.pour || p.bust) continue;
      p.lvl += rate(t) * dt;
      Sfx.play('fizz');
      if (p.lvl >= 1) { p.lvl = 1; p.bust = true; p.pour = false; Sfx.play('splash'); shake(8); burst(cx(p.i), GB - GH, ['#ffb627', '#fffaf0'], 26, 380); send(p.id, 'hold', { label: 'SPILLED!', color: '#ff5a4f', buzz: 200 }); }
    }
  };
  g.draw = (ctx, t) => {
    const target = targets[Math.max(0, g.order)], u = Math.max(0, t) % CYCLE;
    label(ctx, `Order ${Math.max(0, g.order) + 1} of ${targets.length}: ${target < .5 ? 'a small one' : target < .75 ? 'a proper pour' : 'right to the top'}`, W / 2, 70, 40, '#ffb627');
    if (t > 0 && !g.showing) { ctx.fillStyle = '#ffb627'; ctx.fillRect(W / 2 - 300, 92, 600 * (1 - u / POUR_S), 8); }
    for (const p of g.ps) {
      const x0 = cx(p.i), bw = GW * .78;
      const glass = () => { ctx.beginPath(); ctx.moveTo(x0 - GW / 2, GB - GH); ctx.lineTo(x0 + GW / 2, GB - GH); ctx.lineTo(x0 + bw / 2, GB); ctx.lineTo(x0 - bw / 2, GB); ctx.closePath(); };
      const pouring = p.pour && !p.bust && !g.showing && t > 0 && !g.done;
      // Tap and stream
      ctx.fillStyle = '#bdbdcb'; ctx.fillRect(x0 - 12, 120, 24, 60); ctx.fillRect(x0 - 40, 120, 80, 16);
      if (pouring) { ctx.fillStyle = '#ffb627'; const w = 6 + rate(t) * 40; ctx.fillRect(x0 - w / 2, 180, w, GB - p.lvl * GH - 180); }
      ctx.save(); glass(); ctx.clip();
      ctx.fillStyle = 'rgba(207,227,255,.14)'; ctx.fillRect(x0 - GW, GB - GH, GW * 2, GH);
      const ly = GB - p.lvl * GH;
      ctx.fillStyle = '#ffb627'; ctx.fillRect(x0 - GW, ly, GW * 2, GB - ly);
      if (p.lvl > 0) { ctx.fillStyle = '#fffaf0'; ctx.fillRect(x0 - GW, ly - (pouring ? 18 : 10), GW * 2, pouring ? 18 : 10); }
      ctx.restore();
      glass(); ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 5; ctx.stroke();
      // The line
      const ty = GB - target * GH;
      ctx.setLineDash([12, 8]); ctx.strokeStyle = '#5ee6b8'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x0 - GW / 2 - 14, ty); ctx.lineTo(x0 + GW / 2 + 14, ty); ctx.stroke(); ctx.setLineDash([]);
      if (p.bust) label(ctx, 'SPILLED!', x0, GB - GH - 20, 30, '#ff5a4f');
      else if (p.miss != null) label(ctx, `${pct(p.miss)}% off`, x0, GB - GH - 20, 30, p.miss < .04 ? '#5ee6b8' : '#fff3d6');
      drawGuy(ctx, p.id, x0 - GW / 2 - 10, H - 70, 70);
      label(ctx, players[p.id].name, x0 + 24, H - 110, 22);
      label(ctx, `${pct(p.total)}% off`, x0 + 24, H - 76, 24, '#5ee6b8');
    }
  };
  return g;
}

// ---- Flip Cup: two teams, one cup at a time. Tap when the needle is in the green. ----
function flipCup() {
  const TOTAL = 6, MAX_S = 45, LOCK = .45, ZONE = .22;
  const g = { done: false };
  const all = shuffle(ids()), half = Math.floor(all.length / 2) + (all.length % 2 && Math.random() < .5 ? 1 : 0);
  // Teams can be uneven: both flip the same 6 cups, a short team just takes more turns each
  const teams = [
    { name: 'Pink', color: '#ff4f8b', ids: all.slice(0, half), y: 400 },
    { name: 'Mint', color: '#5ee6b8', ids: all.slice(half), y: 790 },
  ].map(t => ({ ...t, n: 0, miss: {}, tryT: -9, tryOk: false, zone: rand(.25, .75), off: rand(0, 2) }));
  const active = team => team.ids[team.n % team.ids.length];
  const needle = (team, t) => pingPong(t * 1.5 + team.off);
  const cupX = k => 460 + k * 136;
  function turn(team) {
    const up = team.n < TOTAL && active(team);
    team.ids.forEach(id => id === up
      ? send(id, 'button', { label: 'FLIP!', color: team.color, buzz: 80 })
      : send(id, 'wait', { text: `Cheer on Team ${team.name}!` }));
  }
  function win(team) {
    const fewest = Math.min(...team.ids.map(id => team.miss[id] || 0));
    const mvp = pick(team.ids.filter(id => (team.miss[id] || 0) === fewest));
    wrapUp(g, mvp, `Team ${team.name} flipped first. Steadiest hands: ${fewest} miss${fewest === 1 ? '' : 'es'}`);
  }

  g.start = () => {
    teams.forEach(turn);
    arena(g, 'Flip Cup', 'Tap FLIP when the needle is in the green. First team to flip all 6 wins.');
    g.cap = setTimeout(() => win(teams[0].n === teams[1].n ? pick(teams) : teams[0].n > teams[1].n ? teams[0] : teams[1]), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const team = teams.find(t => t.ids.includes(id));
    if (!team || !d.tap || g.done || g.t <= 0 || team.n >= TOTAL || active(team) !== id || g.t - team.tryT < LOCK) return;
    team.tryT = g.t;
    team.tryOk = Math.abs(needle(team, g.t) - team.zone) < ZONE / 2;
    if (!team.tryOk) { team.miss[id] = (team.miss[id] || 0) + 1; return Sfx.play('tap'); }
    Sfx.play('pop');
    burst(cupX(team.n), team.y - 30, team.color, 10, 260);
    team.n++; team.zone = rand(.2, .8); team.off = rand(0, 2);
    if (team.n >= TOTAL) return win(team);
    turn(team);
  };
  g.step = () => {};
  function cup(ctx, color, flipped, alpha = 1) {
    // Drawn with its base at (0, 0)
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
    const a = flipped ? 30 : 20, b = flipped ? 20 : 30;
    ctx.beginPath(); ctx.moveTo(-a, 0); ctx.lineTo(a, 0); ctx.lineTo(b, -56); ctx.lineTo(-b, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  g.draw = (ctx, t) => {
    for (const team of teams) {
      const y = team.y, anim = clamp((t - team.tryT) / LOCK, 0, 1), flying = anim < 1;
      label(ctx, `Team ${team.name}`, 190, y - 90, 40, team.color);
      label(ctx, `${team.n} / ${TOTAL}`, 190, y - 40, 34);
      // Who is standing behind each cup
      for (let k = 0; k < TOTAL; k++) {
        const id = team.ids[k % team.ids.length], up = k === team.n && !g.done;
        drawGuy(ctx, id, cupX(k), y - 62 - (up ? Math.abs(Math.sin(t * 7)) * 10 : 0), 76, k < team.n ? .55 : 1);
        if (up) label(ctx, players[id].name, cupX(k), y - 250, 22, team.color);
      }
      ctx.fillStyle = '#8a5226'; ctx.fillRect(360, y, 880, 26);
      ctx.fillStyle = '#b3733a'; ctx.fillRect(360, y, 880, 7);
      for (let k = 0; k < TOTAL; k++) {
        const landed = team.tryOk ? k < team.n - 1 || (k === team.n - 1 && !flying) : k < team.n;
        const moving = flying && k === (team.tryOk ? team.n - 1 : team.n);
        ctx.save(); ctx.translate(cupX(k), y);
        if (moving) {
          // A good flip spins all the way over; a bad one hops and falls back
          ctx.translate(0, -Math.sin(anim * Math.PI) * (team.tryOk ? 90 : 40) - 28);
          ctx.rotate(team.tryOk ? anim * Math.PI : Math.sin(anim * Math.PI) * .9);
          ctx.translate(0, 28);
          cup(ctx, team.tryOk ? team.color : '#fff3d6', false);
        } else cup(ctx, landed ? team.color : '#fff3d6', landed, landed || k === team.n ? 1 : .35);
        ctx.restore();
      }
      if (team.n >= TOTAL || t <= 0 || g.done) continue;
      // Timing meter over the cup that is up
      const mx = cupX(team.n) - 80, my = y - 230;
      ctx.fillStyle = '#1a1033'; ctx.fillRect(mx, my, 160, 22);
      ctx.fillStyle = '#5ee6b8'; ctx.fillRect(mx + (team.zone - ZONE / 2) * 160, my, ZONE * 160, 22);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(mx + needle(team, t) * 160 - 3, my - 8, 6, 38);
    }
  };
  return g;
}

// ---- Clink!: the beat goes quiet, and everyone taps on the gold beat. Most out of sync sips, every toast. ----
function clinkGame() {
  const TOASTS = 5, LIT = 4, SILENT = [1, 2, 2, 3, 3], WINDOW = .9, SHOW_S = 3.2, PERFECT = .09, SPAN = .5;
  const g = { done: false, k: -1 };
  const ps = ids();
  const total = {};
  ps.forEach(id => total[id] = 0);
  // Each toast is faster than the last
  const toasts = [];
  for (let k = 0, s = 1; k < TOASTS; k++) {
    const beat = 60 / (84 + k * 14), target = s + (LIT + SILENT[k]) * beat;
    toasts.push({ s, beat, target, close: target + WINDOW, taps: {}, lit: -1, rev: null });
    s = target + WINDOW + SHOW_S;
  }

  g.start = () => {
    sendAll('button', { label: 'CLINK!' });
    arena(g, 'Clink!', 'Feel the beat. When it goes quiet, keep counting and tap on the gold beat. Together!');
  };
  g.input = (id, d) => {
    const c = toasts[g.k];
    // Taps only count once the last audible beat has played
    if (!c || c.rev || !d.tap || g.done || id in c.taps || !(id in total) || g.t < c.s + (LIT - 1) * c.beat + .1) return;
    c.taps[id] = g.t - c.target;
  };
  g.step = (dt, t) => {
    if (g.k < 0 || (toasts[g.k].rev && t > toasts[g.k].close + SHOW_S)) {
      if (++g.k >= TOASTS) {
        g.k = TOASTS - 1;
        const best = Math.min(...ps.map(id => total[id]));
        const w = pick(ps.filter(id => total[id] === best));
        return wrapUp(g, w, `best rhythm in the room, ${Math.round(best / TOASTS * 1000)} ms off on average`);
      }
    }
    const c = toasts[g.k];
    const lit = Math.min(LIT - 1, Math.floor((t - c.s) / c.beat));
    if (lit > c.lit && lit >= 0) { c.lit = lit; Sfx.play('tick'); }
    if (t < c.close || c.rev) return;
    const err = id => id in c.taps ? Math.min(1, Math.abs(c.taps[id])) : 1;
    ps.forEach(id => total[id] += err(id));
    const worstErr = Math.max(...ps.map(err));
    c.rev = { perfect: worstErr < PERFECT, worst: pick(ps.filter(id => err(id) === worstErr)) };
    Sfx.play('clink');
    if (c.rev.perfect) { Sfx.play('cheer'); confetti(); }
    else { addSip(c.rev.worst); send(c.rev.worst, 'button', { label: 'CLINK!', buzz: 250 }); }
  };
  g.draw = (ctx, t) => {
    const c = toasts[Math.max(0, g.k)], pips = LIT + SILENT[Math.max(0, g.k)] + 1;
    label(ctx, `Toast ${Math.max(0, g.k) + 1} of ${TOASTS}`, W / 2, 80, 40, '#ffb627');
    // Beat pips: four you can hear, a few you cannot, then the gold one
    for (let i = 0; i < pips; i++) {
      const x = W / 2 + (i - (pips - 1) / 2) * 110, gold = i === pips - 1, on = i <= c.lit && t > 0;
      ctx.beginPath(); ctx.arc(x, 180, gold ? 40 : 26, 0, Math.PI * 2);
      ctx.fillStyle = gold ? (c.rev ? '#ffb627' : 'rgba(255,182,39,.25)') : on ? '#fff3d6' : 'rgba(255,243,214,.12)';
      ctx.fill();
      ctx.strokeStyle = gold ? '#ffb627' : '#fff3d6'; ctx.lineWidth = 4; ctx.stroke();
      if (gold) label(ctx, 'CLINK', x, 250, 22, '#ffb627');
      else if (i >= LIT) label(ctx, 'shh', x, 188, 18, 'rgba(255,243,214,.5)');
    }
    if (!c.rev) {
      // Everyone holds still: no peeking at who has tapped
      const pulse = c.lit >= 0 && t > 0 ? Math.max(0, 1 - ((t - c.s) / c.beat - c.lit) * 3) : 0;
      ps.forEach((id, i) => {
        const x = W / 2 + (i - (ps.length - 1) / 2) * Math.min(180, 1300 / ps.length);
        drawGuy(ctx, id, x, 700 - (t - c.s < LIT * c.beat ? pulse * 18 : 0), 120);
        label(ctx, players[id].name, x, 745, 24);
      });
      if (t > c.s + LIT * c.beat) label(ctx, 'Keep counting...', W / 2, 420, 44, 'rgba(255,243,214,.6)');
      return;
    }
    // Reveal: where everyone landed around the beat
    const mid = W / 2, k = clamp((t - c.close) / .4, 0, 1);
    ctx.fillStyle = 'rgba(255,243,214,.15)'; ctx.fillRect(mid - 620, 520, 1240, 6);
    ctx.fillStyle = '#ffb627'; ctx.fillRect(mid - 4, 330, 8, 420);
    label(ctx, 'EARLY', mid - 540, 500, 24, 'rgba(255,243,214,.6)');
    label(ctx, 'LATE', mid + 540, 500, 24, 'rgba(255,243,214,.6)');
    label(ctx, c.rev.perfect ? 'PERFECT CLINK! Nobody drinks' : `${players[c.rev.worst].name} was out of sync. Sip!`, mid, 320, 44, c.rev.perfect ? '#5ee6b8' : '#ff5a4f');
    ps.forEach((id, i) => {
      const off = id in c.taps ? clamp(c.taps[id], -SPAN, SPAN) : SPAN, x = mid + off / SPAN * 600 * k, y = 560 + (i % 3) * 110;
      if (!c.rev.perfect && id === c.rev.worst) { ctx.fillStyle = 'rgba(255,90,79,.3)'; ctx.beginPath(); ctx.arc(x, y - 50, 70, 0, Math.PI * 2); ctx.fill(); }
      drawGuy(ctx, id, x, y, 84);
      label(ctx, id in c.taps ? `${c.taps[id] > 0 ? '+' : ''}${Math.round(c.taps[id] * 1000)} ms` : 'no tap', x, y + 30, 20, '#5ee6b8');
    });
  };
  return g;
}
