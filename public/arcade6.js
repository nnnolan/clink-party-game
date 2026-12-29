// Shot Ski. Uses the helpers in arcade.js (arena, wrapUp, drawGuy, label, burst, shake...) and addSip from host.html.

// ---- Shot Ski: everyone skis down one slope. Hit ramps, hold TRICK in the air to spin, let go before you land. ----
function shotSki() {
  const TIME = 30, SCROLL = 560, SY = 250, X0 = 170, X1 = W - 170, ACC = 2800, VMAX = 640, SPIN = Math.PI * 2 * 1.6;
  // Points for clean landings, by full spins: straight air, 360, 720, 1080, 1440
  const TRICKS = [[15, 'Air'], [100, '360!'], [250, '720!'], [450, '1080!!'], [700, '1440!!!']];
  const GATE_PTS = 25, TAU = Math.PI * 2;
  // Facing forward again: the spin so far is a whole number of turns
  const upright = r => Math.abs(r - Math.round(r / TAU) * TAU) < .02;
  const g = { done: false, objs: [], nextY: SY + 520 };
  g.ps = ids().map((id, i, all) => ({ id, i, x: X0 + (i + .5) * (X1 - X0) / all.length, vx: 0, left: false, right: false, trick: false,
    air: false, h: 0, rot: 0, airT0: 0, airDur: 0, hMax: 0, crashUntil: -9, score: 0, last: null, trail: [] }));
  const cam = t => Math.max(0, t) * SCROLL;

  // The course is built a row at a time just below the screen
  function row(wy) {
    const r = Math.random();
    if (r < .42) {
      const n = Math.random() < .5 ? 2 : 1;
      for (let k = 0; k < n; k++) g.objs.push({ type: 'ramp', x: rand(X0 + 90, X1 - 90), wy: wy + rand(-40, 40), w: 160, h: 70, big: false });
    } else if (r < .54) g.objs.push({ type: 'ramp', x: rand(X0 + 120, X1 - 120), wy, w: 210, h: 90, big: true });
    else if (r < .8) {
      for (let k = 0, n = 2 + Math.floor(Math.random() * 3); k < n; k++)
        g.objs.push({ type: Math.random() < .7 ? 'tree' : 'rock', x: rand(X0, X1), wy: wy + rand(-60, 60), r: 30 });
    } else g.objs.push({ type: 'gate', x: rand(X0 + 140, X1 - 140), wy, w: 240, got: new Set() });
    // The forest along both edges
    g.objs.push({ type: 'tree', x: rand(30, X0 - 40), wy: wy + rand(-100, 100), r: 30, edge: true });
    g.objs.push({ type: 'tree', x: rand(X1 + 40, W - 30), wy: wy + rand(-100, 100), r: 30, edge: true });
  }
  function crash(p, t, why) {
    p.crashUntil = t + 1.2; p.air = false; p.h = 0; p.rot = 0; p.vx *= .2;
    Sfx.play('crash'); shake(8);
    burst(p.x, SY - 30, ['#ffffff', '#dfeeff'], 18, 380);
    floatText(p.x, SY - 120, why, '#ff5a4f', 34);
  }
  function land(p, t) {
    // Still spinning, or still finishing a spin: wipeout
    if (p.trick || !upright(p.rot)) { p.last = 'crash'; return crash(p, t, 'WIPEOUT!'); }
    const spins = Math.round(p.rot / TAU), [pts, name] = TRICKS[Math.min(spins, TRICKS.length - 1)];
    p.air = false; p.h = 0; p.rot = 0; p.last = 'clean';
    p.score += pts;
    Sfx.play(spins ? 'coin' : 'tap');
    floatText(p.x, SY - 130, `${name} +${pts}`, spins >= 2 ? '#ff4f8b' : spins ? '#ffb627' : '#5ee6b8', spins ? 40 : 28);
    if (spins >= 2) { burst(p.x, SY - 40, CONFETTI, 24); shake(6); }
  }

  g.start = () => {
    sendAll('pad', { hold: true, boost: 1, label: 'TRICK', boostHold: true });
    arena(g, 'Shot Ski', `Steer to the ramps. Hold TRICK in the air to spin, let go before you land. ${TIME} seconds!`);
    g.cap = setTimeout(() => g.step(0, TIME + 1), COUNTDOWN + (TIME + 2) * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
    if (d.boost) p.trick = true;
    if (d.boostUp) p.trick = false;
  };
  g.step = (dt, t) => {
    if (g.done) return;
    if (t >= TIME) {
      // The shot ski at the lodge: everyone who wiped out on their last jump takes a sip
      const wiped = g.ps.filter(p => p.last === 'crash');
      wiped.forEach(p => addSip(p.id));
      g.wiped = wiped;
      const best = Math.max(...g.ps.map(p => p.score));
      const top = pick(g.ps.filter(p => p.score === best));
      return wrapUp(g, top.id, best ? `${best} trick points on the mountain` : 'nobody landed a thing, so it came down to luck');
    }
    const c = cam(t);
    while (g.nextY < c + H + 300) { row(g.nextY); g.nextY += rand(250, 330); }
    g.objs = g.objs.filter(o => o.wy - c > -200);
    for (const p of g.ps) {
      const down = t < p.crashUntil;
      const dir = down ? 0 : p.right - p.left;
      p.vx = dir ? clamp(p.vx + dir * ACC * dt, -VMAX, VMAX) : p.vx * Math.pow(.02, dt);
      p.x += p.vx * dt * (p.air ? .6 : 1);
      if (p.x < X0 || p.x > X1) { p.x = clamp(p.x, X0, X1); p.vx = 0; }
      const wy = c + SY;
      if (p.air) {
        if (p.trick) p.rot += SPIN * dt;
        else if (!upright(p.rot)) {
          // Let go mid-spin: you keep turning until you face forward again
          const next = Math.ceil(p.rot / TAU) * TAU;
          p.rot = Math.min(next, p.rot + SPIN * dt);
        }
        const u = (t - p.airT0) / p.airDur;
        p.h = 4 * p.hMax * u * (1 - u);
        if (u >= 1) land(p, t);
      } else if (!down) {
        for (const o of g.objs) {
          const dy = wy - o.wy;
          if (o.type === 'ramp' && dy > -o.h / 2 && dy < o.h / 2 && Math.abs(p.x - o.x) < o.w / 2) {
            p.air = true; p.airT0 = t; p.airDur = o.big ? 1.9 : 1.3; p.hMax = o.big ? 200 : 130; p.rot = 0;
            Sfx.play('jump');
            burst(p.x, SY, '#ffffff', 10, 260);
            break;
          }
          if ((o.type === 'tree' || o.type === 'rock') && Math.abs(dy) < 22 && Math.abs(p.x - o.x) < o.r + 16) { crash(p, t, o.type === 'tree' ? 'TREE!' : 'ROCK!'); break; }
        }
      }
      // Gates count on the ground or in the air
      for (const o of g.objs) if (o.type === 'gate' && !o.got.has(p.id) && Math.abs(wy - o.wy) < 14 && Math.abs(p.x - o.x) < o.w / 2) {
        o.got.add(p.id); p.score += GATE_PTS; Sfx.play('pop');
        floatText(p.x, SY - 100, `GATE +${GATE_PTS}`, '#4fb3ff', 26);
      }
      // Ski tracks, with a gap while airborne
      p.trail.push(p.air || down ? null : { x: p.x, wy });
      if (p.trail.length > 90) p.trail.shift();
    }
    // Skiers on the ground bump each other, and a hard hit knocks the slower one over
    for (let i = 0; i < g.ps.length; i++) for (let j = i + 1; j < g.ps.length; j++) {
      const [a, b] = g.ps[i].x <= g.ps[j].x ? [g.ps[i], g.ps[j]] : [g.ps[j], g.ps[i]];
      if (a.air || b.air || b.x - a.x >= 48) continue;
      const push = (48 - (b.x - a.x)) / 2;
      a.x -= push; b.x += push;
      const impact = a.vx - b.vx;
      if (impact > 500) {
        const victim = Math.abs(a.vx) > Math.abs(b.vx) ? b : a;
        if (t > victim.crashUntil) crash(victim, t, 'BUMPED!');
      } else if (impact > 80) Sfx.play('bump');
      const avg = (a.vx + b.vx) / 2; a.vx = b.vx = avg;
    }
  };
  g.draw = (ctx, t) => {
    const c = cam(t);
    // Snow, with faint grooves scrolling past
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#dfeaff'); sky.addColorStop(1, '#f7fbff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(160,185,230,.25)'; ctx.lineWidth = 3;
    for (let k = 0; k < 14; k++) {
      const y = ((k * 137 - c) % H + H) % H;
      ctx.beginPath(); ctx.moveTo(X0 + (k * 211) % (X1 - X0), y); ctx.lineTo(X0 + (k * 211) % (X1 - X0) + 120, y + 6); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120,150,200,.12)'; ctx.fillRect(0, 0, X0 - 30, H); ctx.fillRect(X1 + 30, 0, W - X1 - 30, H);
    // Ski tracks
    ctx.strokeStyle = 'rgba(140,170,215,.55)'; ctx.lineWidth = 4;
    for (const p of g.ps) for (const off of [-9, 9]) {
      ctx.beginPath(); let on = false;
      for (const q of p.trail) { if (!q) { on = false; continue; } const y = q.wy - c; on ? ctx.lineTo(q.x + off, y) : ctx.moveTo(q.x + off, y); on = true; }
      ctx.stroke();
    }
    // Course objects, back to front
    for (const o of [...g.objs].sort((a, b) => a.wy - b.wy)) {
      const y = o.wy - c;
      if (y < -150 || y > H + 150) continue;
      if (o.type === 'ramp') {
        ctx.fillStyle = 'rgba(60,90,150,.25)'; ctx.fillRect(o.x - o.w / 2 + 8, y + o.h / 2, o.w - 16, 26);
        const gr = ctx.createLinearGradient(0, y - o.h / 2, 0, y + o.h / 2);
        gr.addColorStop(0, '#cfe0ff'); gr.addColorStop(1, '#ffffff');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 + 14, y - o.h / 2); ctx.lineTo(o.x + o.w / 2 - 14, y - o.h / 2); ctx.lineTo(o.x + o.w / 2, y + o.h / 2); ctx.lineTo(o.x - o.w / 2, y + o.h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = o.big ? '#ffb627' : '#4fb3ff'; ctx.fillRect(o.x - o.w / 2, y + o.h / 2 - 8, o.w, 8);
        ctx.strokeStyle = o.big ? '#ffb627' : '#4fb3ff'; ctx.lineWidth = 5;
        for (const dx of [-o.w / 4, 0, o.w / 4]) { ctx.beginPath(); ctx.moveTo(o.x + dx - 12, y - 14); ctx.lineTo(o.x + dx, y); ctx.lineTo(o.x + dx + 12, y - 14); ctx.stroke(); }
        if (o.big) label(ctx, 'BIG AIR', o.x, y - o.h / 2 - 10, 20, '#d48a00');
      } else if (o.type === 'tree') {
        ctx.fillStyle = 'rgba(60,90,150,.2)'; ctx.beginPath(); ctx.ellipse(o.x + 10, y + 4, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6b4226'; ctx.fillRect(o.x - 7, y - 22, 14, 24);
        for (const [dy, w] of [[-20, 40], [-52, 32], [-80, 22]]) {
          ctx.fillStyle = '#1f6e4a'; ctx.beginPath(); ctx.moveTo(o.x - w, y + dy); ctx.lineTo(o.x + w, y + dy); ctx.lineTo(o.x, y + dy - 46); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(o.x - w * .35, y + dy - 30); ctx.lineTo(o.x + w * .35, y + dy - 30); ctx.lineTo(o.x, y + dy - 46); ctx.closePath(); ctx.fill();
        }
      } else if (o.type === 'rock') {
        ctx.fillStyle = '#7d7f96'; ctx.beginPath(); ctx.ellipse(o.x, y - 8, 34, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(o.x - 4, y - 20, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
      } else if (o.type === 'gate') {
        for (const [dx, col] of [[-o.w / 2, '#ff4f8b'], [o.w / 2, '#4fb3ff']]) {
          ctx.fillStyle = '#333'; ctx.fillRect(o.x + dx - 3, y - 70, 6, 72);
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(o.x + dx, y - 70); ctx.lineTo(o.x + dx + (dx < 0 ? 40 : -40), y - 58); ctx.lineTo(o.x + dx, y - 46); ctx.closePath(); ctx.fill();
        }
        ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(79,179,255,.5)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(o.x - o.w / 2, y); ctx.lineTo(o.x + o.w / 2, y); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // The lodge at the bottom of the hill, with the shot ski on the porch
    if (t > TIME - 1.6) {
      const ly = H + 40 - (t - (TIME - 1.6)) * SCROLL * .9;
      ctx.fillStyle = '#7a4a26'; ctx.fillRect(W / 2 - 260, ly, 520, 260);
      ctx.fillStyle = '#4a2a14'; ctx.beginPath(); ctx.moveTo(W / 2 - 300, ly); ctx.lineTo(W / 2 + 300, ly); ctx.lineTo(W / 2, ly - 140); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(W / 2 - 160, ly - 60); ctx.lineTo(W / 2 + 160, ly - 60); ctx.lineTo(W / 2, ly - 140); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(W / 2 - 200, ly + 60, 90, 70); ctx.fillRect(W / 2 + 110, ly + 60, 90, 70);
      ctx.fillStyle = '#c98a4a'; ctx.fillRect(W / 2 - 230, ly + 170, 460, 18);
      for (let k = 0; k < 6; k++) { ctx.fillStyle = '#ffb627'; ctx.fillRect(W / 2 - 200 + k * 76, ly + 148, 26, 24); }
      label(ctx, 'APRÈS', W / 2, ly + 40, 30, '#ffd84d');
    }
    // Skiers
    for (const p of [...g.ps].sort((a, b) => a.h - b.h)) {
      const down = t < p.crashUntil, s = 1 + p.h / 400, y = SY - p.h;
      ctx.fillStyle = 'rgba(60,90,150,.25)'; ctx.beginPath(); ctx.ellipse(p.x, SY + 4, 34 / s, 11 / s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(p.x, y);
      if (down) ctx.rotate(Math.PI / 2 * Math.min(1, (t - (p.crashUntil - 1.2)) * 6) * (p.vx >= 0 ? 1 : -1));
      ctx.scale(s, s);
      // Skis turn with the steering, and spin with the trick
      ctx.save(); ctx.translate(0, -2); ctx.rotate(p.air ? p.rot : p.vx / VMAX * .45);
      ctx.fillStyle = hatColor(p.id); ctx.strokeStyle = '#1a1033'; ctx.lineWidth = 2;
      for (const dx of [-11, 11]) { ctx.beginPath(); ctx.roundRect(dx - 4, -44, 8, 88, 4); ctx.fill(); ctx.stroke(); }
      ctx.restore();
      ctx.translate(0, -46); ctx.rotate(p.air ? p.rot : 0); ctx.translate(0, 46);
      drawGuy(ctx, p.id, 0, 4, 74, down && Math.floor(t * 10) % 2 ? .4 : 1);
      ctx.restore();
      if (p.air && p.trick) label(ctx, `${Math.floor(p.rot / TAU * 360)}°`, p.x, y - 120, 26, '#ff4f8b');
      label(ctx, players[p.id].name, p.x, SY + 72, 20, '#1a1033');
    }
    // Scores along the top, and the clock
    ctx.fillStyle = 'rgba(26,16,51,.75)'; ctx.fillRect(0, 0, W, 76);
    const gap = Math.min(200, 1300 / g.ps.length);
    g.ps.forEach((p, i) => {
      const x = W / 2 - 80 + (i - (g.ps.length - 1) / 2) * gap;
      drawGuy(ctx, p.id, x - 30, 70, 40);
      label(ctx, p.score, x + 24, 50, 30, '#ffb627');
    });
    if (t > 0) label(ctx, Math.max(0, Math.ceil(TIME - t)), W - 70, 54, 44, t > TIME - 5 ? '#ff5a4f' : '#fff3d6');
    if (g.wiped && g.wiped.length) label(ctx, `Shot ski! ${g.wiped.map(p => players[p.id].name).join(', ')} wiped out last and take a sip`, W / 2, H - 40, 32, '#a8326a');
  };
  return g;
}
