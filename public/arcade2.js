// More canvas minigames. Uses the helpers in arcade.js (arena, wrapUp, knockOut, bump, drawGuy, drawAv, label, PAL...)

// ---- Hot Seat: pass the bomb before it blows. Hidden fuse of 15-30 seconds, last one standing. ----
function hotSeat() {
  const FUSE_MIN = 15, FUSE_MAX = 30;
  const g = { done: false, out: [] };
  g.ps = ids().map((id, i) => ({ id, i, dead: false }));
  let holder = null, fuse = 0, fly = null, boom = null;
  const seat = p => {
    const a = -Math.PI / 2 + p.i / g.ps.length * Math.PI * 2;
    return [W / 2 + Math.cos(a) * 560, H / 2 + 40 + Math.sin(a) * 290];
  };
  function giveTo(p, from) {
    if (from) { send(from.id, 'wait', { text: 'Phew. Passed it on.' }); Sfx.play('whoosh'); }
    holder = p;
    fly = from ? { from: seat(from), t: g.t } : null;
    send(p.id, 'button', { label: 'PASS!', color: '#ff5a4f', buzz: 200 });
  }
  function newFuse() {
    fuse = g.t + rand(FUSE_MIN, FUSE_MAX);
    giveTo(pick(g.ps.filter(p => !p.dead)));
  }

  g.start = () => {
    sendAll('wait', { text: 'If the bomb lands on you, PASS it. Fast.' });
    arena(g, 'Hot Seat', `Got the bomb? Tap PASS to throw it to someone random. It blows somewhere between ${FUSE_MIN} and ${FUSE_MAX} seconds.`);
  };
  g.input = (id, d) => {
    if (!d.tap || g.done || boom || !holder || holder.id !== id) return;
    giveTo(pick(g.ps.filter(p => !p.dead && p !== holder)), holder);
  };
  g.step = (dt, t) => {
    if (boom) {
      if (t - boom.t > 1.8) { boom = null; newFuse(); }
      return;
    }
    if (!holder) return newFuse();
    // The clock ticks at a steady pace, so it never tells you how long is left
    const beat = Math.floor(t * 2.5);
    if (beat !== Math.floor((t - dt) * 2.5)) Sfx.play(beat % 2 ? 'bombTock' : 'bombTick');
    if (t >= fuse) {
      boom = { t, p: holder };
      const p = holder;
      [p.x, p.y] = seat(p);
      Sfx.play('boom'); shake(40);
      holder = null;
      knockOut(g, p);
    }
  };
  g.draw = (ctx, t) => {
    for (const p of g.ps) {
      const [x, y] = seat(p);
      if (p === holder) {
        ctx.fillStyle = `rgba(255,90,79,${.25 + .15 * Math.sin(t * 12)})`;
        ctx.beginPath(); ctx.arc(x, y - 50, 80, 0, Math.PI * 2); ctx.fill();
      }
      drawGuy(ctx, p.id, x, y, 90, p.dead ? .3 : 1);
      label(ctx, players[p.id].name, x, y + 34, 24, p.dead ? '#8a7fae' : '#fff3d6');
    }
    // The bomb flies between seats, then sits above whoever has it
    let bx = W / 2, by = H / 2 + 40;
    const at = holder || boom?.p;
    if (at) {
      const [x, y] = seat(at);
      const k = fly ? clamp((t - fly.t) / .25, 0, 1) : 1;
      bx = fly && k < 1 ? fly.from[0] + (x - fly.from[0]) * k : x;
      by = (fly && k < 1 ? fly.from[1] + (y - fly.from[1]) * k - Math.sin(k * Math.PI) * 120 : y) - 150;
    }
    if (boom) {
      const k = (t - boom.t) / .6;
      ctx.fillStyle = `rgba(255,140,40,${Math.max(0, 1 - k)})`;
      ctx.beginPath(); ctx.arc(bx, by, 60 + k * 260, 0, Math.PI * 2); ctx.fill();
      label(ctx, 'BOOM!', bx, by + 20, 90, '#ffb627');
      return;
    }
    if (t < 0) return label(ctx, 'Who will it be?', W / 2, H / 2 + 60, 40);
    ctx.fillStyle = '#111';
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(bx, by, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#444'; ctx.fillRect(bx - 10, by - 46, 20, 12);
    ctx.strokeStyle = '#c9905a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.quadraticCurveTo(bx + 14, by - 64, bx + 26, by - 60); ctx.stroke();
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = pick(['#ffb627', '#ff7a3d', '#fff3d6']);
      ctx.beginPath(); ctx.arc(bx + 26 + rand(-10, 10), by - 60 + rand(-10, 10), rand(2, 5), 0, Math.PI * 2); ctx.fill();
    }
  };
  return g;
}

