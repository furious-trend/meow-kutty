import crypto from 'node:crypto';
import { DIFFICULTIES, PLAYER_SPEED } from '../shared/constants.js';
import { canStandAt, cellToWorld, findCharCells, getAreaName, worldToCell } from '../shared/houseMap.js';
import { alertGhostNoise, createGhostState, stepGhostAI } from './ghostAi.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateRoomCode(existingCodes = new Set()) {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  throw new Error('Failed to generate unique 4-letter room code');
}

function createInitialItems() {
  const specs = [
    { id: 'brass_key', name: 'Brass Key', col: 1, row: 1, area: 'West Bedroom' },
    { id: 'uv_lens', name: 'UV Prism', col: 19, row: 3, area: 'East Bedroom' },
    { id: 'music_box_crank', name: 'Music Box Crank', col: 3, row: 6, area: 'Library' },
    { id: 'silver_locket', name: 'Silver Locket', col: 17, row: 6, area: 'Kitchen & Basement' },
  ];
  return specs.map((s) => {
    const pos = cellToWorld(s.col, s.row);
    return { id: s.id, name: s.name, x: pos.x, z: pos.z, holderSlot: null };
  });
}

function createPlayerState(slotIndex, name, socketId) {
  const spawnCells = findCharCells(slotIndex === 0 ? '1' : '2');
  const spawn = spawnCells[0] ? cellToWorld(spawnCells[0].col, spawnCells[0].row) : { x: 0, z: 0 };
  return {
    slot: slotIndex,
    token: crypto.randomUUID(),
    socketId,
    name: (name || (slotIndex === 0 ? 'Shafiq' : 'Afreen')).slice(0, 20),
    ready: false,
    connected: true,
    disconnectedAt: null,
    x: spawn.x,
    y: 0,
    z: spawn.z,
    vx: 0,
    vz: 0,
    yaw: slotIndex === 0 ? -Math.PI / 2 : Math.PI / 2,
    pitch: 0,
    crouch: false,
    sprinting: false,
    lanternOn: true,
    lanternBattery: 100,
    hidden: false,
    breath: 100,
    holdingBreath: false,
    holdingHands: false,
    downed: false,
    reviveProgress: 0,
    revivingPartner: false,
    fear: 0,
    heldItemId: null,
    spawnPos: { x: spawn.x, z: spawn.z },
    area: getAreaName(spawnCells[0]?.col ?? 0, spawnCells[0]?.row ?? 0),
    input: {
      forward: 0,
      strafe: 0,
      yaw: slotIndex === 0 ? -Math.PI / 2 : Math.PI / 2,
      pitch: 0,
      sprint: false,
      crouch: false,
    },
  };
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  createRoom({ name, socketId, difficulty = 'normal' }) {
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const player = createPlayerState(0, name, socketId);
    const room = {
      code,
      difficulty: DIFFICULTIES[difficulty] ? difficulty : 'normal',
      phase: 'lobby',
      players: [player],
      ghost: createGhostState(),
      openDoors: new Set(),
      items: createInitialItems(),
      puzzles: {
        platesActive: false,
        greenhouseUnlocked: false,
        chapelCode: '1402',
        chapelUnlocked: false,
        memoriesCollected: [], // array of fragment ids
        altarCompleted: false,
      },
      checkpointCount: 0,
      createdAt: Date.now(),
    };
    this.rooms.set(code, room);
    return { room, player };
  }

  joinRoom({ code, name, socketId, token = null }) {
    const normalized = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) return { error: 'Room not found. Check the 4-letter code.' };

    if (token) {
      const existing = room.players.find((p) => p.token === token);
      if (existing) {
        existing.socketId = socketId;
        existing.connected = true;
        existing.disconnectedAt = null;
        return { room, player: existing, reconnected: true };
      }
    }

    if (room.players.length >= 2) {
      return { error: 'Room is already full (2/2 players).' };
    }

    const player = createPlayerState(1, name, socketId);
    room.players.push(player);
    return { room, player, reconnected: false };
  }

  findBySocket(socketId) {
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.socketId === socketId);
      if (player) return { room, player };
    }
    return null;
  }

  setReady(socketId, ready) {
    const found = this.findBySocket(socketId);
    if (!found) return null;
    found.player.ready = Boolean(ready);

    if (
      found.room.phase === 'lobby' &&
      found.room.players.length === 2 &&
      found.room.players.every((p) => p.ready && p.connected)
    ) {
      found.room.phase = 'playing';
    }
    return found.room;
  }

  setDifficulty(socketId, difficulty) {
    const found = this.findBySocket(socketId);
    if (!found || !DIFFICULTIES[difficulty]) return null;
    if (found.player.slot === 0 && found.room.phase === 'lobby') {
      found.room.difficulty = difficulty;
    }
    return found.room;
  }

  applyInput(socketId, input) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    const p = found.player;
    p.input = {
      forward: Math.max(-1, Math.min(1, Number(input.forward) || 0)),
      strafe: Math.max(-1, Math.min(1, Number(input.strafe) || 0)),
      yaw: Number.isFinite(input.yaw) ? input.yaw : p.yaw,
      pitch: Math.max(-1.4, Math.min(1.4, Number(input.pitch) || 0)),
      sprint: Boolean(input.sprint),
      crouch: Boolean(input.crouch),
    };
  }

  toggleLantern(socketId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    const p = found.player;
    if (p.lanternBattery <= 0) {
      p.lanternOn = false;
      return;
    }
    p.lanternOn = !p.lanternOn;
  }

  toggleDoor(socketId, doorId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return false;
    const [col, row] = String(doorId || '').split(',').map(Number);
    if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
    const doorPos = cellToWorld(col, row);
    if (Math.hypot(found.player.x - doorPos.x, found.player.z - doorPos.z) > 3.2) return false;

    const key = `${col},${row}`;
    if (found.room.openDoors.has(key)) {
      found.room.openDoors.delete(key);
    } else {
      found.room.openDoors.add(key);
    }
    alertGhostNoise(found.room.ghost, doorPos.x, doorPos.z, 0.9, found.room.difficulty);
    return true;
  }

  toggleHide(socketId, spotPos) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    const p = found.player;
    if (p.downed) return;
    if (p.hidden) {
      p.hidden = false;
      p.holdingBreath = false;
      return;
    }
    if (spotPos && Math.hypot(p.x - spotPos.x, p.z - spotPos.z) <= 3.0) {
      p.hidden = true;
      p.holdingHands = false;
      p.breath = 100;
    }
  }

  setHoldBreath(socketId, active) {
    const found = this.findBySocket(socketId);
    if (!found) return;
    found.player.holdingBreath = Boolean(active) && found.player.hidden;
  }

  setReviving(socketId, active) {
    const found = this.findBySocket(socketId);
    if (!found) return;
    found.player.revivingPartner = Boolean(active) && !found.player.downed && !found.player.hidden;
  }

  triggerVoiceNoise(socketId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    alertGhostNoise(found.room.ghost, found.player.x, found.player.z, 1.15, found.room.difficulty);
  }

  collectMemory(socketId, fragmentId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return false;
    const list = found.room.puzzles.memoriesCollected;
    if (!list.includes(fragmentId)) {
      list.push(fragmentId);
      return true;
    }
    return false;
  }

  submitChapelCode(socketId, code) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return { ok: false };
    if (String(code).trim() === found.room.puzzles.chapelCode) {
      found.room.puzzles.chapelUnlocked = true;
      return { ok: true };
    }
    return { ok: false };
  }

  activateAtticAltar(socketId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return { ok: false, reason: 'Not playing' };
    const { room } = found;
    if (!room.puzzles.greenhouseUnlocked || !room.puzzles.chapelUnlocked) {
      return { ok: false, reason: 'Solve the Greenhouse Plates and Chapel Code first!' };
    }
    const p0 = room.players[0];
    const p1 = room.players[1];
    if (!p0 || !p1 || Math.hypot(p0.x - p1.x, p0.z - p1.z) > 3.2) {
      return { ok: false, reason: 'Both partners must stand together at the Attic Altar!' };
    }
    room.puzzles.altarCompleted = true;
    room.phase = 'escaped';
    return { ok: true };
  }

  interactItem(socketId, itemId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    const { room, player } = found;
    const item = room.items.find((i) => i.id === itemId);
    if (!item || item.holderSlot !== null) return;
    if (Math.hypot(player.x - item.x, player.z - item.z) > 3.0) return;

    // Drop currently held item if any
    if (player.heldItemId) {
      const old = room.items.find((i) => i.id === player.heldItemId);
      if (old) {
        old.holderSlot = null;
        old.x = player.x;
        old.z = player.z;
      }
    }
    item.holderSlot = player.slot;
    player.heldItemId = item.id;
  }

  handoffItem(socketId) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return false;
    const { room, player } = found;
    if (!player.heldItemId) return false;
    const partner = room.players.find((p) => p.slot !== player.slot && p.connected);
    if (!partner) return false;
    if (Math.hypot(player.x - partner.x, player.z - partner.z) > 2.8) return false;
    if (partner.heldItemId) return false; // Partner slot full

    const item = room.items.find((i) => i.id === player.heldItemId);
    if (item) item.holderSlot = partner.slot;
    partner.heldItemId = player.heldItemId;
    player.heldItemId = null;
    return true;
  }

  setHoldHands(socketId, active) {
    const found = this.findBySocket(socketId);
    if (!found || found.room.phase !== 'playing') return;
    const { room, player } = found;
    if (!active || player.hidden) {
      player.holdingHands = false;
      return;
    }
    const partner = room.players.find((p) => p.slot !== player.slot && p.connected && !p.hidden);
    if (partner && Math.hypot(player.x - partner.x, player.z - partner.z) <= 2.6) {
      player.holdingHands = true;
      partner.holdingHands = true;
    }
  }

  stepRoom(room, dt) {
    if (room.phase !== 'playing') return;
    if (room.players.some((p) => !p.connected)) return;

    const p0 = room.players[0];
    const p1 = room.players[1];
    const partnerDist = p0 && p1 ? Math.hypot(p0.x - p1.x, p0.z - p1.z) : 99;

    // Break hold hands if separated
    if (partnerDist > 2.9) {
      if (p0) p0.holdingHands = false;
      if (p1) p1.holdingHands = false;
    }

    for (const p of room.players) {
      const inp = p.input;
      p.yaw = inp.yaw;
      p.pitch = inp.pitch;

      if (!p.hidden) {
        p.crouch = inp.crouch || p.downed;
        p.sprinting = inp.sprint && !p.crouch && !p.holdingHands && !p.downed;

        const speed = p.downed
          ? 0.9
          : p.holdingHands
            ? PLAYER_SPEED.holdHands
            : p.crouch
              ? PLAYER_SPEED.crouch
              : p.sprinting
                ? PLAYER_SPEED.sprint
                : PLAYER_SPEED.walk;

        const sin = Math.sin(p.yaw);
        const cos = Math.cos(p.yaw);
        const fwdX = -sin;
        const fwdZ = -cos;
        const rightX = cos;
        const rightZ = -sin;

        let targetVx = fwdX * inp.forward + rightX * inp.strafe;
        let targetVz = fwdZ * inp.forward + rightZ * inp.strafe;
        const len = Math.hypot(targetVx, targetVz);
        if (len > 1) {
          targetVx /= len;
          targetVz /= len;
        }
        targetVx *= speed;
        targetVz *= speed;

        const accel = Math.min(1, dt * 14);
        p.vx += (targetVx - p.vx) * accel;
        p.vz += (targetVz - p.vz) * accel;

        const nx = p.x + p.vx * dt;
        const nz = p.z + p.vz * dt;
        if (canStandAt(nx, p.z, room.openDoors)) p.x = nx; else p.vx = 0;
        if (canStandAt(p.x, nz, room.openDoors)) p.z = nz; else p.vz = 0;

        if (p.sprinting && Math.hypot(p.vx, p.vz) > 1.0) {
          alertGhostNoise(room.ghost, p.x, p.z, 1.0, room.difficulty);
        }
      } else {
        // Hiding: Hold Your Breath mechanic
        if (p.holdingBreath) {
          p.breath = Math.max(0, p.breath - dt * 22);
          if (p.breath <= 0) {
            p.holdingBreath = false;
            p.hidden = false;
            alertGhostNoise(room.ghost, p.x, p.z, 1.3, room.difficulty);
          }
        } else {
          p.breath = Math.min(100, p.breath + dt * 16);
        }
      }

      // Lantern battery drain / recharge
      if (p.lanternOn) {
        p.lanternBattery = Math.max(0, p.lanternBattery - dt * 1.1);
        if (p.lanternBattery <= 0) p.lanternOn = false;
      } else {
        p.lanternBattery = Math.min(100, p.lanternBattery + dt * 2.2);
      }

      // Fear rises when far apart or ghost is close, calms when holding hands
      const ghostDist = Math.hypot(room.ghost.x - p.x, room.ghost.z - p.z);
      if (p.holdingHands) {
        p.fear = Math.max(0, p.fear - dt * 14);
      } else if (ghostDist < 9) {
        p.fear = Math.min(100, p.fear + dt * 10);
      } else if (partnerDist > 12) {
        p.fear = Math.min(100, p.fear + dt * 2.2);
      } else {
        p.fear = Math.max(0, p.fear - dt * 2.5);
      }

      const cell = worldToCell(p.x, p.z);
      p.area = getAreaName(cell.col, cell.row);
    }

    // Co-op Dual Pressure Plates in Garden Greenhouse: (2,13) and (4,13)
    const plateA = cellToWorld(2, 13);
    const plateB = cellToWorld(4, 13);
    if (p0 && p1 && !p0.downed && !p1.downed) {
      const p0OnA = Math.hypot(p0.x - plateA.x, p0.z - plateA.z) < 1.3;
      const p1OnB = Math.hypot(p1.x - plateB.x, p1.z - plateB.z) < 1.3;
      const p1OnA = Math.hypot(p1.x - plateA.x, p1.z - plateA.z) < 1.3;
      const p0OnB = Math.hypot(p0.x - plateB.x, p0.z - plateB.z) < 1.3;
      room.puzzles.platesActive = (p0OnA && p1OnB) || (p1OnA && p0OnB);
      if (room.puzzles.platesActive) {
        room.puzzles.greenhouseUnlocked = true;
      }
    }

    // Revive logic: non-downed partner holding Revive within 2.6m
    if (p0 && p1) {
      for (const [healer, target] of [[p0, p1], [p1, p0]]) {
        if (target.downed && !healer.downed && healer.revivingPartner && partnerDist <= 2.6) {
          target.reviveProgress = Math.min(100, target.reviveProgress + dt * 35);
          if (target.reviveProgress >= 100) {
            target.downed = false;
            target.reviveProgress = 0;
            target.fear = 30;
          }
        } else if (target.downed && !healer.revivingPartner) {
          target.reviveProgress = Math.max(0, target.reviveProgress - dt * 15);
        }
      }
    }

    // Step Ghost AI
    const caught = stepGhostAI(room.ghost, room.players, room.openDoors, dt, room.difficulty);
    for (const victim of caught) {
      victim.downed = true;
      victim.holdingHands = false;
      victim.reviveProgress = 0;
      victim.fear = 100;
    }

    // If BOTH players are downed -> Checkpoint Respawn
    if (room.players.length === 2 && room.players.every((p) => p.downed)) {
      room.checkpointCount += 1;
      for (const p of room.players) {
        p.downed = false;
        p.reviveProgress = 0;
        p.hidden = false;
        p.breath = 100;
        p.fear = 25;
        p.x = p.spawnPos.x;
        p.z = p.spawnPos.z;
      }
      room.ghost = createGhostState();
    }
  }

  handleDisconnect(socketId) {
    const found = this.findBySocket(socketId);
    if (!found) return null;
    found.player.connected = false;
    found.player.disconnectedAt = Date.now();
    found.player.holdingHands = false;
    return found;
  }

  serializeLobby(room) {
    return {
      code: room.code,
      difficulty: room.difficulty,
      phase: room.phase,
      players: room.players.map((p) => ({
        slot: p.slot,
        name: p.name,
        ready: p.ready,
        connected: p.connected,
      })),
    };
  }

  serializeSnapshot(room) {
    return {
      ts: Date.now(),
      phase: room.phase,
      partnerDisconnected: room.players.some((p) => !p.connected),
      openDoors: [...room.openDoors],
      items: room.items,
      puzzles: room.puzzles,
      checkpointCount: room.checkpointCount,
      ghost: {
        x: Number(room.ghost.x.toFixed(3)),
        z: Number(room.ghost.z.toFixed(3)),
        yaw: Number(room.ghost.yaw.toFixed(4)),
        state: room.ghost.state,
      },
      players: room.players.map((p) => ({
        slot: p.slot,
        name: p.name,
        connected: p.connected,
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
        yaw: Number(p.yaw.toFixed(4)),
        pitch: Number(p.pitch.toFixed(4)),
        crouch: p.crouch,
        sprinting: p.sprinting,
        lanternOn: p.lanternOn,
        lanternBattery: Math.round(p.lanternBattery),
        hidden: p.hidden,
        breath: Math.round(p.breath),
        holdingHands: p.holdingHands,
        downed: p.downed,
        reviveProgress: Math.round(p.reviveProgress),
        fear: Math.round(p.fear),
        heldItemId: p.heldItemId,
        area: p.area,
      })),
    };
  }
}
