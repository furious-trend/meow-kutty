import { DIFFICULTIES } from '../shared/constants.js';
import { cellToWorld, findCharCells, findPathAStar, hasLineOfSight } from '../shared/houseMap.js';

export const GHOST_STATES = Object.freeze({
  PATROL: 'patrol',
  INVESTIGATE: 'investigate',
  CHASE: 'chase',
  SEARCH: 'search',
});

const PATROL_CELLS = [
  { col: 10, row: 9 },
  { col: 10, row: 5 },
  { col: 3, row: 6 },
  { col: 2, row: 2 },
  { col: 18, row: 2 },
  { col: 17, row: 6 },
  { col: 17, row: 13 },
  { col: 3, row: 13 },
];

export function createGhostState() {
  const spawnCell = findCharCells('G')[0] || { col: 10, row: 9 };
  const spawn = cellToWorld(spawnCell.col, spawnCell.row);
  return {
    x: spawn.x,
    z: spawn.z,
    yaw: 0,
    state: GHOST_STATES.PATROL,
    patrolIndex: 0,
    path: [],
    repathTimer: 0,
    searchTimer: 0,
    stateHoldTimer: 0,
    targetPos: null,
    targetSlot: null,
  };
}

export function alertGhostNoise(ghost, x, z, radiusMultiplier = 1.0, difficulty = 'normal') {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  const radius = cfg.hearRadius * radiusMultiplier;
  const dist = Math.hypot(x - ghost.x, z - ghost.z);
  if (dist > radius) return false;

  if (ghost.state !== GHOST_STATES.CHASE) {
    ghost.state = GHOST_STATES.INVESTIGATE;
    ghost.targetPos = { x, z };
    ghost.repathTimer = 0;
  }
  return true;
}

export function stepGhostAI(ghost, players, openDoors, dt, difficulty = 'normal') {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  ghost.repathTimer = Math.max(0, ghost.repathTimer - dt);
  ghost.stateHoldTimer = Math.max(0, ghost.stateHoldTimer - dt);

  // Find closest visible non-hidden, non-downed player
  let spottedPlayer = null;
  let bestDist = Infinity;

  for (const p of players) {
    if (!p.connected || p.hidden || p.downed) continue;
    const dist = Math.hypot(p.x - ghost.x, p.z - ghost.z);
    const maxRange = ghost.state === GHOST_STATES.CHASE ? cfg.sightRange + 3 : cfg.sightRange;
    if (dist <= maxRange && hasLineOfSight(ghost.x, ghost.z, p.x, p.z, openDoors)) {
      if (dist < bestDist) {
        bestDist = dist;
        spottedPlayer = p;
      }
    }
  }

  if (spottedPlayer) {
    if (ghost.state !== GHOST_STATES.CHASE) {
      ghost.state = GHOST_STATES.CHASE;
      ghost.stateHoldTimer = 0.6;
      ghost.repathTimer = 0;
    }
    ghost.targetSlot = spottedPlayer.slot;
    ghost.targetPos = { x: spottedPlayer.x, z: spottedPlayer.z };
  } else if (ghost.state === GHOST_STATES.CHASE && ghost.stateHoldTimer <= 0) {
    ghost.state = GHOST_STATES.SEARCH;
    ghost.searchTimer = 4.0;
    ghost.targetSlot = null;
  }

  if (ghost.state === GHOST_STATES.PATROL) {
    const wp = cellToWorld(PATROL_CELLS[ghost.patrolIndex].col, PATROL_CELLS[ghost.patrolIndex].row);
    ghost.targetPos = wp;
    if (Math.hypot(wp.x - ghost.x, wp.z - ghost.z) < 0.75) {
      ghost.patrolIndex = (ghost.patrolIndex + 1) % PATROL_CELLS.length;
      ghost.repathTimer = 0;
    }
  } else if (ghost.state === GHOST_STATES.INVESTIGATE) {
    if (ghost.targetPos && Math.hypot(ghost.targetPos.x - ghost.x, ghost.targetPos.z - ghost.z) < 0.85) {
      ghost.state = GHOST_STATES.SEARCH;
      ghost.searchTimer = 3.2;
    }
  } else if (ghost.state === GHOST_STATES.SEARCH) {
    ghost.searchTimer -= dt;
    ghost.yaw += dt * 1.9;
    if (ghost.searchTimer <= 0) {
      ghost.state = GHOST_STATES.PATROL;
      ghost.repathTimer = 0;
    }
  }

  if (ghost.state !== GHOST_STATES.SEARCH && ghost.targetPos && ghost.repathTimer <= 0) {
    ghost.path = findPathAStar(ghost.x, ghost.z, ghost.targetPos.x, ghost.targetPos.z, openDoors);
    ghost.repathTimer = 0.35;
  }

  const speed =
    ghost.state === GHOST_STATES.CHASE
      ? cfg.ghostSpeed * 1.35
      : ghost.state === GHOST_STATES.INVESTIGATE
        ? cfg.ghostSpeed * 1.1
        : cfg.ghostSpeed * 0.8;

  if (ghost.state !== GHOST_STATES.SEARCH) {
    const nextPt = ghost.path.length > 0 ? ghost.path[0] : ghost.targetPos;
    if (nextPt) {
      const tx = nextPt.x - ghost.x;
      const tz = nextPt.z - ghost.z;
      const d = Math.hypot(tx, tz);
      if (d < Math.max(0.45, speed * dt)) {
        if (ghost.path.length > 0) ghost.path.shift();
      } else {
        const vx = (tx / d) * speed;
        const vz = (tz / d) * speed;
        ghost.x += vx * dt;
        ghost.z += vz * dt;
        ghost.yaw = Math.atan2(vx, vz);
      }
    }
  }

  // Catch check: any non-hidden, non-downed player within 1.1m
  const caughtPlayers = [];
  for (const p of players) {
    if (!p.connected || p.hidden || p.downed) continue;
    if (Math.hypot(p.x - ghost.x, p.z - ghost.z) < 1.1) {
      caughtPlayers.push(p);
    }
  }
  return caughtPlayers;
}