// ---- Head Count: a crowd marches past, count one kind of drink, closest guess wins ----
function headCount() {
  const PARADE = 12, ANSWER_S = 12;
  const DRINKS = Avatar.PARTS.d;
  const target = Math.floor(Math.random() * DRINKS.length);
  const name = DRINKS[target].name.replace(/y$/, 'ie') + 's';
  const count = 6 + Math.floor(Math.random() * 9);
  const g = { done: false, guesses: {}, order: [], phase: 'watch' };
  const walkers = [];
  const addWalker = av => walkers.push({ av, t0: rand(0, PARADE - 5), y: rand(330, 860), speed: rand(380, 650), dir: Math.random() < .3 ? -1 : 1 });
  for (let k = 0; k < count; k++) addWalker({ ...Avatar.random(), d: target });
  for (let k = 0, n = 14 + Math.floor(Math.random() * 12); k < n; k++) {
    const av = Avatar.random();
    while (av.d === target) av.d = Math.floor(Math.random() * DRINKS.length);
    addWalker(av);
  }
  walkers.sort((a, b) => a.y - b.y);

  function reveal() {
    if (g.phase === 'reveal') return;
    g.phase = 'reveal';
    clearTimeout(g.timer);
    const off = id => id in g.guesses ? Math.abs(g.guesses[id] - count) : Infinity;
    const best = Math.min(...ids().map(off));
    // Ties go to whoever locked in first
    const winner = best === Infinity ? pick(ids()) : g.order.find(id => off(id) === best);
    g.results = [...ids()].sort((a, b) => off(a) - off(b));
    Sfx.play('draw');
    setTimeout(() => wrapUp(g, winner, best === Infinity ? 'nobody guessed, so a random winner' : `guessed ${g.guesses[winner]} (answer: ${count})`), 3500);
  }
  g.start = () => {
    sendAll('wait', { text: `Count the ${name}! Eyes on the TV.` });
    arena(g, 'Head Count', `Count the ${name}!`);
  };
  g.input = (id, d) => {
    if (g.phase !== 'guess' || typeof d.count !== 'number' || id in g.guesses) return;
    g.guesses[id] = clamp(Math.round(d.count), 0, 99);
    Sfx.play('lock');
    g.order.push(id);
    if (ids().every(i => i in g.guesses)) reveal();
  };
  g.step = (dt, t) => {
    if (g.phase === 'watch' && t > PARADE) {
      g.phase = 'guess';
      sendAll('count', { title: `How many ${name}?`, max: 40 });
      g.timer = setTimeout(reveal, ANSWER_S * 1000);
    }
  };
  g.draw = (ctx, t) => {
    // Header: what to count, in a highlighted badge so it can't be mistaken for a marcher
    ctx.fillStyle = '#3a2766';
    ctx.beginPath(); ctx.roundRect(W / 2 - 330, 40, 660, 230, 24); ctx.fill();
    drawAv(ctx, { d: target, f: 0, h: 0, c: 0 }, W / 2 - 220, 250, 130);
    label(ctx, `Count the`, W / 2 + 70, 135, 44);
    label(ctx, `${name}!`, W / 2 + 70, 200, 60, '#ffb627');
    if (g.phase === 'watch') {
      for (const w of walkers) {
        const x = w.dir > 0 ? -100 + (t - w.t0) * w.speed : W + 100 - (t - w.t0) * w.speed;
        if (t < w.t0 || x < -120 || x > W + 120) continue;
        drawAv(ctx, w.av, x, w.y - Math.abs(Math.sin((t - w.t0) * 9)) * 12, 80);
      }
      return;
    }
    if (g.phase === 'guess') {
      label(ctx, `How many ${name}? Lock in on your phone.`, W / 2, 330, 40);
      ids().forEach((id, i, all) => {
        const x = W / 2 + (i - (all.length - 1) / 2) * 160;
        drawGuy(ctx, id, x, 600, 90, id in g.guesses ? 1 : .4);
        label(ctx, id in g.guesses ? 'Locked' : '...', x, 650, 24, '#5ee6b8');
      });
      return;
    }
    label(ctx, `${count}`, W / 2, 400, 160, '#5ee6b8');
    g.results.forEach((id, i) => {
      const y = 480 + i * 52, guess = g.guesses[id];
      drawGuy(ctx, id, W / 2 - 160, y + 20, 36);
      label(ctx, `${players[id].name}: ${guess ?? 'no guess'}${guess != null ? ` (off by ${Math.abs(guess - count)})` : ''}`, W / 2 + 40, y + 12, 28);
    });
  };
  return g;
}

