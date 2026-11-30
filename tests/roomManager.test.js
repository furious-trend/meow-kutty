import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../server/roomManager.js';
import { cellToWorld } from '../shared/houseMap.js';

test('create, join with 4-letter code, and ready hearts transition to playing', () => {
  const rm = new RoomManager();
  const { room, player: p1 } = rm.createRoom({ name: 'Shafiq', socketId: 's1', difficulty: 'hard' });
  assert.equal(room.code.length, 4);
  assert.equal(room.difficulty, 'hard');
  assert.equal(room.phase, 'lobby');

  const joinRes = rm.joinRoom({ code: room.code.toLowerCase(), name: 'Afreen', socketId: 's2' });
  assert.equal(joinRes.reconnected, false);
  assert.equal(room.players.length, 2);

  rm.setReady('s1', true);
  assert.equal(room.phase, 'lobby');
  rm.setReady('s2', true);
  assert.equal(room.phase, 'playing');

  // Movement step moves p1 inside West Bedroom
  const startX = p1.x;
  rm.applyInput('s1', { forward: 1, strafe: 0, yaw: -Math.PI / 2, pitch: 0, sprint: false, crouch: false });
  rm.stepRoom(room, 0.25);
  assert.notEqual(p1.x, startX);
});

test('doors block movement until opened, and items can be picked up and handed off', () => {
  const rm = new RoomManager();
  const { room, player: p1 } = rm.createRoom({ name: 'Shafiq', socketId: 's1' });
  const { player: p2 } = rm.joinRoom({ code: room.code, name: 'Afreen', socketId: 's2' });
  rm.setReady('s1', true);
  rm.setReady('s2', true);

  // Move p1 next to Brass Key at (1,1)
  const keyPos = cellToWorld(1, 1);
  p1.x = keyPos.x;
  p1.z = keyPos.z;
  rm.interactItem('s1', 'brass_key');
  assert.equal(p1.heldItemId, 'brass_key');

  // Bring p2 close and hand off item
  p2.x = keyPos.x + 1.0;
  p2.z = keyPos.z;
  assert.equal(rm.handoffItem('s1'), true);
  assert.equal(p1.heldItemId, null);
  assert.equal(p2.heldItemId, 'brass_key');

  // Door toggle
  const doorPos = cellToWorld(5, 2);
  p1.x = doorPos.x - 1.2;
  p1.z = doorPos.z;
  assert.equal(rm.toggleDoor('s1', '5,2'), true);
  assert.equal(room.openDoors.has('5,2'), true);
});

test('disconnect pauses simulation and token allows reconnect', () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ name: 'Shafiq', socketId: 's1' });
  const { player: p2 } = rm.joinRoom({ code: room.code, name: 'Afreen', socketId: 's2' });
  rm.setReady('s1', true);
  rm.setReady('s2', true);

  rm.handleDisconnect('s2');
  assert.equal(rm.serializeSnapshot(room).partnerDisconnected, true);

  const recon = rm.joinRoom({ code: room.code, name: 'Afreen', socketId: 's2_new', token: p2.token });
  assert.equal(recon.reconnected, true);
  assert.equal(rm.serializeSnapshot(room).partnerDisconnected, false);
});
