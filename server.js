const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
// /host and /play work as well as /host.html and /play.html, from whatever folder the server is started in
app.use(express.static(require('path').join(__dirname, 'public'), { extensions: ['html'] }));
// Physics library for Stack Attack, served locally so the game doesn't depend on a CDN
app.use('/vendor', express.static(require('path').dirname(require.resolve('matter-js'))));
const server = http.createServer(app);
const io = new Server(server);
const rooms = {};
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
// How long a room survives without its TV (a page reload or a wifi blip) before phones are told the host left
const HOST_GRACE_MS = 90000;

function newCode() {
  let c;
  do {
    c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  } while (rooms[c]);
  return c;
}

io.on('connection', socket => {
  function hostOf(code) {
    socket.join(code);
    socket.data.code = code;
    socket.data.host = true;
  }
  socket.on('host:create', cb => {
    const code = newCode();
    rooms[code] = { host: socket.id, players: {} };
    hostOf(code);
    cb(code);
  });

  // The TV came back (reload or reconnect): take the room over again and report who is still here
  socket.on('host:resume', (code, cb) => {
    if (typeof cb !== 'function') return;
    const room = rooms[code];
    if (!room) return cb({ error: 'Room is gone' });
    clearTimeout(room.gone);
    room.host = socket.id;
    hostOf(code);
    cb({ ok: true, players: Object.values(room.players).map(p => ({ id: p.id, name: p.name, connected: !!io.sockets.sockets.get(p.socketId)?.connected })) });
  });

  socket.on('player:join', ({ code, name, id }, cb) => {
    code = (code || '').toUpperCase().trim();
    name = (name || '').trim().slice(0, 12);
    const room = rooms[code];
    if (!room) return cb({ error: 'Room not found' });
    if (!name) return cb({ error: 'Enter a name' });
    if (!/^[a-z0-9]{4,20}$/.test(id || '')) return cb({ error: 'Bad id' });
    const taken = Object.values(room.players).some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase());
    if (taken) return cb({ error: 'That name is taken' });
    room.players[id] = { id, name, socketId: socket.id };
    socket.join(code);
    socket.data.code = code;
    socket.data.playerId = id;
    io.to(room.host).emit('player:joined', { id, name });
    cb({ ok: true });
  });

  // host -> one phone
  socket.on('layout', ({ id, layout, data }) => {
    const room = rooms[socket.data.code];
    if (!room || room.host !== socket.id) return;
    const p = room.players[id];
    if (p) io.to(p.socketId).emit('layout', { layout, data });
  });

  // host removes a player from the room
  socket.on('kick', id => {
    const room = rooms[socket.data.code];
    if (!room || room.host !== socket.id) return;
    const p = room.players[id];
    if (!p) return;
    io.to(p.socketId).emit('kicked');
    delete room.players[id];
  });

  // Phones time this round trip, so games judged on the TV can allow for how late a tap arrives
  socket.on('ping:lag', cb => { if (typeof cb === 'function') cb(); });

  // phone -> host
  socket.on('input', data => {
    const room = rooms[socket.data.code];
    if (!room || socket.data.host) return;
    io.to(room.host).emit('input', { id: socket.data.playerId, data });
  });

  socket.on('disconnect', () => {
    const code = socket.data.code, room = rooms[code];
    if (!room) return;
    if (socket.data.host) {
      // An old TV connection closing after a newer one took over changes nothing
      if (room.host !== socket.id) return;
      room.gone = setTimeout(() => {
        io.to(code).emit('host:left');
        delete rooms[code];
      }, HOST_GRACE_MS);
    } else {
      const p = room.players[socket.data.playerId];
      if (p && p.socketId === socket.id) io.to(room.host).emit('player:status', { id: p.id, connected: false });
    }
  });
});

server.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