// ---- Long Shot: carnival roll-a-ball horse race. Bet on the odds board, then cheer your horse home. ----
const HORSE_NAMES = ['Lucky Lager', 'Whiskey Business', 'Gin Genie', 'Sir Spritz', 'Mojito Mojo', 'Rum Runner', 'Tequila Mockingbird', 'Pinot Noir', 'Cider Rider', 'Hoppy Gilmore'];
const LANES = ['#ff4f4f', '#4fb3ff', '#ffd84d', '#5ee6b8', '#a06bff', '#ff8a3d'];

function drawHorse(ctx, x, y, color, n, legs) {
  ctx.strokeStyle = '#1a1033'; ctx.lineWidth = 3;
  // Tail and legs behind the body
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 40, y - 6); ctx.quadraticCurveTo(x - 62, y - 4, x - 60, y + 22); ctx.stroke();
  for (const [lx, ph] of [[-28, 1], [-16, -1], [18, -1], [30, 1]]) {
    ctx.beginPath(); ctx.moveTo(x + lx, y + 10); ctx.lineTo(x + lx + ph * legs * 10, y + 40); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = color; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 44, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 26, y - 12); ctx.lineTo(x + 46, y - 40); ctx.lineTo(x + 60, y - 30); ctx.lineTo(x + 40, y + 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 62, y - 38, 20, 11, .45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a1033'; ctx.beginPath(); ctx.arc(x + 62, y - 42, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 6, y + 2, 13, 0, Math.PI * 2); ctx.fill();
  label(ctx, n, x - 6, y + 10, 20, '#1a1033');
}

