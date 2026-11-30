import test from 'node:test';
import assert from 'node:assert/strict';
import { GHOST_STATES, alertGhostNoise, createGhostState, stepGhostAI } from '../server/ghostAi.js';
import { RoomManager } from '../server/roomManager.js';
import { cellToWorld } from '../shared/houseMap.js';

test('ghost investigates noise and ignores hidden players', () => {
  const ghost = createGhostState();
  const noisePos = cellToWorld(10, 5);
  assert.equal(alertGhostNoise(ghost, noisePos.x, noisePos.z, 1.5, 'normal'), true);
  assert.equal(ghost.state, GHOST_STATES.INVESTIGATE);

  const hiddenPlayer = { slot: 0, connected: true, hidden: true, downed: false, x: ghost.x + 0.3, z: ghost.z };
  const caught = stepGhostAI(ghost, [hiddenPlayer], new Set(), 0.05, 'normal');
  assert.equal(caught.length, 0);
});

test('partner can revive downed player, and both downed triggers checkpoint respawn', () => {
  const rm = new RoomManager();
  const { room, player: p1 } = rm.createRoom({ name: 'Shafiq', socketId: 's1' });
  const { player: p2 } = rm.joinRoom({ code: room.code, name: 'Afreen', socketId: 's2' });
  rm.setReady('s1', true);
  rm.setReady('s2', true);

  // Down p1 and place p2 beside p1
  p1.downed = true;
  p2.x = p1.x + 0.8;
  p2.z = p1.z;
  // Move ghost far away so it doesn't down p2
  room.ghost.x = cellToWorld(10, 17).x;
  room.ghost.z = cellToWorld(10, 17).z;

  rm.setReviving('s2', true);
  for (let i = 0; i < 65; i++) {
    rm.stepRoom(room, 0.05);
  }
  assert.equal(p1.downed, false, 'Expected p1 to be revived by p2');

  // Now down both -> checkpoint respawn
  p1.downed = true;
  p2.downed = true;
  rm.stepRoom(room, 0.05);
  assert.equal(room.checkpointCount, 1);
  assert.equal(p1.downed, false);
  assert.equal(p2.downed, false);
});
