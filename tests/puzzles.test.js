import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../server/roomManager.js';
import { cellToWorld } from '../shared/houseMap.js';

test('co-op puzzles require both players and unlock the dawn ending', () => {
  const rm = new RoomManager();
  const { room, player: p1 } = rm.createRoom({ name: 'Shafiq', socketId: 's1' });
  const { player: p2 } = rm.joinRoom({ code: room.code, name: 'Afreen', socketId: 's2' });
  rm.setReady('s1', true);
  rm.setReady('s2', true);

  // Move ghost away
  room.ghost.x = cellToWorld(10, 17).x;
  room.ghost.z = cellToWorld(10, 17).z;

  // 1. Dual pressure plates in Greenhouse (2,13) & (4,13)
  const plateA = cellToWorld(2, 13);
  const plateB = cellToWorld(4, 13);
  p1.x = plateA.x; p1.z = plateA.z;
  p2.x = plateB.x; p2.z = plateB.z;
  rm.stepRoom(room, 0.05);
  assert.equal(room.puzzles.greenhouseUnlocked, true);

  // 2. Chapel code
  assert.equal(rm.submitChapelCode('s2', '0000').ok, false);
  assert.equal(rm.submitChapelCode('s2', '1402').ok, true);
  assert.equal(room.puzzles.chapelUnlocked, true);

  // 3. Memory fragment
  assert.equal(rm.collectMemory('s1', 'first_message'), true);
  assert.equal(room.puzzles.memoriesCollected.includes('first_message'), true);

  // 4. Attic Altar fails if players are apart, succeeds when together
  const altar = cellToWorld(10, 2);
  p1.x = altar.x; p1.z = altar.z;
  p2.x = altar.x + 8; p2.z = altar.z;
  assert.equal(rm.activateAtticAltar('s1').ok, false);

  p2.x = altar.x + 1.0; p2.z = altar.z;
  const win = rm.activateAtticAltar('s1');
  assert.equal(win.ok, true);
  assert.equal(room.phase, 'escaped');
});