function longShot() {
  const BET_S = 15, STEPS = 32, TICK = .55, TRACK0 = 250, TRACK1 = 1420;
  const g = { done: false, bets: {}, cheers: {}, horseCheers: {}, phase: 'bet' };
  const names = shuffle(HORSE_NAMES.slice());
  const strength = shuffle([.3, .22, .17, .13, .1, .08]).map(s => s * rand(.85, 1.15));
  const total = strength.reduce((a, b) => a + b, 0);
  // Odds come from each horse's real chances, written old-school: "5-1"
  const horses = strength.map((s, i) => {
    const p = s / total, odds = Math.max(1, Math.round((1 - p) / p));
    return { i, n: i + 1, name: names[i], color: LANES[i], av: Avatar.random(), p, odds, pos: 0, from: 0, hopT: -9 };
  });
  const oddsText = h => `${h.odds}-1`;
  const backers = h => ids().filter(id => g.bets[id] === h.i);

  function board() {
    const rows = horses.map(h => `<tr><td class="num" style="background:${h.color}">${h.n}</td><td>${esc(h.name)}</td>
      <td class="backers">${backers(h).map(id => face(id, 34)).join('')}</td><td class="odds">${oddsText(h)}</td></tr>`).join('');
    show(`<div class="tote"><h1>Long Shot Derby</h1><div class="kicker">Place your bets! Long shots pay out more sips</div>
      <table>${rows}</table><div class="timer"><i style="animation-duration:${BET_S * 1000}ms; animation-delay:-${Date.now() - g.betStart}ms"></i></div></div>`);
  }
  function race() {
    if (g.phase !== 'bet') return;
    g.phase = 'race';
    clearTimeout(g.timer);
    // Anyone who didn't bet gets a random horse
    for (const id of ids()) {
      if (!(id in g.bets)) g.bets[id] = Math.floor(Math.random() * horses.length);
      const h = horses[g.bets[id]];
      send(id, 'button', { label: `CHEER #${h.n}!`, color: h.color });
    }
    arena(g, 'Long Shot Derby', 'Mash CHEER to push your horse!');
  }
  function photoFinish() {
    // Finished horses first (furthest past the line), then by position, coin flip on ties
    const order = [...horses].sort((a, b) => b.pos - a.pos || Math.random() - .5);
    const first = order[0];
    const backed = order.find(h => backers(h).length);
    const fans = backers(backed);
    const top = fans.reduce((a, b) => (g.cheers[a] || 0) >= (g.cheers[b] || 0) ? a : b);
    g.first = first;
    if (backed === first) wrapUp(g, top, `backed #${first.n} ${first.name} at ${oddsText(first)}`, clamp(first.odds, 2, 6));
    else wrapUp(g, top, `#${first.n} won with no backers, ${players[top].name}'s horse came closest`);
  }

  g.start = () => {
    g.betStart = Date.now();
    board();
    ids().forEach(id => send(id, 'pick', {
      title: 'Pick your horse',
      options: horses.map(h => ({ id: String(h.i), name: `#${h.n} ${h.name} · ${oddsText(h)}` })),
      single: true,
    }));
    g.timer = setTimeout(race, BET_S * 1000);
  };
  g.input = (id, d) => {
    if (g.phase === 'bet' && d.pick != null && !(id in g.bets) && horses[d.pick]) {
      const h = horses[d.pick];
      g.bets[id] = h.i;
      Sfx.play('lock');
      send(id, 'wait', { text: `You backed #${h.n} ${h.name} at ${oddsText(h)}` });
      board();
      if (ids().every(i => i in g.bets)) setTimeout(race, 1500);
    }
    if (g.phase === 'race' && d.tap && g.t > 0 && id in g.bets) {
      g.cheers[id] = (g.cheers[id] || 0) + 1;
      g.horseCheers[g.bets[id]] = (g.horseCheers[g.bets[id]] || 0) + 1;
    }
  };
  let acc = 0;
  g.step = (dt, t) => {
    acc += dt;
    if (acc < TICK) return;
    acc -= TICK;
    // Like a roll-a-ball: each tick every horse jumps 0-3 spaces. Better odds and louder cheering roll higher.
    for (const h of horses) {
      const boost = Math.min(.3, (g.horseCheers[h.i] || 0) * .025);
      const r = Math.random() + h.p * 1.2 + boost;
      h.from = h.pos;
      h.pos += r > 1.25 ? 3 : r > .95 ? 2 : r > .5 ? 1 : 0;
      if (h.pos !== h.from) { h.hopT = t; Sfx.play('tap'); }
    }
    g.horseCheers = {};
    if (horses.some(h => h.pos >= STEPS)) { Sfx.play('cheer'); photoFinish(); }
  };
  g.draw = (ctx, t) => {
    // Backboard with marquee bulbs
    ctx.fillStyle = '#2b1550';
    ctx.fillRect(0, 0, W, H);
    for (let x = 20; x < W; x += 40) for (const y of [16, H - 16]) {
      ctx.fillStyle = (x / 40 + Math.floor(t * 3)) % 2 < 1 ? '#ffd84d' : '#6b4a1a';
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    }
    const top = 60, laneH = (H - 120) / horses.length;
    horses.forEach((h, i) => {
      const y = top + i * laneH;
      ctx.fillStyle = i % 2 ? '#35206a' : '#3f2878';
      ctx.fillRect(0, y, W, laneH);
      ctx.fillStyle = h.color;
      ctx.fillRect(0, y, 14, laneH);
      ctx.beginPath(); ctx.arc(52, y + laneH / 2, 26, 0, Math.PI * 2); ctx.fill();
      label(ctx, h.n, 52, y + laneH / 2 + 10, 28, '#1a1033');
      label(ctx, oddsText(h), 140, y + laneH / 2 + 10, 28, '#ffd84d');
      // Fans of this horse wait at the finish
      backers(h).forEach((id, k) => drawGuy(ctx, id, 1475 + k * 16, y + laneH - 14, 34));
      // Horse hops between spaces
      const k = clamp((t - h.hopT) / .3, 0, 1);
      const pos = Math.min(h.from + (h.pos - h.from) * k, STEPS);
      const x = TRACK0 + pos / STEPS * (TRACK1 - TRACK0);
      const hy = y + laneH / 2 + 4 - Math.sin(k * Math.PI) * (h.pos > h.from ? 26 : 0);
      drawHorse(ctx, x, hy, h.color, h.n, k < 1 ? Math.sin(k * Math.PI * 2) : 0);
      drawAv(ctx, h.av, x - 6, hy - 14, 46);
    });
    for (let k = 0; k < 18; k++) {
      ctx.fillStyle = k % 2 ? '#fff' : '#111';
      ctx.fillRect(TRACK1 + 30, top + k * (H - 120) / 18, 14, (H - 120) / 18);
    }
    if (g.first) label(ctx, `#${g.first.n} ${g.first.name} WINS!`, W / 2, 50, 40, '#ffd84d');
  };
  return g;
}

