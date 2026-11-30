import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { TICK_MS, TICK_RATE } from '../shared/constants.js';
import { RoomManager } from './roomManager.js';

const PORT = Number(process.env.PORT) || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.get('/healthz', (_req, res) => {
  res.json({ ok: true, rooms: roomManager.rooms.size });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST'] },
});

const roomManager = new RoomManager();

io.on('connection', (socket) => {
  socket.on('create_room', ({ name, difficulty } = {}, ack) => {
    const { room, player } = roomManager.createRoom({
      name,
      socketId: socket.id,
      difficulty,
    });
    socket.join(room.code);
    const lobby = roomManager.serializeLobby(room);
    io.to(room.code).emit('lobby_update', lobby);
    if (typeof ack === 'function') {
      ack({ ok: true, code: room.code, slot: player.slot, token: player.token, lobby });
    }
  });

  socket.on('join_room', ({ code, name, token } = {}, ack) => {
    const res = roomManager.joinRoom({ code, name, socketId: socket.id, token });
    if (res.error) {
      if (typeof ack === 'function') ack({ ok: false, error: res.error });
      return;
    }
    const { room, player, reconnected } = res;
    socket.join(room.code);
    const lobby = roomManager.serializeLobby(room);
    io.to(room.code).emit('lobby_update', lobby);
    if (room.phase === 'playing') {
      io.to(room.code).emit('game_started', lobby);
    }
    if (typeof ack === 'function') {
      ack({ ok: true, code: room.code, slot: player.slot, token: player.token, reconnected, lobby });
    }
  });

  socket.on('set_ready', ({ ready } = {}) => {
    const room = roomManager.setReady(socket.id, ready);
    if (!room) return;
    const lobby = roomManager.serializeLobby(room);
    io.to(room.code).emit('lobby_update', lobby);
    if (room.phase === 'playing') {
      io.to(room.code).emit('game_started', lobby);
    }
  });

  socket.on('set_difficulty', ({ difficulty } = {}) => {
    const room = roomManager.setDifficulty(socket.id, difficulty);
    if (!room) return;
    io.to(room.code).emit('lobby_update', roomManager.serializeLobby(room));
  });

  socket.on('player_input', (input) => {
    if (input && typeof input === 'object') {
      roomManager.applyInput(socket.id, input);
    }
  });

  socket.on('toggle_lantern', () => roomManager.toggleLantern(socket.id));
  socket.on('toggle_door', ({ doorId } = {}) => roomManager.toggleDoor(socket.id, doorId));
  socket.on('toggle_hide', ({ spotPos } = {}) => roomManager.toggleHide(socket.id, spotPos));
  socket.on('interact_item', ({ itemId } = {}) => roomManager.interactItem(socket.id, itemId));
  socket.on('handoff_item', () => roomManager.handoffItem(socket.id));
  socket.on('set_hold_hands', ({ active } = {}) => roomManager.setHoldHands(socket.id, active));
  socket.on('set_hold_breath', ({ active } = {}) => roomManager.setHoldBreath(socket.id, active));
  socket.on('set_reviving', ({ active } = {}) => roomManager.setReviving(socket.id, active));

  socket.on('rtc_signal', (payload) => {
    const found = roomManager.findBySocket(socket.id);
    if (!found) return;
    socket.to(found.room.code).emit('rtc_signal', {
      fromSlot: found.player.slot,
      ...payload,
    });
  });

  socket.on('quick_ping', ({ text } = {}) => {
    const found = roomManager.findBySocket(socket.id);
    if (!found || !text) return;
    io.to(found.room.code).emit('quick_ping', {
      fromName: found.player.name,
      text: String(text).slice(0, 40),
    });
  });

  socket.on('voice_noise', () => {
    roomManager.triggerVoiceNoise(socket.id);
  });

  socket.on('collect_memory', ({ fragmentId } = {}) => {
    const found = roomManager.findBySocket(socket.id);
    if (!found) return;
    if (roomManager.collectMemory(socket.id, fragmentId)) {
      io.to(found.room.code).emit('memory_collected', { fragmentId, byName: found.player.name });
    }
  });

  socket.on('submit_chapel_code', ({ code } = {}, ack) => {
    const res = roomManager.submitChapelCode(socket.id, code);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('activate_altar', (_data, ack) => {
    const found = roomManager.findBySocket(socket.id);
    const res = roomManager.activateAtticAltar(socket.id);
    if (typeof ack === 'function') ack(res);
    if (res.ok && found) {
      io.to(found.room.code).emit('game_escaped', { players: found.room.players.map((p) => p.name) });
    }
  });

  socket.on('disconnect', () => {
    const found = roomManager.handleDisconnect(socket.id);
    if (!found) return;
    io.to(found.room.code).emit('lobby_update', roomManager.serializeLobby(found.room));
  });
});

setInterval(() => {
  const dt = 1 / TICK_RATE;
  for (const room of roomManager.rooms.values()) {
    if (room.phase === 'playing') {
      roomManager.stepRoom(room, dt);
      io.to(room.code).emit('state_snapshot', roomManager.serializeSnapshot(room));
    }
  }
}, TICK_MS);

server.listen(PORT, () => {
  console.log(`[Hold My Hand] Authoritative server listening on http://localhost:${PORT}`);
});
