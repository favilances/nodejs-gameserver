class Game {
  constructor(io) {
    this.io = io;
    this.players = {}; // id -> {id,name,x,y,vx,vy,hp}
    this.potatoes = {}; // id -> {id,x,y,vx,vy,ownerId}
    this.nextPotatoId = 1;
    this.width = 800;
    this.height = 600;

    this._tick = this._tick.bind(this);
    this.lastTime = Date.now();
    this.tickInterval = setInterval(this._tick, 1000 / 20); // 20 tps
  }

  addPlayer(socket, name = 'Player') {
    if (Object.keys(this.players).length >= 2) {
      socket.emit('reject', { reason: 'server_full' });
      return;
    }

    const spawnX = Object.keys(this.players).length === 0 ? 100 : this.width - 100;
    const id = socket.id;
    this.players[id] = {
      id,
      name: name || 'Player',
      x: spawnX,
      y: this.height / 2,
      vx: 0,
      vy: 0,
      hp: 3,
      socket
    };

    socket.emit('joined', { id, state: this._snapshot() });
    this.io.emit('players_update', { players: this._playersPublic() });
  }

  removePlayer(id) {
    delete this.players[id];
    this.io.emit('players_update', { players: this._playersPublic() });
  }

  handleInput(id, input) {
    const p = this.players[id];
    if (!p) return;
    const speed = 200; // px per second
    p.vx = 0; p.vy = 0;
    if (input.left) p.vx = -speed;
    if (input.right) p.vx = speed;
    if (input.up) p.vy = -speed;
    if (input.down) p.vy = speed;
  }

  playerThrow(id, data) {
    const p = this.players[id];
    if (!p) return;
    const potatoId = 'pot' + (this.nextPotatoId++);
    // spawn at player's position + small offset
    const px = p.x;
    const py = p.y;
    this.potatoes[potatoId] = {
      id: potatoId,
      x: px,
      y: py,
      vx: data.vx || 300,
      vy: data.vy || 0,
      ownerId: id
    };
    this.io.emit('potato_thrown', { potato: this.potatoes[potatoId] });
  }

  _tick() {
    const now = Date.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // update players
    for (const id in this.players) {
      const p = this.players[id];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // clamp
      p.x = Math.max(0, Math.min(this.width, p.x));
      p.y = Math.max(0, Math.min(this.height, p.y));
    }

    // update potatoes
    for (const pid in this.potatoes) {
      const pot = this.potatoes[pid];
      pot.x += pot.vx * dt;
      pot.y += pot.vy * dt;
      // simple friction
      pot.vx *= 0.999;
      pot.vy *= 0.999;

      // remove if out of bounds
      if (pot.x < -50 || pot.x > this.width + 50 || pot.y < -50 || pot.y > this.height + 50) {
        delete this.potatoes[pid];
        continue;
      }

      // check hit vs players
      for (const pidPlayer in this.players) {
        const pl = this.players[pidPlayer];
        if (pl.id === pot.ownerId) continue; // can't hit owner
        const dist2 = (pl.x - pot.x) ** 2 + (pl.y - pot.y) ** 2;
        if (dist2 < (20 * 20)) {
          // hit
          pl.hp -= 1;
          this.io.to(pl.id).emit('hit', { by: pot.ownerId, hp: pl.hp });
          this.io.emit('potato_hit', { potatoId: pot.id, victimId: pl.id, hp: pl.hp });
          delete this.potatoes[pid];
          break;
        }
      }
    }

    // broadcast state
    this.io.emit('state', { players: this._playersPublic(), potatoes: Object.values(this.potatoes) });
  }

  _playersPublic() {
    return Object.values(this.players).map(p => ({ id: p.id, name: p.name, x: p.x, y: p.y, hp: p.hp }));
  }

  _snapshot() {
    return { players: this._playersPublic(), potatoes: Object.values(this.potatoes), width: this.width, height: this.height };
  }
}

module.exports = Game;