// ---- Conga Line: never stop moving, your line grows behind you. Hit any line or wall and you're out. ----
function congaLine() {
  const CELL = 8, TURN = 3.8, MAX_S = 60, GW = Math.ceil(W / CELL), GHT = Math.ceil(H / CELL);
  const g = { done: false, out: [] };
  // Each grid cell remembers who danced there and when, so your own fresh tail doesn't count as a crash
  const owner = new Int16Array(GW * GHT).fill(-1), when = new Float32Array(GW * GHT);
  g.ps = ids().map((id, i, all) => {
    const a = i / all.length * Math.PI * 2;
    const x = W / 2 + Math.cos(a) * 130, y = H / 2 + Math.sin(a) * 110;
    // Facing outward: nobody starts on someone else's tail
    return { id, i, x, y, a, left: false, right: false, dead: false, color: PAL[i % PAL.length], trail: [[x, y]] };
  });
  const mark = (x, y, i, t) => {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = (cy + dy) * GW + cx + dx;
      if (cx + dx >= 0 && cx + dx < GW && cy + dy >= 0 && cy + dy < GHT && owner[c] < 0) { owner[c] = i; when[c] = t; }
    }
  };

  g.start = () => {
    sendAll('pad', { hold: true });
    arena(g, 'Conga Line', 'Hold left/right to steer. Hit any line or the wall and you are out!');
    g.cap = setTimeout(() => wrapUp(g, pick(g.ps.filter(p => !p.dead)).id, 'danced the longest'), COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
  };
  g.step = (dt, t) => {
    // Slow start so everyone can get their bearings, then a gradual speed-up
    const speed = Math.min(190, 100 + t * 45) + t * 3;
    for (const p of g.ps) {
      if (p.dead) continue;
      p.a += (p.right - p.left) * TURN * dt;
      // Small sub-steps so fast frames never skip over a line
      const dist = speed * dt, steps = Math.ceil(dist / 4);
      for (let s = 0; s < steps && !p.dead; s++) {
        p.x += Math.cos(p.a) * dist / steps;
        p.y += Math.sin(p.a) * dist / steps;
        const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), c = cy * GW + cx;
        const wall = p.x < 6 || p.y < 6 || p.x > W - 6 || p.y > H - 6;
        if (wall || (owner[c] >= 0 && (owner[c] !== p.i || t - when[c] > .35))) { knockOut(g, p); break; }
        mark(p.x, p.y, p.i, t);
      }
      const [lx, ly] = p.trail[p.trail.length - 1];
      if (Math.hypot(p.x - lx, p.y - ly) > 10) p.trail.push([p.x, p.y]);
    }
  };
  g.draw = ctx => {
    for (const p of g.ps) {
      ctx.strokeStyle = p.color; ctx.globalAlpha = p.dead ? .45 : 1;
      ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      p.trail.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      // Dots along the line read as a row of dancers
      ctx.fillStyle = '#fff3d6';
      p.trail.forEach(([x, y], k) => { if (k % 3 === 0) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); } });
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    for (const p of g.ps) {
      drawGuy(ctx, p.id, p.x, p.y + 22, 50, p.dead ? .4 : 1);
      if (!p.dead) label(ctx, players[p.id].name, p.x, p.y - 46, 18, p.color);
    }
    label(ctx, `${g.ps.filter(p => !p.dead).length} left`, W - 90, 50, 30);
  };
  return g;
}

