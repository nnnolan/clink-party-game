// All audio for the TV, synthesized with WebAudio. No audio files.
// Sfx.play(name) for one-shots, Sfx.music('lobby' | 'game' | 'podium' | null) for the backing loop.
(() => {
let ac, master, sfxBus, musicBus, noiseBuf;
// Sound is on every time the page loads; M mutes it for this visit only
let muted = false;
const lastPlayed = {};
const listeners = [];
const changed = () => listeners.forEach(f => f());

function init() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  // Keep the sound label right whenever the browser starts or stops the audio
  ac.onstatechange = changed;
  master = ac.createGain();
  master.gain.value = muted ? 0 : 1;
  const comp = ac.createDynamicsCompressor();
  master.connect(comp); comp.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = .4; musicBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// Browsers only allow sound after a click or key press
function unlock() {
  init();
  if (ac && ac.state !== 'running') ac.resume().then(changed);
}
['pointerdown', 'keydown'].forEach(e => addEventListener(e, unlock));
// Try to start right away. Browsers that allow it play sound with no click; the rest wait for the first click or key.
try { localStorage.removeItem('clinkMute'); } catch (e) {}
setTimeout(unlock, 0);
const ready = () => !!ac && ac.state === 'running';

function env(g, t, vol, dur, attack = .005) {
  g.gain.setValueAtTime(.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
}
// o: { f, to (glide to), type, dur, vol, at (delay), t (absolute time), bus, attack }
function tone(o) {
  const t = (o.t ?? ac.currentTime) + (o.at || 0);
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = o.type || 'square';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  env(g, t, o.vol ?? .2, o.dur, o.attack);
  osc.connect(g); g.connect(o.bus || sfxBus);
  osc.start(t); osc.stop(t + o.dur + .03);
}
// o: { f (filter freq), to, q, type (filter type), dur, vol, at, t, bus, attack }
function noise(o) {
  const t = (o.t ?? ac.currentTime) + (o.at || 0);
  const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loop = true;
  fl.type = o.type || 'bandpass';
  fl.frequency.setValueAtTime(o.f || 1000, t);
  if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  fl.Q.value = o.q ?? 1;
  env(g, t, o.vol ?? .2, o.dur, o.attack);
  src.connect(fl); fl.connect(g); g.connect(o.bus || sfxBus);
  src.start(t, Math.random() * .5); src.stop(t + o.dur + .03);
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const run = (notes, step, o) => notes.forEach((m, i) => tone({ f: hz(m), at: i * step, ...o }));

const KIT = {
  tick: () => tone({ f: 880, dur: .07, vol: .16 }),
  // A wind-up bomb clock: a woody click with a ring, tick high, tock low
  bombTick: () => { noise({ f: 3200, q: 4, dur: .03, vol: .35 }); tone({ f: 1250, type: 'triangle', dur: .05, vol: .12 }); },
  bombTock: () => { noise({ f: 1700, q: 4, dur: .04, vol: .35 }); tone({ f: 820, type: 'triangle', dur: .06, vol: .12 }); },
  go: () => { tone({ f: 1320, dur: .3, vol: .2 }); tone({ f: 1760, dur: .3, vol: .12 }); },
  tap: () => tone({ f: 420, to: 300, type: 'triangle', dur: .05, vol: .2 }),
  jump: () => tone({ f: 300, to: 720, dur: .12, vol: .1 }),
  flap: () => tone({ f: 520, to: 820, type: 'triangle', dur: .07, vol: .16 }),
  chop: () => { noise({ f: 1800, dur: .06, vol: .3 }); tone({ f: 180, to: 90, type: 'triangle', dur: .07, vol: .3 }); },
  bad: () => tone({ f: 210, to: 90, type: 'sawtooth', dur: .28, vol: .16 }),
  pop: () => tone({ f: 600, to: 1250, type: 'sine', dur: .07, vol: .3 }),
  // A gas pump's little bell, once a dollar
  ding: () => { tone({ f: 1760, type: 'sine', dur: .35, vol: .12 }); tone({ f: 3520, type: 'sine', dur: .12, vol: .03 }); },
  coin: () => { tone({ f: 988, dur: .07, vol: .13 }); tone({ f: 1319, dur: .2, vol: .13, at: .07 }); },
  lock: () => { tone({ f: 660, type: 'triangle', dur: .07, vol: .22 }); tone({ f: 880, type: 'triangle', dur: .1, vol: .22, at: .07 }); },
  whoosh: () => noise({ f: 400, to: 3200, dur: .28, vol: .22, q: 2 }),
  bump: () => tone({ f: 170, to: 60, type: 'sine', dur: .13, vol: .5 }),
  out: () => { tone({ f: 440, to: 110, type: 'sawtooth', dur: .35, vol: .14 }); noise({ f: 900, to: 200, dur: .3, vol: .15 }); },
  boom: () => { noise({ type: 'lowpass', f: 1200, to: 60, dur: 1, vol: .9 }); tone({ f: 130, to: 30, type: 'sine', dur: .8, vol: .8 }); },
  crash: () => {
    noise({ type: 'highpass', f: 2500, dur: .45, vol: .3 });
    for (let i = 0; i < 5; i++) tone({ f: 1800 + Math.random() * 3000, type: 'sine', dur: .25, vol: .07, at: i * .04 });
  },
  clink: () => {
    noise({ type: 'highpass', f: 6000, dur: .03, vol: .2 });
    [2093, 2637, 3520, 4699].forEach((f, i) => tone({ f, type: 'sine', dur: .7 - i * .12, vol: .1 }));
  },
  splash: () => noise({ f: 1100, to: 300, dur: .4, vol: .35, q: .7 }),
  fizz: () => noise({ type: 'highpass', f: 5000, dur: .09, vol: .05 }),
  card: () => { noise({ f: 500, to: 2500, dur: .2, vol: .15, q: 2 }); run([72, 79], .09, { dur: .16, vol: .12, at: .18 }); },
  draw: () => [62, 69, 74, 81].forEach(m => tone({ f: hz(m), type: 'sawtooth', dur: .5, vol: .09 })),
  win: () => { run([72, 76, 79, 84], .09, { dur: .14, vol: .14 }); [72, 76, 79, 84].forEach(m => tone({ f: hz(m), dur: .6, vol: .07, at: .4 })); },
  fanfare: () => {
    run([67, 67, 67, 72, 76, 72, 76, 79], .13, { dur: .2, vol: .13 });
    [72, 76, 79, 84].forEach(m => tone({ f: hz(m), type: 'sawtooth', dur: 1.4, vol: .06, at: 1.1 }));
  },
  drum: () => { for (let i = 0; i < 22; i++) noise({ f: 1500, dur: .05, vol: .1 + i * .012, at: i * .055 }); },
  cheer: () => noise({ f: 1400, q: .4, dur: 1.4, vol: .22, attack: .3 }),
};
function play(name) {
  if (!ready() || !KIT[name]) return;
  // The same sound never stacks more than every 45ms (8 phones mashing at once)
  const now = ac.currentTime;
  if (now - (lastPlayed[name] ?? -1) < .045) return;
  lastPlayed[name] = now;
  KIT[name]();
}

// ---- Music: a 16-step sequencer. Each chord lasts one bar, and a random pentatonic riff changes every 8 bars. ----
const TRACKS = {
  lobby: {
    bpm: 104, swing: .14, vol: 1,
    chords: [[57, 60, 64, 67], [50, 53, 57, 60], [53, 57, 60, 64], [52, 55, 59, 62]],
    bass: [0, , , 0, , , 7, , 0, , , , 12, , 7, ],
    kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx',
    stab: '...x..x....x....', arp: null, scale: [69, 72, 74, 76, 79, 81], leadType: 'triangle',
  },
  game: {
    bpm: 138, swing: 0, vol: .8,
    chords: [[62, 65, 69, 74], [58, 62, 65, 70], [60, 64, 67, 72], [57, 60, 64, 69]],
    bass: [0, , 12, , 0, , 12, , 0, , 12, , 0, , 12, 7],
    kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
    stab: null, arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1, 3], scale: [74, 77, 79, 81, 84, 86], leadType: 'square',
  },
  podium: {
    bpm: 122, swing: .08, vol: 1,
    chords: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]],
    bass: [0, , , 0, , , 0, , 7, , , 7, , , 12, ],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    stab: 'x.....x...x.....', arp: [0, , 1, , 2, , 3, , 2, , 1, , 2, , 3, ], scale: [72, 74, 76, 79, 81, 84], leadType: 'square',
  },
};
let wanted = null, track = null, step = 0, nextT = 0, riff = [], timer = null;

function newRiff(tr) {
  let i = Math.floor(Math.random() * tr.scale.length);
  riff = Array.from({ length: 16 }, (_, s) => {
    if (s % 2 || Math.random() > .5) return null;
    i = Math.max(0, Math.min(tr.scale.length - 1, i + Math.floor(Math.random() * 5) - 2));
    return tr.scale[i];
  });
}
function playStep(tr, s, t) {
  const bar = Math.floor(s / 16), i = s % 16, chord = tr.chords[bar % tr.chords.length], b = musicBus, v = tr.vol;
  if (i === 0 && bar % 8 === 0) newRiff(tr);
  if (tr.kick[i] === 'x') tone({ t, f: 150, to: 45, type: 'sine', dur: .18, vol: .8 * v, bus: b });
  if (tr.snare[i] === 'x') { noise({ t, f: 1800, dur: .12, vol: .32 * v, bus: b }); tone({ t, f: 190, to: 120, type: 'triangle', dur: .08, vol: .2 * v, bus: b }); }
  if (tr.hat[i] === 'x') noise({ t, type: 'highpass', f: 7000, dur: .04, vol: (i % 4 === 2 ? .13 : .07) * v, bus: b });
  if (tr.bass[i] != null) {
    const f = hz(chord[0] - 24 + tr.bass[i]);
    tone({ t, f, type: 'triangle', dur: .22, vol: .5 * v, bus: b });
    tone({ t, f: f * 2, type: 'square', dur: .12, vol: .06 * v, bus: b });
  }
  if (tr.stab && tr.stab[i] === 'x') chord.forEach(m => tone({ t, f: hz(m), type: 'sawtooth', dur: .16, vol: .045 * v, bus: b }));
  if (tr.arp && tr.arp[i] != null) tone({ t, f: hz(chord[tr.arp[i]] + 12), type: 'square', dur: .09, vol: .05 * v, bus: b });
  // The riff rests on the first two bars of every eight, so the loop breathes
  if (riff[i] && bar % 8 > 1) tone({ t, f: hz(riff[i]), type: tr.leadType, dur: .2, vol: .09 * v, bus: b });
}
function schedule() {
  if (!ready() || !track) return;
  const dur = 60 / track.bpm / 4;
  if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .2) {
    playStep(track, step, nextT + (step % 2 ? track.swing * dur : 0));
    nextT += dur;
    step++;
  }
}
function music(name) {
  if (name === wanted) return;
  wanted = name;
  track = TRACKS[name] || null;
  step = 0; nextT = 0;
  clearInterval(timer);
  if (track) timer = setInterval(schedule, 40);
}
function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  changed();
}

window.Sfx = { play, music, toggleMute, ready, isMuted: () => muted, onChange: f => listeners.push(f) };
})();
