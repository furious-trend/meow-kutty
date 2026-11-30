import * as THREE from 'three';
import { CELL_SIZE, GRID_COLS, GRID_ROWS, MANSION_GRID, cellToWorld } from '../../shared/houseMap.js';

function makeCanvasTex(drawFn) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMansion(scene) {
  const wallH = 3.2;
  const worldW = GRID_COLS * CELL_SIZE;
  const worldD = GRID_ROWS * CELL_SIZE;

  const floorTex = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#261912';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#150d08';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  });
  floorTex.repeat.set(GRID_COLS, GRID_ROWS);

  const wallTex = makeCanvasTex((ctx) => {
    ctx.fillStyle = '#261e24';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1d151b';
    for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 6, 128);
    ctx.fillStyle = '#130e12';
    ctx.fillRect(0, 106, 128, 22);
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(worldW, worldD),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(worldW, worldD),
    new THREE.MeshStandardMaterial({ color: 0x0f0c12, roughness: 0.95 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  scene.add(ceiling);

  const wallGeo = new THREE.BoxGeometry(CELL_SIZE, wallH, CELL_SIZE);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4b2c19, roughness: 0.8 });

  const doors = new Map();
  const interactables = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = MANSION_GRID[r][c];
      const pos = cellToWorld(c, r);

      if (ch === '#') {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(pos.x, wallH / 2, pos.z);
        wall.receiveShadow = true;
        scene.add(wall);
      } else if (ch === 'D') {
        const pivot = new THREE.Group();
        pivot.position.set(pos.x - CELL_SIZE / 2, 0, pos.z);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.95, wallH * 0.9, 0.16), doorMat);
        panel.position.set(CELL_SIZE / 2, wallH * 0.45, 0);
        const doorId = `${c},${r}`;
        panel.userData = { kind: 'door', doorId, label: 'Door' };
        pivot.add(panel);
        scene.add(pivot);
        doors.set(doorId, pivot);
        interactables.push(panel);
      } else if (ch === 'B') {
        const bed = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.55, 1.9),
          new THREE.MeshStandardMaterial({ color: 0x4c1d24, roughness: 0.85 })
        );
        bed.position.set(pos.x, 0.42, pos.z);
        bed.userData = { kind: 'hide', label: 'Bed', spotPos: pos };
        scene.add(bed);
        interactables.push(bed);
      } else if (ch === 'W') {
        const wardrobe = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 2.2, 0.9),
          new THREE.MeshStandardMaterial({ color: 0x362015, roughness: 0.85 })
        );
        wardrobe.position.set(pos.x, 1.1, pos.z);
        wardrobe.userData = { kind: 'hide', label: 'Wardrobe', spotPos: pos };
        scene.add(wardrobe);
        interactables.push(wardrobe);
      } else if (ch === 'C') {
        const curtain = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.55, 2.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x581c2e, roughness: 0.95 })
        );
        curtain.position.set(pos.x, 1.2, pos.z);
        curtain.userData = { kind: 'hide', label: 'Curtain', spotPos: pos };
        scene.add(curtain);
        interactables.push(curtain);
      }
    }
  }

  // Warm romantic-gothic sconce lights in each wing
  const sconces = [];
  for (const [c, r, color] of [
    [2, 2, 0xff9e64],
    [18, 2, 0xf472b6],
    [10, 2, 0xfde047],
    [3, 6, 0xff9e64],
    [17, 6, 0xff9e64],
    [10, 9, 0xdc2626], // Blood-moon glow in Grand Hallway
    [3, 13, 0x6ee7b7],
    [17, 13, 0xfca5a5],
  ]) {
    const p = cellToWorld(c, r);
    const pt = new THREE.PointLight(color, 1.8, 9.5, 1.6);
    pt.position.set(p.x, 2.6, p.z);
    scene.add(pt);
    sconces.push(pt);
  }

  // Blood-Moon Window in Grand Hallway (10,18)
  const moonPos = cellToWorld(10, 17);
  const moonWin = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.55 })
  );
  moonWin.position.set(moonPos.x, 1.9, moonPos.z + 1.15);
  moonWin.rotation.y = Math.PI;
  scene.add(moonWin);

  // Floating Dust Particles (count controlled by Graphics Quality)
  const dustCount = 450;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * worldW;
    dustPositions[i * 3 + 1] = 0.2 + Math.random() * 2.8;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * worldD;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xfde68a, size: 0.045, transparent: true, opacity: 0.35 })
  );
  scene.add(dustPoints);

  // Item meshes (synced from server snapshot)
  const itemMeshes = new Map();
  for (const [id, color, label] of [
    ['brass_key', 0xfbbf24, 'Brass Key'],
    ['uv_lens', 0x38bdf8, 'UV Prism'],
    ['music_box_crank', 0xf472b6, 'Music Box Crank'],
    ['silver_locket', 0xe2e8f0, 'Silver Locket'],
  ]) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.6,
      })
    );
    mesh.position.y = 0.55;
    mesh.userData = { kind: 'item', itemId: id, label };
    scene.add(mesh);
    itemMeshes.set(id, mesh);
    interactables.push(mesh);
  }

  // Co-op Puzzle 1: Greenhouse Dual Pressure Plates at (2,13) & (4,13)
  const plateMeshes = [];
  for (const [col, row] of [[2, 13], [4, 13]]) {
    const p = cellToWorld(col, row);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.72, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x10b981, emissiveIntensity: 0.35 })
    );
    plate.position.set(p.x, 0.04, p.z);
    scene.add(plate);
    plateMeshes.push(plate);
  }

  // Co-op Puzzle 2: Hidden Lantern Code Wall Sign in Library (1,6) -> visible when lantern shines nearby
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#140f18';
  sctx.fillRect(0, 0, 256, 128);
  sctx.fillStyle = '#38bdf8';
  sctx.font = 'bold 54px monospace';
  sctx.textAlign = 'center';
  sctx.fillText('1 4 0 2', 128, 82);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const librarySign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.7),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0.06 })
  );
  const libPos = cellToWorld(1, 6);
  librarySign.position.set(libPos.x - 1.05, 1.7, libPos.z);
  librarySign.rotation.y = Math.PI / 2;
  scene.add(librarySign);

  // Co-op Puzzle 2b: Chapel Keypad at (18,13)
  const keypadPos = cellToWorld(18, 13);
  const keypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.65, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x38bdf8, emissiveIntensity: 0.4 })
  );
  keypad.position.set(keypadPos.x, 1.35, keypadPos.z);
  keypad.userData = { kind: 'keypad', label: 'Chapel Code Lock' };
  scene.add(keypad);
  interactables.push(keypad);

  // Final Attic Altar at (10,2)
  const altarPos = cellToWorld(10, 2);
  const altar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.9, 1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x4c1d24, emissive: 0xf472b6, emissiveIntensity: 0.4 })
  );
  altar.position.set(altarPos.x, 0.5, altarPos.z);
  altar.userData = { kind: 'altar', label: 'Attic Altar (Free The Waiting One)' };
  scene.add(altar);
  interactables.push(altar);

  // 4 Memory Fragment Hearts
  const memoryMeshes = new Map();
  const memorySpots = [
    ['first_message', 2, 1, 'Memory: The First Message'],
    ['first_call', 5, 6, 'Memory: The First Call'],
    ['first_gift', 18, 6, 'Memory: The First Gift'],
    ['anniversary', 3, 14, 'Memory: One-Year Anniversary'],
  ];
  for (const [id, col, row, label] of memorySpots) {
    const p = cellToWorld(col, row);
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xf472b6, emissiveIntensity: 0.8 })
    );
    heart.position.set(p.x, 1.1, p.z);
    heart.userData = { kind: 'memory', fragmentId: id, label };
    scene.add(heart);
    memoryMeshes.set(id, heart);
    interactables.push(heart);
  }

  // 2 Story Diary Notes
  const noteSpots = [
    ['note_1', 3, 2, 'Torn Diary Page'],
    ['note_2', 16, 13, 'Unfinished Vows'],
  ];
  for (const [id, col, row, label] of noteSpots) {
    const p = cellToWorld(col, row);
    const note = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.25 })
    );
    note.position.set(p.x, 0.85, p.z);
    note.userData = { kind: 'note', noteId: id, label };
    scene.add(note);
    interactables.push(note);
  }

  return { doors, itemMeshes, memoryMeshes, plateMeshes, librarySign, sconces, dustPoints, interactables };
}

export function buildGhostMesh() {
  const group = new THREE.Group();
  const gown = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.55, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.9 })
  );
  gown.position.y = 0.78;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
  );
  head.position.y = 1.65;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeMat);
  eyeL.position.set(-0.07, 1.67, 0.19);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.07;

  const aura = new THREE.PointLight(0xf43f5e, 2.2, 6);
  aura.position.y = 1.5;

  group.add(gown, head, eyeL, eyeR, aura);
  return group;
}