// ---- Happy Hour: catch falling limes. Gold ones are worth 3. Slam into someone to knock one loose. ----
function happyHour() {
  const FLOOR = 820, PW = 70, MAX_S = 30, ACC = 2200, VMAX = 560, JUMP = 950, GRAV = 2600;
  const g = { done: false };
  // h = height above the floor
  g.ps = ids().map((id, i, all) => ({ id, x: (i + 1) * W / (all.length + 1), vx: 0, h: 0, vh: 0, left: false, right: false, limes: 0, hurt: -9 }));
  let limes = [], spawn = 0;
  const drop = (x, y, vx, vy, gold, immune) => limes.push({ x, y, vx, vy, gold, immune, landed: 0 });

  g.start = () => {
    sendAll('pad', { hold: true, boost: 500, label: 'JUMP' });
    arena(g, 'Happy Hour', 'Hold left/right to run, JUMP for the high ones. Gold limes are worth 3. Bump people to knock theirs loose!');
    g.cap = setTimeout(() => {
      const best = Math.max(...g.ps.map(p => p.limes));
      wrapUp(g, pick(g.ps.filter(p => p.limes === best)).id, `caught ${best} lime${best === 1 ? '' : 's'}`);
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
    if (d.boost && p.h === 0) { p.vh = JUMP; Sfx.play('jump'); }
  };
  g.step = (dt, t) => {
    spawn += dt * (1 + g.ps.length * .45);
    for (; spawn > 1; spawn--) drop(rand(60, W - 60), -20, rand(-40, 40), rand(60, 160), Math.random() < .08);
    for (const p of g.ps) {
      const dir = p.right - p.left;
      p.vx = dir ? clamp(p.vx + dir * ACC * dt, -VMAX, VMAX) : p.vx * Math.pow(.002, dt);
      p.x += p.vx * dt;
      if (p.x < 40 || p.x > W - 40) { p.x = clamp(p.x, 40, W - 40); p.vx = 0; }
      p.vh -= GRAV * dt;
      p.h = Math.max(0, p.h + p.vh * dt);
      if (p.h === 0) p.vh = 0;
    }
    // Bumping on a single floor: the player who got hit harder drops a lime
    const line = [...g.ps].sort((a, b) => a.x - b.x);
    for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k], b = line[k + 1];
      // You can jump over people
      if (b.x - a.x >= PW || Math.abs(a.h - b.h) > 50) continue;
      const push = (PW - (b.x - a.x)) / 2;
      a.x -= push; b.x += push;
      const impact = a.vx - b.vx;
      if (impact <= 0) continue;
      const victim = a.vx > -b.vx ? b : a;
      [a.vx, b.vx] = [b.vx * .8, a.vx * .8];
      if (impact > 450 && victim.limes > 0 && t - victim.hurt > .6) {
        victim.limes--; victim.hurt = t; Sfx.play('bump'); shake(6);
        drop(victim.x, FLOOR - victim.h - 140, rand(-250, 250), -650, false, victim);
      }
    }
    for (const l of limes) {
      l.vy += 700 * dt; l.x += l.vx * dt; l.y += l.vy * dt;
      if (l.y > FLOOR - 12) { l.y = FLOOR - 12; l.vy *= -.35; l.vx *= .6; l.landed ||= t; }
      if (l.vy <= 0 || l.landed) continue;
      const p = g.ps.find(q => q !== l.immune && Math.abs(l.x - q.x) < 46 && l.y > FLOOR - q.h - 130 && l.y < FLOOR - q.h - 40);
      if (p) { p.limes += l.gold ? 3 : 1; l.caught = true; Sfx.play(l.gold ? 'coin' : 'pop'); burst(l.x, l.y, l.gold ? '#ffd84d' : '#9bd94b', 8, 240); if (l.gold) floatText(l.x, l.y - 30, '+3', '#ffd84d'); }
    }
    limes = limes.filter(l => !l.caught && !(l.landed && t - l.landed > 1.2) && l.x > -50 && l.x < W + 50);
  };
  g.draw = (ctx, t) => {
    ctx.fillStyle = '#3a2766';
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    for (const l of limes) {
      ctx.fillStyle = l.gold ? '#ffd84d' : '#9bd94b';
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.gold ? 20 : 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = l.gold ? '#fff6c2' : '#d7f59a';
      ctx.beginPath(); ctx.arc(l.x, l.y, l.gold ? 12 : 9, 0, Math.PI * 2); ctx.fill();
    }
    for (const p of g.ps) {
      const hit = t - p.hurt < .4;
      drawGuy(ctx, p.id, p.x, FLOOR - p.h, 90, hit ? .5 : 1);
      label(ctx, p.limes, p.x, FLOOR - p.h - 130, 34, '#9bd94b');
      label(ctx, players[p.id].name, p.x, FLOOR + 40, 22);
    }
    if (t > 0) label(ctx, Math.max(0, Math.ceil(MAX_S - t)), W / 2, 60, 44, '#ffb627');
  };
  return g;
}

