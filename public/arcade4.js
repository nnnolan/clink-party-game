// The three original games (Quick Draw, Mash, Stopwatch), redrawn on the canvas like everything else.
// Mash and Stopwatch still run their clocks on the phones, so wifi lag doesn't matter; the TV is the show.

// ---- Quick Draw: a standoff at dusk. Wait for DRAW!, then tap first. Early taps are out. ----
function quickDraw() {
  // quiet: no 3-2-1-GO, because a "GO!" here would cause false starts
  const g = { done: false, quiet: true, out: new Set(), drawAt: rand(3, 6.5), drawn: false, fell: {} };
  const ps = ids(), GROUND = 700;
  const spot = i => W / 2 + (i - (ps.length - 1) / 2) * Math.min(190, 1350 / ps.length);

  function end(id, why) {
    const pool = ps.filter(i => !g.out.has(i));
    wrapUp(g, id ?? pick(pool.length ? pool : ps), why);
  }
  g.start = () => {
    sendAll('button', { label: 'WAIT', color: '#ff5a4f' });
    arena(g, 'Quick Draw', 'Wait for DRAW!, then tap first. Tap too early and you are out.');
  };
  g.input = (id, d) => {
    if (g.done || !d.tap || g.out.has(id) || !ps.includes(id)) return;
    if (!g.drawn) {
      g.out.add(id); g.fell[id] = g.t;
      Sfx.play('bad');
      floatText(spot(ps.indexOf(id)), GROUND - 170, 'TOO SOON', '#ff5a4f');
      send(id, 'wait', { text: 'False start. You are out.', buzz: 200 });
      if (g.out.size === ps.length) end(null, 'everyone jumped the gun, so a random winner');
      return;
    }
    g.shot = id;
    Sfx.play('boom'); shake(18);
    burst(spot(ps.indexOf(id)), GROUND - 80, ['#ffb627', '#fff3d6'], 20);
    end(id, `fastest draw in the room: ${Math.round((g.t - g.drawAt) * 1000)} ms`);
  };
  g.step = (dt, t) => {
    if (!g.drawn && t >= g.drawAt) {
      g.drawn = true;
      Sfx.play('draw');
      ps.filter(i => !g.out.has(i)).forEach(i => send(i, 'button', { label: 'TAP!', color: '#5ee6b8', buzz: 100 }));
    }
    if (g.drawn && t > g.drawAt + 5) end(null, 'nobody drew, so a random winner');
  };
  g.draw = (ctx, t) => {
    // Dusk sky, low sun, dusty street
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#2a1860'); sky.addColorStop(.6, '#a8326a'); sky.addColorStop(1, '#ff8a3d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, GROUND);
    ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(W / 2, GROUND, 190, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#1a1033';
    for (const [x, w, h] of [[60, 260, 300], [330, 200, 220], [1070, 220, 250], [1300, 250, 320]]) {
      ctx.fillRect(x, GROUND - h, w, h); ctx.fillRect(x - 12, GROUND - h - 26, w + 24, 26);
    }
    ctx.fillStyle = '#3a2152'; ctx.fillRect(0, GROUND, W, H - GROUND);
    // Tumbleweed
    const tx = (t * 130 + 300) % (W + 200) - 100;
    ctx.strokeStyle = 'rgba(255,243,214,.5)'; ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(tx, GROUND + 60 - Math.abs(Math.sin(t * 3)) * 26, 30, 22, t * 3 + k * .8, 0, Math.PI * 2); ctx.stroke(); }
    ps.forEach((id, i) => {
      const x = spot(i), fell = g.fell[id];
      ctx.save(); ctx.translate(x, GROUND + 30);
      // False starters keel over
      if (fell != null) ctx.rotate(Math.min(1, (t - fell) * 4) * Math.PI / 2);
      else if (!g.drawn) ctx.translate(Math.sin(t * 40 + i) * 1.5, 0);
      drawGuy(ctx, id, 0, 0, 120, fell != null ? .5 : 1);
      ctx.restore();
      label(ctx, players[id].name, x, GROUND + 76, 24, fell != null ? '#8a7fae' : '#fff3d6');
    });
    if (!g.drawn) return label(ctx, t < 1.2 ? 'Steady...' : 'Wait for it...', W / 2, 230, 70, '#fff3d6');
    const k = Math.min(1, (t - g.drawAt) / .15);
    if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.fillRect(0, 0, W, H); }
    label(ctx, 'DRAW!', W / 2, 290, 150 + k * 90, '#5ee6b8');
  };
  return g;
}

