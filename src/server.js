const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Game = require('./game');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;

const game = new Game(io);

app.get('/', (req, res) => {
  res.send('2D game server running. Connect with Socket.IO client.');
});

io.on('connection', (socket) => {
  console.log('client connected', socket.id);
  socket.on('join', (name) => {
    game.addPlayer(socket, name);
  });

  socket.on('throw_potato', (data) => {
    // data: {x, y, vx, vy}
    game.playerThrow(socket.id, data);
  });

  socket.on('input', (input) => {
    // input: {left,right,up,down}
    game.handleInput(socket.id, input);
  });

  socket.on('disconnect', () => {
    console.log('client disconnected', socket.id);
    game.removePlayer(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