// ---- Spill Zone: steer around spilling your color. Most floor covered in 30s wins. ----
function spillZone() {
  const CELL = 20, MAX_S = 30, SPEED = 300, TURN = 3.4, DISC = 30, BRUSH = 2;
  const GW = W / CELL, GHT = Math.ceil(H / CELL);
  const g = { done: false };
  const owner = new Int8Array(GW * GHT).fill(-1);
  const paint = document.createElement('canvas');
  paint.width = W; paint.height = H;
  const pctx = paint.getContext('2d');
  g.ps = ids().map((id, i, all) => {
    const a = i / all.length * Math.PI * 2;
    return { id, i, x: W / 2 + Math.cos(a) * 320, y: H / 2 + Math.sin(a) * 260, a: rand(0, Math.PI * 2), vx: 0, vy: 0, left: false, right: false, cells: 0, color: PAL[i % PAL.length] };
  });

  g.start = () => {
    sendAll('pad', { hold: true });
    arena(g, 'Spill Zone', 'Hold left/right to steer. Spill your color everywhere!');
    g.cap = setTimeout(() => {
      const best = g.ps.reduce((a, b) => a.cells >= b.cells ? a : b);
      wrapUp(g, best.id, `covered ${Math.round(best.cells / (GW * GHT) * 100)}% of the floor`);
    }, COUNTDOWN + MAX_S * 1000);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p) return;
    if (d.press === 'L') p.left = true;
    if (d.press === 'R') p.right = true;
    if (d.release === 'L') p.left = false;
    if (d.release === 'R') p.right = false;
  };
  g.step = dt => {
    for (const p of g.ps) {
      p.a += (p.right - p.left) * TURN * dt;
      // Ease toward full speed in your heading, so bumps knock you around for a moment
      const k = Math.min(1, 6 * dt);
      p.vx += (Math.cos(p.a) * SPEED - p.vx) * k;
      p.vy += (Math.sin(p.a) * SPEED - p.vy) * k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < DISC || p.x > W - DISC) { p.a = Math.PI - p.a; p.vx *= -1; p.x = clamp(p.x, DISC, W - DISC); }
      if (p.y < DISC || p.y > H - DISC) { p.a = -p.a; p.vy *= -1; p.y = clamp(p.y, DISC, H - DISC); }
    }
    bump(g.ps, DISC, 120);
    for (const p of g.ps) {
      const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
      for (let dy = -BRUSH; dy <= BRUSH; dy++) for (let dx = -BRUSH; dx <= BRUSH; dx++) {
        const x = cx + dx, y = cy + dy, c = y * GW + x;
        if (x < 0 || y < 0 || x >= GW || y >= GHT || dx * dx + dy * dy > BRUSH * BRUSH + 1 || owner[c] === p.i) continue;
        if (owner[c] >= 0) g.ps[owner[c]].cells--;
        owner[c] = p.i; p.cells++;
        pctx.fillStyle = p.color;
        pctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
  };
  g.draw = (ctx, t) => {
    ctx.globalAlpha = .75;
    ctx.drawImage(paint, 0, 0);
    ctx.globalAlpha = 1;
    for (const p of g.ps) {
      ctx.fillStyle = p.color; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, DISC, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawGuy(ctx, p.id, p.x, p.y + 16, 46);
    }
    // Share bar across the top
    let x = 0;
    for (const p of [...g.ps].sort((a, b) => b.cells - a.cells)) {
      const w = p.cells / (GW * GHT) * W;
      ctx.fillStyle = p.color;
      ctx.fillRect(x, 0, w, 16);
      x += w;
    }
    if (t > 0) label(ctx, Math.max(0, Math.ceil(MAX_S - t)), W / 2, 70, 44, '#fff3d6');
  };
  return g;
}
