const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
app.use(express.static('public'));
// Physics library for Stack Attack, served locally so the game doesn't depend on a CDN
app.use('/vendor', express.static(require('path').dirname(require.resolve('matter-js'))));
const server = http.createServer(app);
const io = new Server(server);
const rooms = {};
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function newCode() {
  let c;
  do {
    c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  } while (rooms[c]);
  return c;
}

io.on('connection', socket => {
  socket.on('host:create', cb => {
    const code = newCode();
    rooms[code] = { host: socket.id, players: {} };
    socket.join(code);
    socket.data.code = code;
    socket.data.host = true;
    cb(code);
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
    if (!room || !socket.data.host) return;
    const p = room.players[id];
    if (p) io.to(p.socketId).emit('layout', { layout, data });
  });

  // phone -> host
  socket.on('input', data => {
    const room = rooms[socket.data.code];
    if (!room || socket.data.host) return;
    io.to(room.host).emit('input', { id: socket.data.playerId, data });
  });

  socket.on('disconnect', () => {
    const room = rooms[socket.data.code];
    if (!room) return;
    if (socket.data.host) {
      io.to(socket.data.code).emit('host:left');
      delete rooms[socket.data.code];
    } else {
      const p = room.players[socket.data.playerId];
      if (p && p.socketId === socket.id) io.to(room.host).emit('player:status', { id: p.id, connected: false });
    }
  });
});

server.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
