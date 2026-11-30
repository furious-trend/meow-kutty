// Shared 6-area Haunted Mansion grid (2.4m per cell, 21 cols x 19 rows).
// Used by both the authoritative Node.js server and the Three.js client.
//
// Areas:
// - Bedroom Wing (West & East separate spawns: '1' = Shafiq, '2' = Afreen)
// - Library (North-West)
// - Kitchen & Basement (North-East)
// - Chapel (Center-South)
// - Garden Greenhouse (South-West)
// - Final Attic Stair/Gate (North-Center)
//
// Legend:
// '#' = solid wall
// '.' = walkable floor
// 'D' = interactive door (openable/closable)
// '1' = Player 1 (Shafiq) spawn
// '2' = Player 2 (Afreen) spawn
// 'B' = Bed (hide spot)
// 'W' = Wardrobe (hide spot)
// 'C' = Curtain (hide spot)
// 'G' = Ghost ("The Waiting One") spawn

export const CELL_SIZE = 2.4;

export const MANSION_GRID = [
  '#####################',
  '#...W#....#....#B..2#',
  '#....D....D....D....#',
  '#1.B.#....#....#....#',
  '##D######D#D######D##',
  '#.......#...#.......#',
  '#..W....D...D....C..#',
  '#.......#...#.......#',
  '####D####...####D####',
  '#.........G.........#',
  '#...................#',
  '####D####...####D####',
  '#.......#...#.......#',
  '#..C....D...D....W..#',
  '#.......#...#.......#',
  '##D######...######D##',
  '#....#.........#....#',
  '#..B.D.........D.C..#',
  '#####################',
];

export const GRID_ROWS = MANSION_GRID.length;
export const GRID_COLS = MANSION_GRID[0].length;

export function getAreaName(col, row) {
  if (row <= 3 && col <= 4) return 'West Bedroom (Shafiq)';
  if (row <= 3 && col >= 16) return 'East Bedroom (Afreen)';
  if (row <= 3 && col >= 6 && col <= 14) return 'Final Attic';
  if (row >= 5 && row <= 7 && col <= 7) return 'Library';
  if (row >= 5 && row <= 7 && col >= 13) return 'Kitchen & Basement';
  if (row >= 12 && row <= 14 && col <= 7) return 'Garden Greenhouse';
  if (row >= 12 && row <= 14 && col >= 13) return 'Chapel';
  return 'Grand Hallway';
}

export function cellToWorld(col, row) {
  return {
    x: (col - GRID_COLS / 2 + 0.5) * CELL_SIZE,
    z: (row - GRID_ROWS / 2 + 0.5) * CELL_SIZE,
  };
}

export function worldToCell(x, z) {
  return {
    col: Math.floor(x / CELL_SIZE + GRID_COLS / 2),
    row: Math.floor(z / CELL_SIZE + GRID_ROWS / 2),
  };
}

export function findCharCells(targetChar) {
  const out = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (MANSION_GRID[r][c] === targetChar) out.push({ col: c, row: r });
    }
  }
  return out;
}

export function isCellBlocked(col, row, openDoorsSet = null) {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return true;
  const ch = MANSION_GRID[row][col];
  if (ch === '#') return true;
  if (ch === 'D') {
    const id = `${col},${row}`;
    return !(openDoorsSet && openDoorsSet.has(id));
  }
  return false;
}

export function canStandAt(x, z, openDoorsSet = null, radius = 0.36) {
  for (const [ox, oz] of [
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
  ]) {
    const { col, row } = worldToCell(x + ox, z + oz);
    if (isCellBlocked(col, row, openDoorsSet)) return false;
  }
  return true;
}

export function hasLineOfSight(ax, az, bx, bz, openDoorsSet = null) {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / (CELL_SIZE * 0.25)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const { col, row } = worldToCell(ax + dx * t, az + dz * t);
    if (isCellBlocked(col, row, openDoorsSet)) return false;
  }
  return true;
}

export function findPathAStar(startX, startZ, goalX, goalZ, openDoorsSet = null) {
  const start = worldToCell(startX, startZ);
  const goal = worldToCell(goalX, goalZ);

  if (isCellBlocked(goal.col, goal.row, openDoorsSet)) return [];
  if (start.col === goal.col && start.row === goal.row) return [];

  const key = (c, r) => `${c},${r}`;
  const open = [{ col: start.col, row: start.row, g: 0, f: Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row) }];
  const gScore = new Map([[key(start.col, start.row), 0]]);
  const cameFrom = new Map();
  const closed = new Set();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const cKey = key(current.col, current.row);
    if (current.col === goal.col && current.row === goal.row) {
      const path = [];
      let cur = cKey;
      while (cameFrom.has(cur)) {
        const [c, r] = cur.split(',').map(Number);
        path.unshift(cellToWorld(c, r));
        cur = cameFrom.get(cur);
      }
      return path;
    }

    closed.add(cKey);

    for (const [dc, dr] of dirs) {
      const nc = current.col + dc;
      const nr = current.row + dr;
      const nKey = key(nc, nr);
      if (closed.has(nKey) || isCellBlocked(nc, nr, openDoorsSet)) continue;

      const tentativeG = current.g + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, cKey);
        gScore.set(nKey, tentativeG);
        const h = Math.abs(goal.col - nc) + Math.abs(goal.row - nr);
        const existing = open.find((n) => n.col === nc && n.row === nr);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ col: nc, row: nr, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}
