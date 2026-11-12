// The recap card: one tall image of the night, made to be photographed or saved and sent to the group chat.
// Uses globals from host.html (players, scores, given, wins, firstOut, rough, ranked, sips) and drawAv from arcade.js.
const RW = 1080, RH = 1350;

function recapAwards(order) {
  const top = obj => Object.keys(players).filter(i => obj[i]).sort((a, b) => obj[b] - obj[a])[0];
  const list = [{ title: 'Champion', id: order[0], stat: `${sips(scores[order[0]])} all night` }];
  const add = (title, id, stat) => { if (id) list.push({ title, id, stat: stat(id) }); };
  add('Thirstiest', top(scores), i => `took ${sips(scores[i])}`);
  add('Most generous', top(given), i => `handed out ${sips(given[i])}`);
  add('Winningest', top(wins), i => `won ${wins[i]} game${wins[i] === 1 ? '' : 's'}`);
  add('First to fall', top(firstOut), i => `first one out ${firstOut[i]} time${firstOut[i] === 1 ? '' : 's'}`);
  if (rough && players[rough.id]) list.push({ title: 'Roughest round', id: rough.id, stat: `${sips(rough.n)} in ${rough.game}` });
  return list.slice(0, 6);
}

function drawRecap() {
  const cv = document.getElementById('rc');
  if (!cv) return;
  const c = cv.getContext('2d'), order = ranked();
  const pixel = px => `${px}px 'Press Start 2P', monospace`, sans = (px, bold) => `${bold ? 'bold ' : ''}${px}px system-ui, sans-serif`;
  const text = (s, x, y, font, color, align = 'center') => { c.font = font; c.textAlign = align; c.fillStyle = color; c.fillText(s, x, y); };

  const bg = c.createLinearGradient(0, 0, RW, RH);
  bg.addColorStop(0, '#47207e'); bg.addColorStop(.5, '#1a1033'); bg.addColorStop(1, '#6a1c5e');
  c.fillStyle = bg; c.fillRect(0, 0, RW, RH);
  c.strokeStyle = 'rgba(255,243,214,.08)'; c.lineWidth = 3;
  for (let k = 0; k < 46; k++) { c.beginPath(); c.arc((k * 397) % RW, (k * 643) % RH, 8 + (k * 7) % 30, 0, Math.PI * 2); c.stroke(); }
  c.strokeStyle = '#ffb627'; c.lineWidth = 8;
  c.beginPath(); c.roundRect(24, 24, RW - 48, RH - 48, 36); c.stroke();

  text('Clink!', RW / 2 + 6, 176, pixel(92), '#a8326a');
  text('Clink!', RW / 2, 170, pixel(92), '#ffb627');
  const date = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  text(`${date} · ${rounds} rounds · ${order.length} players`, RW / 2, 228, sans(30), 'rgba(255,243,214,.8)');

  // Podium: 1st in the middle, bigger, with the crown
  [[order[0], 540, 610, 230, '#ffb627'], [order[1], 240, 630, 165, '#cfd6e6'], [order[2], 840, 630, 165, '#d08a52']].forEach(([id, x, y, w, color], k) => {
    if (!id) return;
    c.fillStyle = k ? 'rgba(255,243,214,.08)' : 'rgba(255,182,39,.2)';
    c.beginPath(); c.arc(x, y - w * .6, w * .85, 0, Math.PI * 2); c.fill();
    drawAv(c, players[id].avatar, x, y, w, 1, Avatar.tipsy(scores[id]));
    if (!k) {
      c.save(); c.translate(x, y - w * 1.3 - 22); c.scale(2.4, 2.4);
      c.fillStyle = '#ffb627'; c.strokeStyle = '#fff3d6'; c.lineWidth = 2;
      c.beginPath(); [[-16, 0], [16, 0], [17, -20], [8, -10], [0, -24], [-8, -10], [-17, -20]].forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
      c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    text(['1st', '2nd', '3rd'][placeOf(id) - 1] || `${placeOf(id)}th`, x, y + 50, pixel(k ? 24 : 32), color);
    text(players[id].name, x, y + 98, sans(k ? 36 : 44, true), '#fff3d6');
    text(sips(scores[id]), x, y + 136, sans(28), '#5ee6b8');
  });
  const rest = order.slice(3, 8).map(id => `${placeOf(id)}. ${players[id].name} ${scores[id]}`).join('   ·   ');
  if (rest) text(rest, RW / 2, 818, sans(26), 'rgba(255,243,214,.75)');

  recapAwards(order).forEach((a, k) => {
    const x = 60 + (k % 2) * 490, y = 850 + Math.floor(k / 2) * 138;
    c.fillStyle = 'rgba(43,27,90,.9)';
    c.beginPath(); c.roundRect(x, y, 470, 120, 20); c.fill();
    drawAv(c, players[a.id].avatar, x + 56, y + 108, 72, 1, Avatar.tipsy(scores[a.id]));
    text(a.title.toUpperCase(), x + 110, y + 36, sans(19, true), '#5ee6b8', 'left');
    text(players[a.id].name, x + 110, y + 74, sans(34, true), '#fff3d6', 'left');
    text(a.stat, x + 110, y + 104, sans(22), 'rgba(255,243,214,.8)', 'left');
  });
  text('Lowest sips wins. Drink some water.', RW / 2, RH - 52, sans(22), 'rgba(255,243,214,.55)');
}

function recap() {
  show(`<canvas id="rc" width="${RW}" height="${RH}" style="height:${Math.round(innerHeight * .78)}px; border-radius:18px; box-shadow:0 0 60px rgba(160,107,255,.4)"></canvas>
    <p><button onclick="saveRecap()">Save image</button> <button class="ghost" onclick="podium()">Back to podium</button></p>`);
  // Drink characters and the pixel font load a moment after the first draw
  drawRecap();
  [200, 800, 2000].forEach(ms => setTimeout(drawRecap, ms));
}
function saveRecap() {
  const cv = document.getElementById('rc');
  try {
    cv.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'clink-recap.png';
      a.click();
    });
  } catch (e) { flash('This browser cannot save the image. Take a photo of the screen instead.'); }
}
