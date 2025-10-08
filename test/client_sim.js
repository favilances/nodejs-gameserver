const io = require('socket.io-client');

const SERVER = process.env.SERVER || 'http://localhost:3000';

function createClient(name, startX) {
  const socket = io(SERVER);
  socket.on('connect', () => {
    console.log(name, 'connected', socket.id);
    socket.emit('join', name);
  });

  socket.on('joined', (data) => {
    console.log(name, 'joined:', data.id);
  });

  socket.on('state', (state) => {
    // ignore
  });

  socket.on('potato_thrown', (d) => {
    console.log(name, 'potato_thrown', d.potato.id);
  });

  socket.on('potato_hit', (d) => {
    console.log(name, 'potato_hit', d);
  });

  return socket;
}

async function run() {
  const a = createClient('Alice');
  const b = createClient('Bob');

  // after 1s, Alice throws to the right
  setTimeout(() => {
    a.emit('throw_potato', { vx: 400, vy: 0 });
  }, 1000);

  // after 2s, Bob throws to the left
  setTimeout(() => {
    b.emit('throw_potato', { vx: -400, vy: 0 });
  }, 2000);

  // stop after 6s
  setTimeout(() => {
    a.disconnect(); b.disconnect();
    process.exit(0);
  }, 6000);
}

run();