// ---- Mash: tap as fast as you can. Every tap pumps your keg; the foam climbs. ----
function mash() {
  const MS = 5000, BASE = 760, TOP = 250;
  const g = { done: false, taps: {}, jig: {} };
  const ps = ids(), col = W / ps.length, cx = i => col * (i + .5), bw = Math.min(150, col * .55);

  g.start = () => {
    ps.forEach(i => g.taps[i] = 0);
    sendAll('mash', { count: COUNTDOWN, ms: MS });
    arena(g, 'Mash', 'Tap your phone as fast as you can!');
  };
  g.input = (id, d) => {
    if (g.done || typeof d.mash !== 'number' || !(id in g.taps)) return;
    const n = Math.min(150, Math.max(g.taps[id], Math.floor(d.mash)));
    if (n === g.taps[id]) return;
    g.taps[id] = n; g.jig[id] = g.t;
    Sfx.play('tap');
    if (n % 5 === 0) burst(cx(ps.indexOf(id)), BASE - 40, '#fffaf0', 3, 200);
  };
  g.step = (dt, t) => {
    // Phones stop counting at 5s; wait a beat for the last taps to arrive
    if (t < MS / 1000 + 1.2) return;
    const max = Math.max(...ps.map(i => g.taps[i]));
    wrapUp(g, pick(ps.filter(i => g.taps[i] === max)), `${max} taps in 5 seconds`);
  };
  g.draw = (ctx, t) => {
    const max = Math.max(30, ...ps.map(i => g.taps[i])), left = MS / 1000 - t;
    label(ctx, t < 0 ? 'Get ready' : left > 0 ? `MASH! ${left.toFixed(1)}` : 'Time!', W / 2, 110, 80, left > 0 && left < 1.5 ? '#ff5a4f' : '#ffb627');
    ps.forEach((id, i) => {
      const x = cx(i), h = g.taps[id] / max * (BASE - TOP), pump = t - (g.jig[id] ?? -9) < .08 ? 10 : 0;
      ctx.fillStyle = 'rgba(207,227,255,.12)'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x - bw / 2, TOP - 30, bw, BASE - TOP + 30, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb627'; ctx.fillRect(x - bw / 2 + 6, BASE - h, bw - 12, h - 4);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(x - bw / 2 + 6, BASE - h - 14, bw - 12, 18);
      // You ride the foam
      drawGuy(ctx, id, x, BASE - h - 10 + pump, Math.min(90, bw * .75));
      label(ctx, g.taps[id], x, BASE + 52, 44, '#5ee6b8');
      label(ctx, players[id].name, x, BASE + 88, 22);
    });
  };
  return g;
}

