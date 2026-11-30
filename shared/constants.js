// Shared constants used by both authoritative server and Three.js client.

export const TICK_RATE = 20; // 20 Hz server simulation & snapshot broadcast
export const TICK_MS = 1000 / TICK_RATE;

export const DIFFICULTIES = Object.freeze({
  normal: { label: 'Normal', ghostSpeed: 2.3, hearRadius: 11, sightRange: 11 },
  hard: { label: 'Hard', ghostSpeed: 2.9, hearRadius: 14, sightRange: 14 },
  nightmare: { label: 'Nightmare', ghostSpeed: 3.5, hearRadius: 18, sightRange: 17 },
});

export const PLAYER_SPEED = Object.freeze({
  walk: 3.4,
  sprint: 5.4,
  crouch: 1.9,
  holdHands: 2.6,
});

export const ARENA_BOUNDS = Object.freeze({
  halfWidth: 9.2,
  halfDepth: 9.2,
  eyeHeight: 1.65,
  crouchEyeHeight: 1.0,
});

export const RECONNECT_GRACE_MS = 30000;
