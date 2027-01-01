// Casino games: Spin City (roulette, betting chips), Champagne Pop (cash out before the cork blows), All In (Hold'em) and The House (blackjack, one against everyone).
// Uses the helpers in arcade.js (arena, wrapUp, drawGuy, label, burst, shake...) and from host.html: addSip, settle, others.
// Phones show cards and choices with the 'table' layout and answer with { act }.

// ---- Cards ----
const SUITS = ['♠', '♥', '♦', '♣'];
const RANK_NAME = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const PLURAL = { 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces', 6: 'Sixes' };
// v: 2-14, ace high
function newDeck(decks = 1) {
  const d = [];
  for (let k = 0; k < decks; k++) for (const s of SUITS) for (let v = 2; v <= 14; v++) d.push({ v, s, r: RANK_NAME[v] || String(v) });
  return shuffle(d);
}
const cardText = c => c.r + c.s;
const isRed = c => c.s === '♥' || c.s === '♦';
// A card on the canvas, centered on (x, y). up: face up. at: when it was dealt, so it slides in from the shoe.
function drawCard(ctx, c, x, y, w, up = true, t = 99, from = [W / 2, -80]) {
  const k = c.at == null ? 1 : clamp((t - c.at) / .3, 0, 1);
  if (k <= 0) return;
  const e = 1 - Math.pow(1 - k, 3), h = w * 1.4;
  x = from[0] + (x - from[0]) * e; y = from[1] + (y - from[1]) * e;
  ctx.save();
  ctx.translate(x, y); ctx.rotate((1 - e) * -.6);
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.fillStyle = up ? '#fffaf0' : '#ff4f8b';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, w * .12); ctx.fill();
  ctx.shadowColor = 'transparent';
  if (up) {
    ctx.fillStyle = isRed(c) ? '#e0304e' : '#1a1033';
    ctx.font = `800 ${w * .34}px system-ui, sans-serif`; ctx.textAlign = 'left';
    ctx.fillText(c.r, -w / 2 + w * .1, -h / 2 + w * .38);
    ctx.textAlign = 'center'; ctx.font = `${w * .62}px system-ui, sans-serif`;
    ctx.fillText(c.s, 0, h * .2);
  } else {
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = w * .07;
    ctx.beginPath(); ctx.roundRect(-w / 2 + w * .1, -h / 2 + w * .1, w * .8, h - w * .2, w * .07); ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,240,.35)';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(0, i * h * .15, w * .08, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
// The green felt every card game is played on
function felt(ctx) {
  const g = ctx.createRadialGradient(W / 2, H * .45, 100, W / 2, H * .45, W * .7);
  g.addColorStop(0, '#1d7a4c'); g.addColorStop(1, '#0b3d26');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,216,77,.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(W / 2, -260, W * .62, 720, 0, 0, Math.PI); ctx.stroke();
}
// Seats along the bottom of the table
const seatX = (i, n) => W / 2 + (i - (n - 1) / 2) * Math.min(220, 1450 / n);
const sendTable = (id, data) => send(id, 'table', data);

// ---- Spin City: three spins of the roulette wheel. Bet chips on red, black or green before the ball slows. ----
function spinCity() {
  const SPINS = 3, BANK = 20, SPIN_S = 9, CUTOFF = 6.5, SHOW_S = 3.6;
  // What a winning bet pays, on top of getting the bet back. Green covers 0 and 00, 2 pockets of 38.
  const PAYS = { red: 1, black: 1, green: 17 };
  const POCKETS = ['0', 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const colorOf = n => typeof n === 'string' ? 'green' : REDS.has(n) ? 'red' : 'black';
  const FILL = { red: '#e0304e', black: '#1b1b24', green: '#1e9e5a' };
  const CX = 520, CY = 470, R = 340, N = POCKETS.length, SLICE = Math.PI * 2 / N;
  const g = { done: false, quiet: true, k: -1, spin: null };
  g.ps = ids().map((id, i) => ({ id, i, bank: BANK, color: null, bet: 0, broke: false }));
  const chips = n => `${n} chip${n === 1 ? '' : 's'}`;

  const ease = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  function phone(p) {
    if (!g.spin || g.spin.closed) return;
    if (p.broke) return send(p.id, 'wait', { text: 'You are out of chips. Watch the wheel.' });
    const title = `Spin ${g.k + 1} of ${SPINS} · Bank ${p.bank}`;
    const note = !p.color ? `Pick a color, then add chips. Red and black pay 1 to 1, green pays ${PAYS.green} to 1.`
      : p.bet ? `${chips(p.bet)} on ${p.color.toUpperCase()}. You can still change it until the ball slows.` : `On ${p.color.toUpperCase()}. Now add chips.`;
    sendTable(p.id, { title, note, rows: [
      ['red', 'black', 'green'].map(c => ({ act: c, label: c.toUpperCase(), color: FILL[c], sel: p.color === c, dim: p.color && p.color !== c })),
      [1, 5, 10].map(n => ({ act: '+' + n, label: '+' + n, color: '#ffb627', ink: '#1a1033', off: !p.color || p.bet + n > p.bank })),
      [{ act: 'allin', label: `ALL ${p.bank}`, color: '#ff4f8b', off: !p.color || p.bet === p.bank }, { act: 'clear', label: 'CLEAR', color: '#2b1b5a', off: !p.bet }],
    ] });
  }
  function nextSpin(t) {
    if (++g.k >= SPINS || g.ps.every(p => p.broke)) {
      const best = Math.max(...g.ps.map(p => p.bank));
      const top = pick(g.ps.filter(p => p.bank === best));
      return wrapUp(g, top.id, `walked away with ${chips(best)}`);
    }
    g.ps.forEach(p => { p.color = null; p.bet = 0; p.won = null; });
    const pocket = Math.floor(Math.random() * N);
    // The wheel turns one way and the ball the other, and the ball lands on the pocket chosen here
    g.spin = { t0: t, pocket, n: POCKETS[pocket], w0: Math.random() * Math.PI * 2, turns: -(6 + Math.random() * 2), closed: false, scored: false };
    g.ps.forEach(phone);
    Sfx.play('whoosh');
  }
  const wheelAt = (s, t) => s.w0 + ease((t - s.t0) / SPIN_S) * Math.PI * 3;
  const ballAt = (s, t) => wheelAt(s, t) + (s.pocket + .5) * SLICE + s.turns * Math.PI * 2 * (1 - ease((t - s.t0) / SPIN_S));

  g.start = () => {
    sendAll('wait', { text: 'Get ready to bet' });
    arena(g, 'Spin City', `Everyone starts with ${BANK} chips. Bet on red, black or green on your phone. Most chips after ${SPINS} spins wins.`);
  };
  g.input = (id, d) => {
    const s = g.spin, p = g.ps.find(q => q.id === id);
    if (!s || s.closed || !p || p.broke || !d.act) return;
    if (PAYS[d.act]) p.color = d.act;
    else if (!p.color) return;
    else if (d.act === 'clear') p.bet = 0;
    else if (d.act === 'allin') p.bet = p.bank;
    else if (/^\+\d+$/.test(d.act)) p.bet = Math.min(p.bank, p.bet + Number(d.act.slice(1)));
    else return;
    Sfx.play(d.act[0] === '+' || d.act === 'allin' ? 'coin' : 'tap');
    phone(p);
  };
  let lastTick = 0;
  g.step = (dt, t) => {
    const s = g.spin;
    if (!s) return nextSpin(t);
    const u = (t - s.t0) / SPIN_S;
    // Ball clicks over the frets, slower and slower
    const fret = Math.floor(ballAt(s, t) / SLICE);
    if (u < 1 && fret !== lastTick) { lastTick = fret; if (u > .45) Sfx.play('tick'); }
    if (!s.closed && t - s.t0 > CUTOFF) {
      s.closed = true;
      Sfx.play('lock');
      g.ps.forEach(p => { if (!p.broke) send(p.id, 'wait', { text: p.bet ? `No more bets! ${chips(p.bet)} on ${p.color.toUpperCase()}.` : 'No more bets! You sat this spin out.' }); });
    }
    if (u >= 1 && !s.scored) {
      s.scored = true;
      const col = colorOf(s.n);
      Sfx.play(col === 'green' ? 'boom' : 'coin');
      if (col === 'green') { shake(14); burst(CX, CY, ['#1e9e5a', '#ffb627', '#fffaf0'], 40, 600); }
      g.ps.forEach(p => {
        if (p.broke) return;
        p.won = !p.bet ? null : p.color === col ? p.bet * PAYS[col] : -p.bet;
        if (p.won) { p.bank += p.won; floatText(scoreX(p.i), 700, `${p.won > 0 ? '+' : ''}${p.won}`, p.won > 0 ? '#ffb627' : '#ff5a4f', 40); }
        // Green zero: the house wins, and everyone who didn't call it sips
        if (col === 'green' && p.color !== 'green') addSip(p.id);
        let text = p.won > 0 ? `${s.n} ${col}! You win ${chips(p.won)}.` : p.won < 0 ? `${s.n} ${col}. You lose ${chips(-p.bet)}.` : `${s.n} ${col}.`;
        if (col === 'green' && p.color !== 'green') text += ' Green! The house wins, take a sip.';
        // Lost every chip: that's a sip, and you sit out the rest
        if (p.bank <= 0) { p.broke = true; addSip(p.id); text += ' You are broke! Take a sip.'; }
        send(p.id, 'wait', { text: `${text} Bank: ${p.bank}` });
      });
    }
    if (u >= 1 && t - s.t0 > SPIN_S + SHOW_S) nextSpin(t);
  };
  const scoreX = i => 960 + (i + .5) * Math.min(150, 600 / g.ps.length);
  g.draw = (ctx, t) => {
    ctx.fillStyle = '#0b3d26'; ctx.fillRect(0, 0, W, H);
    const s = g.spin, wr = s ? wheelAt(s, Math.max(t, 0)) : 0;
    // Wheel: wooden rim, pockets, numbers, hub
    ctx.fillStyle = '#5c3414'; ctx.beginPath(); ctx.arc(CX, CY, R + 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5226'; ctx.beginPath(); ctx.arc(CX, CY, R + 20, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(wr);
    for (let i = 0; i < N; i++) {
      ctx.fillStyle = FILL[colorOf(POCKETS[i])];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, i * SLICE, (i + 1) * SLICE); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.rotate((i + .5) * SLICE); ctx.translate(R - 30, 0); ctx.rotate(Math.PI / 2);
      label(ctx, POCKETS[i], 0, 8, 22, '#fffaf0'); ctx.restore();
    }
    ctx.strokeStyle = '#d9b26b'; ctx.lineWidth = 3;
    for (let i = 0; i < N; i++) { ctx.beginPath(); ctx.moveTo(Math.cos(i * SLICE) * R * .62, Math.sin(i * SLICE) * R * .62); ctx.lineTo(Math.cos(i * SLICE) * R, Math.sin(i * SLICE) * R); ctx.stroke(); }
    ctx.fillStyle = '#3a2210'; ctx.beginPath(); ctx.arc(0, 0, R * .62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9b26b'; ctx.beginPath(); ctx.arc(0, 0, R * .2, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-8, 0, 16, R * .45); }
    ctx.restore();
    // Ball: rides the rim, then drops into its pocket with a little bounce
    if (s && t > 0) {
      const u = clamp((t - s.t0) / SPIN_S, 0, 1), a = ballAt(s, t);
      const drop = clamp((u - .7) / .3, 0, 1), r = R + 6 - drop * 64 + Math.abs(Math.sin(drop * 9)) * (1 - drop) * 30;
      ctx.fillStyle = '#fffaf0'; ctx.shadowColor = '#fffaf0'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 13, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Right side: the betting board, then everyone's bank
    label(ctx, s ? `Spin ${g.k + 1} of ${SPINS}` : 'Spin City', 1240, 90, 44, '#ffd84d');
    const status = !s ? '' : s.scored ? `${s.n} ${colorOf(s.n).toUpperCase()}` : s.closed ? 'No more bets!' : 'Place your bets!';
    label(ctx, status, 1240, 150, 40, s && s.scored ? (colorOf(s.n) === 'black' ? '#fffaf0' : FILL[colorOf(s.n)]) : s && s.closed ? '#ff5a4f' : '#5ee6b8');
    if (s && !s.closed && t > 0) label(ctx, Math.max(0, Math.ceil(CUTOFF - (t - s.t0))), 1500, 90, 40, '#fffaf0');
    [['red', 'RED · 1 to 1'], ['black', 'BLACK · 1 to 1'], ['green', `GREEN · ${PAYS.green} to 1`]].forEach(([key, name], z) => {
      const x = 960, y = 190 + z * 140, w = 590, hgt = 126;
      const hit = s && s.scored && colorOf(s.n) === key;
      ctx.fillStyle = FILL[key]; ctx.beginPath(); ctx.roundRect(x, y, w, hgt, 14); ctx.fill();
      if (hit) { ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 8; ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 30; ctx.stroke(); ctx.shadowBlur = 0; }
      ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fffaf0'; ctx.fillText(name, x + 20, y + 40);
      // Each backer with their stack of chips
      const who = g.ps.filter(p => p.color === key);
      who.forEach((p, k) => {
        const px = x + 50 + k * Math.min(130, (w - 80) / Math.max(1, who.length));
        drawGuy(ctx, p.id, px, y + hgt - 8, 52);
        if (p.bet) {
          for (let c = 0; c < Math.min(8, Math.ceil(p.bet / 3)); c++) { ctx.fillStyle = c % 2 ? '#ffb627' : '#fffaf0'; ctx.beginPath(); ctx.ellipse(px + 48, y + hgt - 18 - c * 7, 18, 7, 0, 0, Math.PI * 2); ctx.fill(); }
          label(ctx, p.bet, px + 48, y + hgt - 32 - Math.min(8, Math.ceil(p.bet / 3)) * 7, 22, '#fffaf0');
        }
      });
    });
    g.ps.forEach(p => {
      const x = scoreX(p.i);
      drawGuy(ctx, p.id, x, 780, 60, p.broke ? .4 : 1);
      label(ctx, players[p.id].name, x, 808, 18);
      label(ctx, p.broke ? 'BROKE' : p.bank, x, 850, 34, p.broke ? '#ff5a4f' : '#ffb627');
    });
  };
  return g;
}

// ---- Champagne Pop: hold to stay in as the payout climbs. Let go to cash out. When the cork pops, anyone holding gets nothing. ----
function champagnePop() {
  const BOTTLES = 3, READY_S = 3, AFTER_S = 3, GROW = .11, MAX_X = 15;
  const g = { done: false, quiet: true, k: -1, stage: 'ready', at: 0 };
  g.ps = ids().map((id, i, all) => ({ id, i, x: seatX(i, all.length), down: false, in: false, out: null, soaked: false, total: 0 }));
  const payout = t => Math.exp(GROW * Math.max(0, t));
  const fmt = m => m.toFixed(2) + 'x';
  function ready(t) {
    if (++g.k >= BOTTLES) {
      const best = Math.max(...g.ps.map(p => p.total));
      const top = pick(g.ps.filter(p => p.total === best));
      return wrapUp(g, top.id, best ? `cashed out ${best.toFixed(2)}x over ${BOTTLES} bottles` : 'everyone got soaked, so it came down to luck');
    }
    g.stage = 'ready'; g.at = t;
    // Like a crash game: the cork can blow early, and the higher it climbs the less likely it lasts. Never before 1.15x.
    g.popAt = clamp(.95 / (1 - Math.random()), 1.15, MAX_X);
    g.cork = null;
    for (const p of g.ps) { p.down = false; p.in = false; p.out = null; p.soaked = false; send(p.id, 'hold', { label: 'HOLD TO GET IN', color: '#ffb627' }); }
    Sfx.play('card');
  }
  function cashOut(p, m) {
    p.out = m; p.total += m;
    Sfx.play('coin');
    floatText(p.x, 640, fmt(m), '#ffb627', 36);
    send(p.id, 'wait', { text: `Cashed out at ${fmt(m)}!`, buzz: 40 });
  }
  g.start = () => {
    arena(g, 'Champagne Pop', 'Hold your phone button to get in. Let go to cash out before the cork pops!');
    ready(0);
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || g.done) return;
    if (d.down) p.down = true;
    if (d.up) {
      p.down = false;
      if (g.stage === 'rise' && p.in && p.out == null) cashOut(p, g.m);
    }
  };
  g.step = (dt, t) => {
    if (g.k < 0) return;
    if (g.stage === 'ready' && t - g.at > READY_S) {
      g.stage = 'rise'; g.at = t; g.m = 1;
      for (const p of g.ps) {
        p.in = p.down;
        if (p.in) send(p.id, 'hold', { label: 'LET GO TO CASH OUT', color: '#5ee6b8' });
        else send(p.id, 'wait', { text: 'You were not holding, so you sit this bottle out.' });
      }
      Sfx.play('go');
      if (!g.ps.some(p => p.in)) g.popAt = 1.15;
    } else if (g.stage === 'rise') {
      g.m = payout(t - g.at);
      if (Math.random() < dt * g.m) Sfx.play('fizz');
      // Everyone who is in has cashed out: no reason to wait for the pop
      if (g.m >= g.popAt || g.ps.every(p => !p.in || p.out != null)) {
        g.m = Math.min(g.m, g.popAt);
        g.stage = 'after'; g.at = t;
        g.cork = { t, x: CORK[0], y: CORK[1] };
        Sfx.play('boom'); Sfx.play('splash'); shake(22);
        burst(CORK[0], CORK[1], ['#fffaf0', '#ffe9a8', '#ffd84d'], 60, 900);
        for (const p of g.ps) if (p.in && p.out == null) {
          p.soaked = true;
          burst(p.x, 690, ['#fffaf0', '#cfe8ff'], 16, 400);
          send(p.id, 'wait', { text: `POP! Soaked at ${fmt(g.m)}. Nothing for you.`, buzz: 300 });
        }
      }
    } else if (g.stage === 'after' && t - g.at > AFTER_S) ready(t);
  };
  // Bottle base point and size. The cork sits at the end of the neck, tipped by the bottle's tilt.
  const BX = W / 2 - 120, BY = 420, BS = .85, TILT = .45, CORK = [BX + Math.sin(TILT) * 342 * BS, BY - Math.cos(TILT) * 342 * BS];
  g.draw = (ctx, t) => {
    const rising = g.stage === 'rise', m = g.stage === 'ready' ? 1 : g.m;
    const heat = rising ? clamp((m - 1) / 4, 0, 1) : 0;
    // Spotlight
    const sp = ctx.createRadialGradient(BX, BY - 100, 40, BX, BY - 100, 520);
    sp.addColorStop(0, `rgba(255,216,77,${.12 + heat * .25})`); sp.addColorStop(1, 'rgba(255,216,77,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
    // The bottle shakes harder as the pressure climbs
    ctx.save();
    ctx.translate(BX + (rising ? rand(-1, 1) * heat * 10 : 0), BY + (rising ? rand(-1, 1) * heat * 6 : 0));
    ctx.rotate(TILT); ctx.scale(BS, BS);
    ctx.fillStyle = '#145c37';
    ctx.beginPath(); ctx.roundRect(-70, -60, 140, 260, 26); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-70, -30); ctx.quadraticCurveTo(-66, -150, -24, -200); ctx.lineTo(24, -200); ctx.quadraticCurveTo(66, -150, 70, -30); ctx.fill();
    ctx.fillRect(-24, -300, 48, 110);
    ctx.fillStyle = '#ffd84d'; ctx.fillRect(-26, -300, 52, 70);
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(-58, 20, 116, 100, 10); ctx.fill();
    label(ctx, 'BRUT', 0, 62, 26, '#145c37'); label(ctx, '★ CLINK ★', 0, 98, 16, '#a8326a');
    if (!g.cork) {
      // Cork inching out with the pressure
      const out = heat * 22;
      ctx.fillStyle = '#d9a66b'; ctx.beginPath(); ctx.roundRect(-20, -342 - out, 40, 46, 8); ctx.fill();
      ctx.strokeStyle = '#bdbdcb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-22, -300); ctx.lineTo(0, -330 - out); ctx.lineTo(22, -300); ctx.stroke();
    }
    ctx.restore();
    if (g.cork) {
      // The cork flies off and the foam sprays
      const ct = t - g.cork.t;
      ctx.fillStyle = '#d9a66b'; ctx.save(); ctx.translate(g.cork.x + ct * 700, g.cork.y - ct * 1400 + ct * ct * 900); ctx.rotate(ct * 14);
      ctx.beginPath(); ctx.roundRect(-20, -23, 40, 46, 8); ctx.fill(); ctx.restore();
      if (ct < 1.2) burst(g.cork.x, g.cork.y, ['#fffaf0', '#ffe9a8'], 3, 700);
    }
    // The payout, big
    const col = g.stage === 'after' ? '#ff5a4f' : heat > .6 ? '#ff4f8b' : '#ffd84d';
    if (g.stage === 'ready') {
      label(ctx, `Bottle ${g.k + 1} of ${BOTTLES}`, W / 2 + 380, 210, 44, '#fffaf0');
      label(ctx, `HOLD TO GET IN · ${Math.max(0, Math.ceil(READY_S - (t - g.at)))}`, W / 2 + 380, 280, 40, '#5ee6b8');
    } else {
      label(ctx, g.stage === 'after' ? `POP at ${fmt(m)}!` : fmt(m), W / 2 + 380, 260, g.stage === 'after' ? 90 : 130 + heat * 40, col);
      label(ctx, `Bottle ${g.k + 1} of ${BOTTLES}`, W / 2 + 380, 120, 32, 'rgba(255,243,214,.7)');
    }
    // Players along the bottom, each with their glass
    for (const p of g.ps) {
      const hold = g.stage === 'ready' ? p.down : p.in && p.out == null && !p.soaked;
      const y = 800 - (hold && rising ? Math.abs(Math.sin(t * 9 + p.i)) * 6 : 0);
      drawGuy(ctx, p.id, p.x, y, 90, p.soaked ? .6 : 1);
      if (p.soaked) for (let k = 0; k < 4; k++) { ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(p.x - 30 + k * 20, y - 30 + ((t * 120 + k * 25) % 60), 5, 0, Math.PI * 2); ctx.fill(); }
      const tag = p.soaked ? 'SOAKED' : p.out != null ? fmt(p.out) : hold ? 'HOLDING' : g.stage === 'ready' ? 'not in' : g.stage === 'rise' && !p.in ? 'sat out' : '';
      label(ctx, tag, p.x, 668, 26, p.soaked ? '#7fc4ff' : p.out != null ? '#ffb627' : hold ? '#5ee6b8' : 'rgba(255,243,214,.5)');
      label(ctx, players[p.id].name, p.x, 834, 20);
      label(ctx, p.total.toFixed(2), p.x, 872, 28, '#ffb627');
    }
  };
  return g;
}

// ---- Poker hands: the best five of any number of cards. score compares as an array, highest first. ----
function bestHand(cards) {
  const v = cards.map(c => c.v).sort((a, b) => b - a);
  const bySuit = {};
  cards.forEach(c => (bySuit[c.s] ||= []).push(c.v));
  const straightHigh = vals => {
    const u = [...new Set(vals)].sort((a, b) => b - a);
    if (u[0] === 14) u.push(1);
    for (let i = 0; i + 4 < u.length; i++) if (u[i] - u[i + 4] === 4) return u[i];
    return 0;
  };
  const many = n => PLURAL[n] || `${n}s`;
  for (const s in bySuit) if (bySuit[s].length >= 5) {
    const h = straightHigh(bySuit[s]);
    if (h) return { score: [8, h], name: h === 14 ? 'Royal Flush' : 'Straight Flush' };
  }
  const cnt = {};
  v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const kick = (ex, n) => v.filter(x => !ex.includes(x)).slice(0, n);
  const [a, b] = groups;
  if (a[0] === 4) return { score: [7, a[1], ...kick([a[1]], 1)], name: `Four ${many(a[1])}` };
  if (a[0] === 3 && b && b[0] >= 2) return { score: [6, a[1], b[1]], name: 'Full House' };
  for (const s in bySuit) if (bySuit[s].length >= 5) return { score: [5, ...bySuit[s].sort((x, y) => y - x).slice(0, 5)], name: 'Flush' };
  const sh = straightHigh(v);
  if (sh) return { score: [4, sh], name: 'Straight' };
  if (a[0] === 3) return { score: [3, a[1], ...kick([a[1]], 2)], name: `Three ${many(a[1])}` };
  if (a[0] === 2 && b && b[0] === 2) return { score: [2, a[1], b[1], ...kick([a[1], b[1]], 1)], name: 'Two Pair' };
  if (a[0] === 2) return { score: [1, a[1], ...kick([a[1]], 3)], name: `Pair of ${many(a[1])}` };
  return { score: [0, ...v.slice(0, 5)], name: `${RANK_NAME[v[0]] || v[0]} High` };
}
const cmpHand = (x, y) => { for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };

// ---- All In: one hand of Hold'em. Check or go all in, see the turn, then stay or fold. ----
function allIn() {
  const BET_S = 15, FOLD_S = 12, FOLD_SIPS = 1, LOSE_SIPS = 2, ALLIN_SIPS = 4;
  const g = { done: false, quiet: true, stage: 'deal', at: 0, board: [], shown: 0 };
  const deck = newDeck();
  g.ps = ids().map((id, i, all) => ({ id, i, x: seatX(i, all.length), cards: [deck.pop(), deck.pop()], move: null, folded: false }));
  g.board = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
  const live = () => g.ps.filter(p => !p.folded);
  const handOf = p => bestHand([...p.cards, ...g.board.slice(0, g.shown)]);
  const faces = cards => cards.map(c => ({ r: c.r, s: c.s }));

  function phone(p) {
    const base = { title: 'All In', cards: faces(p.cards), board: faces(g.board.slice(0, g.shown)) };
    const you = g.shown >= 3 ? `You have ${handOf(p).name}.` : '';
    if (p.folded) return sendTable(p.id, { ...base, note: `${you}\nFolded. Watch the screen.` });
    if (g.stage === 'bet' && !p.move) return sendTable(p.id, { ...base, note: `${you}\nCheck to stay in. ALL IN risks ${ALLIN_SIPS} sips, but the winner hands out more.`,
      rows: [[{ act: 'check', label: 'CHECK', color: '#5ee6b8', ink: '#1a1033' }, { act: 'allin', label: 'ALL IN', color: '#ff5a4f' }]] });
    if (g.stage === 'fold' && p.move === 'check' && !p.stayed) {
      const big = g.ps.filter(q => q.move === 'allin').map(q => players[q.id].name);
      return sendTable(p.id, { ...base, note: `${you}\n${big.length ? `${big.join(', ')} went ALL IN!` : 'Nobody went all in.'} Stay in, or fold for ${FOLD_SIPS} sip.`,
        rows: [[{ act: 'stay', label: 'STAY', color: '#5ee6b8', ink: '#1a1033' }, { act: 'fold', label: 'FOLD', color: '#2b1b5a' }]] });
    }
    sendTable(p.id, { ...base, note: `${you}\n${p.move === 'allin' ? 'You are ALL IN.' : 'You are in.'} Watch the screen.` });
  }
  function toStage(stage, t) {
    g.stage = stage; g.at = t;
    if (stage === 'bet') { g.shown = 3; g.ps.forEach(phone); Sfx.play('card'); }
    if (stage === 'fold') {
      g.ps.forEach(p => { p.move ||= 'check'; });
      g.shown = 4; Sfx.play('card');
      // Nobody to ask: everyone went all in
      if (!g.ps.some(p => p.move === 'check')) return toStage('river', t);
      g.ps.forEach(phone);
    }
    if (stage === 'river') {
      g.ps.forEach(p => { if (p.move === 'check' && !p.stayed && !p.folded) p.stayed = true; });
      g.shown = 5; Sfx.play('drum'); g.ps.forEach(phone);
    }
    if (stage === 'show') showdown();
  }
  function showdown() {
    const left = live();
    // Everyone folded: the best hand on the table still takes the round
    const pool = left.length ? left : g.ps;
    pool.forEach(p => p.hand = bestHand([...p.cards, ...g.board]));
    g.ps.forEach(p => p.hand ||= bestHand([...p.cards, ...g.board]));
    const best = pool.reduce((m, p) => cmpHand(p.hand.score, m) > 0 ? p.hand.score : m, pool[0].hand.score);
    const winners = pool.filter(p => cmpHand(p.hand.score, best) === 0);
    const w = pick(winners);
    g.winners = winners;
    Sfx.play('fanfare');
    // Losers who stayed in pay their stake. Ties with the winner pay nothing.
    for (const p of left) if (!winners.includes(p)) {
      const n = p.move === 'allin' ? ALLIN_SIPS : LOSE_SIPS;
      addSip(p.id, n);
      floatText(p.x, 560, `+${n} sips`, '#ff5a4f', 32);
    }
    g.ps.forEach(p => send(p.id, 'wait', { text: winners.includes(p) ? `You win with ${p.hand.name}!` : p.folded ? 'You folded.' : `${players[w.id].name} wins with ${w.hand.name}.` }));
    const why = !left.length ? `everyone folded, but ${w.hand.name} was the best hand` : left.length === 1 ? `everyone else folded (${w.hand.name})` : `won the showdown with ${w.hand.name}`;
    setTimeout(() => wrapUp(g, w.id, why, w.move === 'allin' ? 5 : SIPS), 2600);
  }
  g.start = () => {
    arena(g, 'All In', 'Your two cards are on your phone. Check or go ALL IN, then stay or fold.');
    g.ps.forEach((p, i) => { p.cards.forEach((c, k) => c.at = .1 + (k * g.ps.length + i) * .1); });
    g.board.forEach((c, k) => c.at = .4 + g.ps.length * .2 + k * .12);
    g.ps.forEach(p => sendTable(p.id, { title: 'All In', cards: faces(p.cards), note: 'Your hand. Keep it secret!' }));
    Sfx.play('card');
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || !d.act || g.done) return;
    if (g.stage === 'bet' && !p.move && (d.act === 'check' || d.act === 'allin')) {
      p.move = d.act;
      Sfx.play(d.act === 'allin' ? 'boom' : 'lock');
      if (d.act === 'allin') { shake(10); burst(p.x, 650, ['#ff5a4f', '#ffd84d'], 20); }
      phone(p);
      if (g.ps.every(q => q.move)) toStage('fold', g.t);
    } else if (g.stage === 'fold' && p.move === 'check' && !p.stayed && !p.folded && (d.act === 'stay' || d.act === 'fold')) {
      if (d.act === 'fold') { p.folded = true; addSip(p.id, FOLD_SIPS); Sfx.play('out'); floatText(p.x, 560, `+${FOLD_SIPS} sip`, '#ff5a4f', 30); }
      else { p.stayed = true; Sfx.play('lock'); }
      phone(p);
      if (g.ps.every(q => q.move === 'allin' || q.stayed || q.folded)) toStage('river', g.t);
    }
  };
  g.step = (dt, t) => {
    const el = t - g.at;
    if (g.stage === 'deal' && el > 1.6 + g.ps.length * .2) toStage('bet', t);
    else if (g.stage === 'bet' && el > BET_S) toStage('fold', t);
    else if (g.stage === 'fold' && el > FOLD_S) {
      // Didn't answer: stays in
      toStage('river', t);
    } else if (g.stage === 'river' && el > 2.2) toStage('show', t);
  };
  g.draw = (ctx, t) => {
    felt(ctx);
    // Community cards
    g.board.forEach((c, k) => drawCard(ctx, c, W / 2 + (k - 2) * 130, 300, 104, k < g.shown, t, [W / 2, -80]));
    const clock = g.stage === 'bet' ? BET_S : g.stage === 'fold' ? FOLD_S : 0;
    const msg = { deal: 'Dealing...', bet: 'CHECK or ALL IN?', fold: 'Stay in, or fold?', river: 'The river...', show: 'Showdown!' }[g.stage];
    label(ctx, msg, W / 2, 110, 54, '#ffd84d');
    if (clock && t > 0) label(ctx, Math.max(0, Math.ceil(clock - (t - g.at))), W / 2, 170, 34, '#fffaf0');
    for (const p of g.ps) {
      const up = g.stage === 'show' && (!p.folded || !live().length), win = g.winners && g.winners.includes(p);
      if (win) { ctx.fillStyle = 'rgba(255,216,77,.25)'; ctx.beginPath(); ctx.arc(p.x, 660, 120, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = p.folded ? .35 : 1;
      p.cards.forEach((c, k) => drawCard(ctx, c, p.x + (k - .5) * 50, 560, 64, up, t, [W / 2, -80]));
      ctx.globalAlpha = 1;
      drawGuy(ctx, p.id, p.x, 790, 86, p.folded ? .45 : 1);
      label(ctx, players[p.id].name, p.x, 824, 20);
      const tag = p.folded ? 'FOLD' : p.move === 'allin' ? 'ALL IN' : p.stayed ? 'IN' : p.move === 'check' ? (g.stage === 'fold' ? '...' : 'CHECK') : g.stage === 'bet' ? '...' : '';
      const showTag = g.stage === 'bet' ? (p.move ? 'READY' : '...') : tag;
      if (showTag === 'ALL IN') { ctx.fillStyle = '#ff5a4f'; ctx.beginPath(); ctx.roundRect(p.x - 64, 846, 128, 38, 19); ctx.fill(); }
      label(ctx, showTag, p.x, 874, 24, showTag === 'ALL IN' ? '#fff' : p.folded ? 'rgba(255,243,214,.5)' : '#5ee6b8');
      if (up && p.hand) label(ctx, p.hand.name, p.x, 480, 22, win ? '#ffd84d' : '#fffaf0');
    }
  };
  return g;
}

// ---- The House: blackjack, one against everyone. The House plays last and sees every total. ----
function theHouse(house) {
  const HANDS = 3, PLAY_S = 20, HOUSE_S = 25, SHOW_S = 4.5, MAX_HOUSE_SIPS = 4, BJ_GIVE = 2;
  const g = { done: false, quiet: true, k: -1, stage: 'deal', at: 0 };
  const shoe = newDeck(2);
  const draw = () => { if (shoe.length < 15) shoe.push(...newDeck(2)); return shoe.pop(); };
  const val = cards => {
    let n = 0, aces = 0;
    for (const c of cards) { n += c.v === 14 ? 11 : Math.min(10, c.v); if (c.v === 14) aces++; }
    while (n > 21 && aces) { n -= 10; aces--; }
    return n;
  };
  const natural = cards => cards.length === 2 && val(cards) === 21;
  g.ps = ids().filter(id => id !== house).map((id, i, all) => ({ id, i, x: seatX(i, all.length), net: 0, rec: [], cards: [], state: 'play', dbl: false }));
  const dealer = { cards: [] };
  const hName = () => players[house].name;
  const faces = cards => cards.map(c => ({ r: c.r, s: c.s }));
  const up = () => dealer.cards[0];

  function phone(p) {
    const v = val(p.cards), title = `Hand ${g.k + 1} of ${HANDS} · vs ${hName()}`;
    if (p.state === 'play') return sendTable(p.id, { title, cards: faces(p.cards), note: `You have ${v}. The House shows ${cardText(up())}.`,
      rows: [[{ act: 'hit', label: 'HIT', color: '#5ee6b8', ink: '#1a1033' }, { act: 'stand', label: 'STAND', color: '#ff4f8b' }],
        [{ act: 'double', label: 'DOUBLE (one card, counts twice)', color: '#ffb627', ink: '#1a1033', off: p.cards.length !== 2 }]] });
    const note = p.state === 'bust' ? `Bust with ${v}!` : p.state === 'bj' ? 'BLACKJACK!' : `Standing on ${v}${p.dbl ? ' (doubled)' : ''}.`;
    sendTable(p.id, { title, cards: faces(p.cards), note: `${note}\nNow the House plays.` });
  }
  // What standing right now would do, so the House can pick its moment
  function houseNote() {
    const hv = val(dealer.cards);
    const lines = g.ps.map(p => `${players[p.id].name}: ${p.state === 'bust' ? 'BUST' : val(p.cards)}${p.dbl ? ' ×2' : ''}`);
    if (hv > 21) return `You bust with ${hv}!`;
    const r = g.ps.map(p => outcome(p, false));
    return `You have ${hv}. Stand now and you beat ${r.filter(x => x < 0).length}, lose to ${r.filter(x => x > 0).length}.\n\n${lines.join('\n')}`;
  }
  function housePhone() {
    const hv = val(dealer.cards), title = `Hand ${g.k + 1} of ${HANDS} · You are the House`;
    if (g.stage === 'house' && hv < 21) return sendTable(house, { title, cards: faces(dealer.cards), note: houseNote(),
      rows: [[{ act: 'hit', label: 'HIT', color: '#5ee6b8', ink: '#1a1033' }, { act: 'stand', label: 'STAND', color: '#ff4f8b' }]] });
    if (g.stage === 'house' || g.stage === 'show') return sendTable(house, { title, cards: faces(dealer.cards), note: houseNote() });
    sendTable(house, { title, cards: faces(dealer.cards), note: 'Everyone is playing their hand. You go last, and you will see every total.' });
  }
  // +1: the player beats the House, -1: the House wins, 0: push. Doubles count twice.
  function outcome(p, final = true) {
    const pv = val(p.cards), hv = val(dealer.cards), m = p.dbl ? 2 : 1;
    if (p.state === 'bust') return -m;
    if (natural(p.cards) && !natural(dealer.cards)) return 1;
    if (natural(dealer.cards) && !natural(p.cards) && final) return -m;
    if (hv > 21) return m;
    return pv > hv ? m : pv < hv ? -m : 0;
  }
  function deal(t) {
    if (++g.k >= HANDS) return finale();
    g.stage = 'deal'; g.at = t;
    dealer.cards = [];
    g.ps.forEach(p => { p.cards = []; p.state = 'play'; p.dbl = false; });
    for (let r = 0; r < 2; r++) {
      g.ps.forEach((p, i) => { const c = draw(); c.at = t + (r * (g.ps.length + 1) + i) * .14; p.cards.push(c); });
      const c = draw(); c.at = t + (r * (g.ps.length + 1) + g.ps.length) * .14; dealer.cards.push(c);
    }
    Sfx.play('card');
  }
  function play(t) {
    g.stage = 'play'; g.at = t;
    // The House peeks: a dealer blackjack ends the hand at once
    if (natural(dealer.cards)) { g.ps.forEach(p => { if (p.state === 'play') p.state = 'stand'; }); return reveal(t, 'House blackjack!'); }
    g.ps.forEach(p => { if (natural(p.cards)) { p.state = 'bj'; Sfx.play('coin'); } phone(p); });
    housePhone();
    if (g.ps.every(p => p.state !== 'play')) toHouse(t);
  }
  function toHouse(t) {
    g.stage = 'house'; g.at = t;
    g.ps.forEach(p => { if (p.state === 'play') { p.state = 'stand'; } phone(p); });
    Sfx.play('drum');
    // Everybody bust: the House doesn't need to play
    if (g.ps.every(p => p.state === 'bust') || val(dealer.cards) >= 21) return reveal(t);
    housePhone();
  }
  function houseHit(t) {
    const c = draw(); c.at = t; dealer.cards.push(c);
    Sfx.play('card');
    if (val(dealer.cards) >= 21) reveal(t + .4);
    else housePhone();
  }
  function reveal(t, why) {
    g.stage = 'show'; g.at = t;
    g.banner = why || (val(dealer.cards) > 21 ? 'The House busts!' : `The House stands on ${val(dealer.cards)}`);
    g.bjs = [];
    g.ps.forEach(p => {
      const o = outcome(p);
      p.net += o; p.rec.push(o > 0 ? 'W' : o < 0 ? 'L' : 'P'); p.last = o;
      if (natural(p.cards) && o > 0) g.bjs.push(p);
      send(p.id, 'wait', { text: o > 0 ? `You beat the House${natural(p.cards) ? ' with a blackjack' : ''}!` : o < 0 ? 'The House wins this one.' : 'Push. Nobody wins.' });
    });
    Sfx.play(val(dealer.cards) > 21 ? 'cheer' : 'lock');
    housePhone();
    // Blackjack: hand out 2 sips to anyone
    g.bjs.forEach(p => {
      const give = target => { if (p.gave === g.k) return; p.gave = g.k; const n = addSip(target, BJ_GIVE); floatText(p.x, 500, `→ ${players[target].name} +${n}`, '#ffb627', 28); };
      p.giveTo = give;
      send(p.id, 'pick', { title: `Blackjack! Give ${BJ_GIVE} sips`, options: others(p.id), single: true, buzz: [60, 40, 60] });
      setTimeout(() => { if (game === g && p.gave !== g.k) give(pick(others(p.id)).id); }, (SHOW_S - .5) * 1000);
    });
  }
  // Each player's three hands are a series against the House. Whoever wins the series makes the other sip.
  function finale() {
    g.stage = 'end';
    let houseSips = 0, beat = 0, lost = 0;
    g.ps.forEach(p => {
      if (p.net > 0) { beat++; if (houseSips < MAX_HOUSE_SIPS * mult) { houseSips += mult; } }
      else if (p.net < 0) { lost++; addSip(p.id, mult); }
    });
    if (houseSips) addSip(house, houseSips);
    const best = Math.max(...g.ps.map(p => p.net));
    if (lost >= beat || best <= 0) settle(g, house, `The House beat ${lost} of ${g.ps.length}${beat ? ` and lost to ${beat}` : ''}`);
    else {
      const top = pick(g.ps.filter(p => p.net === best));
      settle(g, top.id, `Beat the House by ${best}. The House pays ${houseSips} sip${houseSips === 1 ? '' : 's'}`);
    }
  }
  g.start = () => {
    arena(g, 'The House', `Blackjack, one against everyone. ${esc(hName())} is the House.`);
    deal(0);
  };
  g.input = (id, d) => {
    if (g.done) return;
    if (d.pick && g.stage === 'show') {
      const p = g.ps.find(q => q.id === id);
      if (p && p.giveTo && d.pick !== id && players[d.pick]) p.giveTo(d.pick);
      return;
    }
    if (!d.act) return;
    if (id === house) {
      if (g.stage !== 'house' || val(dealer.cards) >= 21) return;
      if (d.act === 'hit') houseHit(g.t);
      if (d.act === 'stand') reveal(g.t);
      return;
    }
    const p = g.ps.find(q => q.id === id);
    if (!p || g.stage !== 'play' || p.state !== 'play') return;
    if (d.act === 'hit' || (d.act === 'double' && p.cards.length === 2)) {
      const c = draw(); c.at = g.t; p.cards.push(c);
      Sfx.play('card');
      if (d.act === 'double') { p.dbl = true; p.state = val(p.cards) > 21 ? 'bust' : 'stand'; }
      else if (val(p.cards) > 21) p.state = 'bust';
      else if (val(p.cards) === 21) p.state = 'stand';
      if (p.state === 'bust') { Sfx.play('bad'); floatText(p.x, 500, 'BUST', '#ff5a4f', 36); }
    } else if (d.act === 'stand') { p.state = 'stand'; Sfx.play('lock'); }
    phone(p);
    if (g.ps.every(q => q.state !== 'play')) toHouse(g.t);
  };
  g.step = (dt, t) => {
    const el = t - g.at;
    if (g.stage === 'deal' && el > (g.ps.length + 1) * .28 + .5) play(t);
    else if (g.stage === 'play' && el > PLAY_S) toHouse(t);
    else if (g.stage === 'house' && el > HOUSE_S) {
      // The House took too long: it plays by the book, hitting below 17
      while (val(dealer.cards) < 17) { const c = draw(); c.at = t; dealer.cards.push(c); }
      reveal(t);
    } else if (g.stage === 'show' && el > SHOW_S) deal(t);
  };
  g.draw = (ctx, t) => {
    felt(ctx);
    const shown = g.stage === 'house' || g.stage === 'show' || g.stage === 'end';
    // The House up top: first card face up, the hole card only once the House plays
    drawGuy(ctx, house, 330, 250, 130);
    label(ctx, `${players[house].name} · THE HOUSE`, 330, 290, 26, '#ffd84d');
    dealer.cards.forEach((c, k) => drawCard(ctx, c, W / 2 - 120 + k * 90, 170, 100, k === 0 || shown, t));
    if (shown && dealer.cards.length) label(ctx, val(dealer.cards), W / 2 - 120 + dealer.cards.length * 90 + 30, 186, 50, val(dealer.cards) > 21 ? '#ff5a4f' : '#fffaf0');
    label(ctx, `Hand ${g.k + 1} of ${HANDS}`, W - 200, 70, 32, 'rgba(255,243,214,.7)');
    const msg = g.stage === 'play' ? 'Hit, stand or double on your phone' : g.stage === 'house' ? `${players[house].name} sees every total...` : g.stage === 'show' ? g.banner : '';
    label(ctx, msg, W / 2, 330, 40, g.stage === 'show' ? '#ffd84d' : '#fffaf0');
    if ((g.stage === 'play' || g.stage === 'house') && t > 0) label(ctx, Math.max(0, Math.ceil((g.stage === 'play' ? PLAY_S : HOUSE_S) - (t - g.at))), W - 200, 120, 34, '#fffaf0');
    for (const p of g.ps) {
      // Players' cards are face up on the TV the whole time, so the room can follow every hand
      const n = p.cards.length;
      p.cards.forEach((c, k) => drawCard(ctx, c, p.x + (k - (n - 1) / 2) * 34, 560, 64, true, t));
      if (n) label(ctx, p.state === 'bust' ? 'BUST' : val(p.cards), p.x, 470, 30, p.state === 'bust' ? '#ff5a4f' : '#fffaf0');
      if (g.stage === 'show' && p.last != null) {
        const o = p.last;
        label(ctx, o > 0 ? (natural(p.cards) ? 'BLACKJACK!' : 'WIN') : o < 0 ? 'LOSE' : 'PUSH', p.x, 440, 26, o > 0 ? '#ffd84d' : o < 0 ? '#ff5a4f' : '#fffaf0');
      }
      drawGuy(ctx, p.id, p.x, 760, 84);
      label(ctx, players[p.id].name, p.x, 794, 20);
      const st = { play: 'thinking...', stand: p.dbl ? 'DOUBLED' : 'STAND', bust: 'BUST', bj: 'BLACKJACK' }[p.state];
      if (g.stage === 'play' || g.stage === 'house') label(ctx, st, p.x, 640, 20, p.state === 'play' ? 'rgba(255,243,214,.6)' : '#5ee6b8');
      // The series so far: one pip per hand
      for (let k = 0; k < HANDS; k++) {
        const r = p.rec[k];
        ctx.fillStyle = r === 'W' ? '#ffd84d' : r === 'L' ? '#ff5a4f' : r === 'P' ? '#fffaf0' : 'rgba(255,243,214,.15)';
        ctx.beginPath(); ctx.arc(p.x + (k - 1) * 26, 836, 9, 0, Math.PI * 2); ctx.fill();
      }
    }
  };
  return g;
}

// ---- Cloud Nine: baccarat with the rules hidden. Bet on the Patron, the Bartender or a Tie: whose hand lands closer to 9? ----
// The TV does all the counting and explains every extra card. The biggest bettor on each side squeezes that side's last card.
function cloudNine() {
  const HANDS = 4, BANK = 20, BET_S = 14, DEAL_S = 1.8, SQUEEZE_S = 7, STEP_S = 1.4, SHOW_S = 3.8;
  const SIDES = {
    patron: { label: 'PATRON', pays: 1, col: '#4fb3ff' },
    bartender: { label: 'BARTENDER', pays: 1, col: '#ff5a4f' },
    tie: { label: 'TIE', pays: 8, col: '#1e9e5a' },
  };
  const g = { done: false, quiet: true, k: -1, stage: 'bet', at: 0, hand: null };
  const shoe = newDeck(6), deal = () => shoe.pop();
  // Aces count 1, tens and face cards 0, and only the last digit of the total matters
  const pts = c => c.v === 14 ? 1 : c.v >= 10 ? 0 : c.v;
  const total = cs => cs.reduce((a, c) => a + pts(c), 0) % 10;
  const chips = n => `${n} chip${n === 1 ? '' : 's'}`;
  g.ps = ids().map((id, i) => ({ id, i, bank: BANK, side: null, bet: 0, locked: false, broke: false, won: null }));
  const live = () => g.ps.filter(p => !p.broke);
  // The two characters at the table
  const FACES = { patron: Avatar.random(), bartender: { ...Avatar.random(), h: 0 } };

  function phone(p) {
    if (p.broke) return send(p.id, 'wait', { text: 'Out of chips. Watch the table.' });
    const title = `Hand ${g.k + 1} of ${HANDS} · Bank ${p.bank}`;
    if (p.locked) return send(p.id, 'wait', { text: `Locked in: ${chips(p.bet)} on ${SIDES[p.side].label}. Watch the TV.` });
    const note = !p.side ? 'Whose hand lands closer to 9? Pick a side.\nPatron and Bartender pay 1 to 1. Tie pays 8 to 1.'
      : p.bet ? `${chips(p.bet)} on ${SIDES[p.side].label}.` : `On ${SIDES[p.side].label}. Now add chips.`;
    sendTable(p.id, { title, note, rows: [
      Object.entries(SIDES).map(([k, s]) => ({ act: k, label: s.label, color: s.col, sel: p.side === k, dim: p.side && p.side !== k })),
      [1, 5, 10].map(n => ({ act: '+' + n, label: '+' + n, color: '#ffb627', ink: '#1a1033', off: !p.side || p.bet + n > p.bank })),
      [{ act: 'allin', label: `ALL ${p.bank}`, color: '#ff4f8b', off: !p.side || p.bet === p.bank }, { act: 'clear', label: 'CLEAR', color: '#2b1b5a', off: !p.bet }, { act: 'lock', label: 'LOCK IN', color: '#5ee6b8', ink: '#1a1033', off: !p.bet }],
    ] });
  }
  function newHand(t) {
    if (++g.k >= HANDS || !live().length) return end();
    g.stage = 'bet'; g.at = t;
    g.hand = { patron: [], bartender: [], caption: 'Place your bets!', steps: [], sq: {}, result: null };
    g.ps.forEach(p => Object.assign(p, { side: null, bet: 0, locked: false, won: null }));
    g.ps.forEach(phone);
    Sfx.play('card');
  }
  function startDeal(t) {
    g.stage = 'deal'; g.at = t;
    const h = g.hand;
    // Patron, Bartender, Patron, Bartender. Each side's second card waits face down for the squeeze.
    ['patron', 'bartender', 'patron', 'bartender'].forEach((side, k) => { const c = deal(); c.at = t + k * .35; h[side].push(c); });
    h.caption = 'Dealing...';
    live().forEach(p => send(p.id, 'wait', { text: p.bet ? `${chips(p.bet)} on the ${SIDES[p.side].label}. Watch the TV!` : 'You sat this hand out. Watch the TV.' }));
    Sfx.play('whoosh');
  }
  function startSqueeze(t) {
    g.stage = 'squeeze'; g.at = t;
    const h = g.hand;
    for (const side of ['patron', 'bartender']) {
      // The biggest bet on this side gets to squeeze. Nobody on it: the dealer just turns it over.
      const fans = g.ps.filter(p => p.side === side && p.bet > 0).sort((a, b) => b.bet - a.bet);
      const who = fans[0] ? fans[0].id : null;
      h.sq[side] = { id: who, peel: 0, open: !who };
      if (who) {
        const c = h[side][1];
        send(who, 'squeeze', { card: { r: c.r, s: c.s }, note: `You have the biggest bet on the ${SIDES[side].label}. Squeeze their second card!` });
      }
    }
    const names = ['patron', 'bartender'].filter(s => h.sq[s].id).map(s => `${players[h.sq[s].id].name} squeezes the ${SIDES[s].label.toLowerCase()}'s card`);
    h.caption = names.length ? names.join(' · ') : 'Turning the cards over';
    if (!names.length) planDraws(t);
  }
  // Baccarat's drawing rules, worked out for everyone and said out loud on the TV
  function planDraws(t) {
    g.stage = 'draw'; g.at = t;
    const h = g.hand, pt = total(h.patron), bt = total(h.bartender), steps = [];
    if (pt >= 8 || bt >= 8) steps.push({ cap: `A natural ${Math.max(pt, bt)}! Nobody draws.` });
    else {
      let third = null;
      if (pt <= 5) { third = deal(); steps.push({ cap: `Patron has ${pt}. 5 or less draws a card.`, side: 'patron', card: third }); }
      else steps.push({ cap: `Patron stands on ${pt}.` });
      const x = third ? pts(third) : null;
      // Bartender: without a Patron third card, draw on 0-5. With one, it depends on what the Patron drew.
      const draws = x == null ? bt <= 5 : bt <= 2 || (bt === 3 && x !== 8) || (bt === 4 && x >= 2 && x <= 7) || (bt === 5 && x >= 4 && x <= 7) || (bt === 6 && x >= 6 && x <= 7);
      const why = x == null ? '' : ` and the Patron drew a ${x}`;
      if (draws) steps.push({ cap: `Bartender has ${bt}${why}, so the Bartender draws.`, side: 'bartender', card: deal() });
      else steps.push({ cap: `Bartender has ${bt}${why}, so the Bartender stands.` });
    }
    h.steps = steps; h.stepAt = t; h.step = -1;
  }
  function result(t) {
    g.stage = 'show'; g.at = t;
    const h = g.hand, pt = total(h.patron), bt = total(h.bartender);
    const win = pt > bt ? 'patron' : bt > pt ? 'bartender' : 'tie';
    h.result = win;
    h.caption = win === 'tie' ? `Tie at ${pt}! Tie pays 8 to 1.` : `${SIDES[win].label} wins, ${Math.max(pt, bt)} to ${Math.min(pt, bt)}`;
    Sfx.play(win === 'tie' ? 'boom' : 'coin');
    if (win === 'tie') { shake(10); burst(W / 2, 420, ['#1e9e5a', '#ffb627', '#fffaf0'], 40, 500); }
    g.ps.forEach(p => {
      if (p.broke || !p.bet) return;
      // A tie hands Patron and Bartender bets back
      p.won = p.side === win ? p.bet * SIDES[win].pays : win === 'tie' ? 0 : -p.bet;
      p.bank += p.won;
      floatText(seatX(p.i, g.ps.length), 700, p.won > 0 ? `+${p.won}` : p.won < 0 ? `${p.won}` : 'push', p.won > 0 ? '#ffb627' : p.won < 0 ? '#ff5a4f' : '#fffaf0', 36);
      let text = p.won > 0 ? `You win ${chips(p.won)}!` : p.won < 0 ? `You lose ${chips(-p.won)}.` : 'Tie, so your bet comes back.';
      if (p.bank <= 0) { p.broke = true; addSip(p.id); text += ' You are broke! Take a sip.'; }
      send(p.id, 'wait', { text: `${h.caption}. ${text} Bank: ${p.bank}` });
    });
  }
  function end() {
    const best = Math.max(...g.ps.map(p => p.bank));
    const top = pick(g.ps.filter(p => p.bank === best));
    wrapUp(g, top.id, `walked away with ${chips(best)}`);
  }

  g.start = () => {
    sendAll('wait', { text: 'Get ready to bet' });
    arena(g, 'Cloud Nine', 'Bet on the Patron, the Bartender or a Tie. Whose hand lands closer to 9? The TV does the counting.');
  };
  g.input = (id, d) => {
    const p = g.ps.find(q => q.id === id);
    if (!p || g.done) return;
    const h = g.hand;
    if (g.stage === 'squeeze') {
      for (const side of ['patron', 'bartender']) {
        const sq = h.sq[side];
        if (sq.id !== id || sq.open) continue;
        if (typeof d.peel === 'number') sq.peel = clamp(d.peel, 0, 1);
        if (d.act === 'flip') { sq.open = true; sq.peel = 1; Sfx.play('card'); send(id, 'wait', { text: `${cardText(h[side][1])}! Watch the TV.` }); }
      }
      return;
    }
    if (g.stage !== 'bet' || p.broke || p.locked || !d.act) return;
    if (SIDES[d.act]) p.side = d.act;
    else if (!p.side) return;
    else if (d.act === 'clear') p.bet = 0;
    else if (d.act === 'allin') p.bet = p.bank;
    else if (/^\+\d+$/.test(d.act)) p.bet = Math.min(p.bank, p.bet + Number(d.act.slice(1)));
    else if (d.act === 'lock' && p.bet) { p.locked = true; Sfx.play('lock'); }
    else return;
    if (d.act[0] === '+' || d.act === 'allin') Sfx.play('coin');
    phone(p);
    // Everyone still in has locked a bet: deal now
    if (live().every(q => q.locked)) startDeal(g.t);
  };
  g.step = (dt, t) => {
    if (!g.hand) return newHand(t);
    const h = g.hand, el = t - g.at;
    if (g.stage === 'bet' && el > BET_S) {
      // Time's up: unlocked bets still count
      live().forEach(p => { if (p.bet) p.locked = true; });
      startDeal(t);
    } else if (g.stage === 'deal' && el > DEAL_S) startSqueeze(t);
    else if (g.stage === 'squeeze') {
      // Too slow: the dealer flips it for you
      if (el > SQUEEZE_S) for (const s of ['patron', 'bartender']) if (!h.sq[s].open) { h.sq[s].open = true; Sfx.play('card'); }
      if (h.sq.patron.open && h.sq.bartender.open) planDraws(t + .8);
    } else if (g.stage === 'draw' && t >= h.stepAt) {
      if (h.step + 1 >= h.steps.length) { if (t - h.stepAt > STEP_S) result(t); return; }
      if (h.step >= 0 && t - h.stepAt < STEP_S) return;
      const s = h.steps[++h.step];
      h.stepAt = t; h.caption = s.cap;
      if (s.card) { s.card.at = t; h[s.side].push(s.card); Sfx.play('card'); }
    } else if (g.stage === 'show' && el > SHOW_S) newHand(t);
  };
  g.draw = (ctx, t) => {
    felt(ctx);
    const h = g.hand;
    label(ctx, `Hand ${Math.max(1, g.k + 1)} of ${HANDS}`, W - 160, 60, 30, 'rgba(255,243,214,.7)');
    // The bet clock lives in the caption
    if (h && g.stage === 'bet') h.caption = `Place your bets! ${Math.max(0, Math.ceil(BET_S - (t - g.at)))}`;
    for (const side of ['patron', 'bartender']) {
      const S = SIDES[side], cx = side === 'patron' ? 400 : 1200, win = h && h.result === side;
      // Each side's box: its character, its cards and its total
      ctx.fillStyle = win ? 'rgba(255,182,39,.25)' : 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.roundRect(cx - 280, 110, 560, 420, 30); ctx.fill();
      ctx.strokeStyle = win ? '#ffb627' : S.col; ctx.lineWidth = 5; ctx.stroke();
      drawAv(ctx, FACES[side], cx - 220, 230, 90);
      label(ctx, `THE ${S.label}`, cx + 40, 175, 38, S.col);
      if (!h) continue;
      const cs = h[side];
      cs.forEach((c, k) => {
        const x = cx - (cs.length - 1) * 60 + k * 120, y = 350;
        const sq = k === 1 && h.sq[side];
        if (sq && !sq.open) {
          // Face down while being squeezed, the face showing from the bottom up as it peels
          drawCard(ctx, c, x, y, 110, false, t);
          if (sq.peel > 0) {
            ctx.save(); ctx.beginPath(); ctx.rect(x - 55, y + 77 - 154 * sq.peel, 110, 154 * sq.peel); ctx.clip();
            drawCard(ctx, c, x, y, 110, true, t); ctx.restore();
          }
          if (sq.id) label(ctx, `${players[sq.id].name} is squeezing...`, cx, 500, 28, '#ffd84d');
        } else drawCard(ctx, c, x, y, 110, true, t);
      });
      const shown = cs.filter((c, k) => !(k === 1 && h.sq[side] && !h.sq[side].open) && c.at != null && t >= c.at + .3);
      // Totals appear once both cards are face up
      if (shown.length && (g.stage === 'draw' || g.stage === 'show')) {
        const v = total(shown), nat = cs.length === 2 && shown.length === 2 && v >= 8;
        label(ctx, v, cx, 500, 64, win ? '#ffb627' : '#fffaf0');
        if (nat) label(ctx, 'NATURAL', cx + 110, 494, 26, '#ffb627');
      }
    }
    // The big caption between the hands explains what just happened
    if (h) {
      ctx.fillStyle = 'rgba(11,61,38,.85)'; ctx.beginPath(); ctx.roundRect(W / 2 - 560, 548, 1120, 64, 20); ctx.fill();
      label(ctx, h.caption, W / 2, 592, 32, h.result === 'tie' ? '#5ee6b8' : '#fffaf0');
    }
    // The betting column between the hands: chips riding on each side, and what it pays. Then everyone's bank along the bottom.
    ['patron', 'tie', 'bartender'].forEach((side, k) => {
      const y = 140 + k * 128, on = g.ps.filter(p => p.side === side && p.bet), win = h && h.result === side;
      ctx.fillStyle = SIDES[side].col; ctx.globalAlpha = win ? 1 : .85;
      ctx.beginPath(); ctx.roundRect(W / 2 - 95, y, 190, 114, 18); ctx.fill(); ctx.globalAlpha = 1;
      if (win) { ctx.strokeStyle = '#ffb627'; ctx.lineWidth = 6; ctx.stroke(); }
      label(ctx, `${SIDES[side].label} ${side === 'tie' ? '8:1' : '1:1'}`, W / 2, y + 28, 18, '#fffaf0');
      label(ctx, on.reduce((a, p) => a + p.bet, 0), W / 2, y + 64, 32, '#1a1033');
      on.slice(0, 6).forEach((p, j) => drawGuy(ctx, p.id, W / 2 - 75 + j * 30, y + 108, 22));
    });
    g.ps.forEach(p => {
      const x = seatX(p.i, g.ps.length);
      drawGuy(ctx, p.id, x, 780, 76, p.broke ? .4 : 1);
      label(ctx, `${players[p.id].name} · ${p.bank}`, x, 812, 20);
      if (p.bet) label(ctx, `${p.bet} on ${SIDES[p.side].label}${p.locked ? ' ✓' : ''}`, x, 840, 18, p.side === 'tie' ? '#5ee6b8' : SIDES[p.side].col);
    });
  };
  return g;
}