// ---- Stopwatch: stop the clock as close to 10.00 as you dare. Go over and you bust. ----
function stopwatch() {
  // The clock fades out from 4 to 5.5 seconds, so the rest has to be felt. It comes back for the reveal.
  const LIMIT = 10000, FADE = 4000, FADE_MS = 1500, CX = W / 2, CY = 380, R = 250;
  const g = { done: false, times: {}, revealAt: null };
  const ps = ids();
  const fmt = v => v == null ? 'BUST' : (v / 1000).toFixed(2);

  g.start = () => {
    sendAll('lock', { label: 'STOP', count: COUNTDOWN, note: 'Watch the clock on the TV. Tap STOP as close to 10.00 as you dare.' });
    arena(g, 'Stopwatch', 'Watch this clock and tap STOP on your phone as close to 10.00 as you dare. It fades out at 5, so feel the rest. Go over and you bust.');
  };
  g.input = (id, d) => {
    if (g.done || g.revealAt != null || !d.lock || id in g.times || !ps.includes(id) || g.t <= 0) return;
    // Timed against this clock: the tap's arrival, wound back by the phone's delay
    const el = Math.round(g.t * 1000 - clamp(Number(d.lag) || 0, 0, 250));
    g.times[id] = el <= LIMIT ? Math.max(0, el) : null;
    Sfx.play(g.times[id] == null ? 'bad' : 'lock');
    send(id, 'wait', { text: g.times[id] == null ? 'BUST! Too late.' : 'Stopped! Watch the TV for the reveal.' });
  };
  g.step = (dt, t) => {
    // Nobody tapped by the buzzer: bust
    if (g.revealAt == null && t * 1000 > LIMIT + 300) ps.forEach(id => { if (!(id in g.times)) { g.times[id] = null; send(id, 'wait', { text: 'BUST! Too late.' }); } });
    if (g.revealAt == null && (ps.every(i => i in g.times) || t > LIMIT / 1000 + 1.5)) {
      g.revealAt = t;
      g.order = [...ps].sort((a, b) => (g.times[b] ?? -1) - (g.times[a] ?? -1));
      Sfx.play('draw');
    }
    if (g.revealAt == null || t < g.revealAt + 3) return;
    const best = g.order[0];
    if (g.times[best] == null) wrapUp(g, pick(ps), 'everyone busted, so a random winner');
    else wrapUp(g, best, `stopped at ${fmt(g.times[best])}`);
  };
  g.draw = (ctx, t) => {
    const el = clamp(g.revealAt ?? t, 0, LIMIT / 1000);
    // How visible the hand and readout are: fully until 4 s, gone by 5.5 s, back once the times are revealed
    const vis = g.revealAt != null ? 1 : clamp(1 - (el * 1000 - FADE) / FADE_MS, 0, 1);
    const hot = el > 8 && g.revealAt != null;
    // A big pocket stopwatch: one lap of the hand is the full 10 seconds
    ctx.fillStyle = '#bdbdcb'; ctx.fillRect(CX - 24, CY - R - 46, 48, 40);
    ctx.fillStyle = '#1a1033'; ctx.strokeStyle = hot ? '#ff5a4f' : '#fff3d6'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2 - Math.PI / 2;
      label(ctx, k || 10, CX + Math.cos(a) * (R - 44), CY + Math.sin(a) * (R - 44) + 12, 34, k ? 'rgba(255,243,214,.6)' : '#ffb627');
    }
    const a = el / 10 * Math.PI * 2 - Math.PI / 2;
    ctx.globalAlpha = vis;
    ctx.strokeStyle = '#ff4f8b'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(a) * (R - 80), CY + Math.sin(a) * (R - 80)); ctx.stroke(); ctx.lineCap = 'butt';
    label(ctx, el.toFixed(2), CX, CY + 110, 64, hot ? '#ff5a4f' : '#5ee6b8');
    ctx.globalAlpha = 1 - vis;
    if (el > 0) label(ctx, 'Feel it...', CX, CY + 110, 50, '#ffb627');
    ctx.globalAlpha = 1;
    const list = g.order || ps, gap = Math.min(190, 1400 / ps.length);
    list.forEach((id, i) => {
      const x = W / 2 + (i - (ps.length - 1) / 2) * gap, bust = id in g.times && g.times[id] == null;
      if (g.order && i === 0 && !bust) { ctx.fillStyle = 'rgba(255,182,39,.25)'; ctx.beginPath(); ctx.arc(x, 760, 80, 0, Math.PI * 2); ctx.fill(); }
      drawGuy(ctx, id, x, 810, 90, bust ? .45 : 1);
      label(ctx, id in g.times ? fmt(g.times[id]) : '...', x, 852, 30, bust ? '#ff5a4f' : '#5ee6b8');
      label(ctx, players[id].name, x, 884, 20);
    });
  };
  return g;
}
