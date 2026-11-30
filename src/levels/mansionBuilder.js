import * as THREE from 'three';
import { CELL_SIZE, GRID_COLS, GRID_ROWS, MANSION_GRID, cellToWorld } from '../../shared/houseMap.js';
import { createMansionMaterials } from './pbrTextures.js';

function makeBed(mats, pos, interactables) {
  const g = new THREE.Group();
  g.position.set(pos.x, 0, pos.z);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.35, 2.0), mats.darkWoodMat);
  frame.position.y = 0.28;
  frame.userData = { kind: 'hide', label: 'Bed', spotPos: pos };
  g.add(frame);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.22, 1.85),
    new THREE.MeshStandardMaterial({ color: 0xa89f96, roughness: 0.95 })
  );
  mattress.position.y = 0.52;
  g.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.24, 1.25), mats.fabricMat);
  blanket.position.set(0, 0.54, 0.28);
  g.add(blanket);

  // 4 corner posts
  for (const [px, pz] of [[-0.75, -0.9], [0.75, -0.9], [-0.75, 0.9], [0.75, 0.9]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.65, 8), mats.darkWoodMat);
    post.position.set(px, 0.82, pz);
    g.add(post);
  }

  interactables.push(frame);
  return g;
}

function makeWardrobe(mats, pos, interactables) {
  const g = new THREE.Group();
  g.position.set(pos.x, 0, pos.z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.25, 0.88), mats.darkWoodMat);
  body.position.y = 1.12;
  body.userData = { kind: 'hide', label: 'Wardrobe', spotPos: pos };
  g.add(body);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.96), mats.darkWoodMat);
  crown.position.y = 2.28;
  g.add(crown);

  for (const hx of [-0.08, 0.08]) {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mats.brassMat);
    handle.position.set(hx, 1.1, 0.46);
    g.add(handle);
  }

  interactables.push(body);
  return g;
}

function makeCurtain(mats, pos, interactables) {
  const g = new THREE.Group();
  g.position.set(pos.x, 0, pos.z);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), mats.brassMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.y = 2.55;
  g.add(rod);

  const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 2.45, 10), mats.fabricMat);
  drape.position.y = 1.25;
  drape.userData = { kind: 'hide', label: 'Curtain', spotPos: pos };
  g.add(drape);

  interactables.push(drape);
  return g;
}

function makeBookshelf(mats, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.42), mats.darkWoodMat);
  frame.position.y = 1.2;
  g.add(frame);

  const bookColors = [0x7f1d1d, 0x1e3a8a, 0x14532d, 0x78350f, 0x581c87];
  for (let shelf = 0; shelf < 4; shelf++) {
    const sy = 0.45 + shelf * 0.5;
    for (let b = 0; b < 7; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.34, 0.28),
        new THREE.MeshStandardMaterial({ color: bookColors[(shelf + b) % bookColors.length], roughness: 0.85 })
      );
      book.position.set(-0.55 + b * 0.18, sy, 0.12);
      g.add(book);
    }
  }
  return g;
}

function makeChandelier(mats, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 3.15, z);

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), mats.brassMat);
  chain.position.y = -0.25;
  g.add(chain);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.04, 8, 20), mats.brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.55;
  g.add(ring);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.65;
    const cz = Math.sin(a) * 0.65;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 })
    );
    candle.position.set(cx, -0.44, cz);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), flameMat);
    flame.position.set(cx, -0.32, cz);
    g.add(candle, flame);
  }
  return g;
}

function makeGrandPiano(mats, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.1), mats.darkWoodMat);
  body.position.y = 0.85;
  g.add(body);
  const keys = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.06, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  keys.position.set(0, 0.78, 0.56);
  g.add(keys);
  for (const [lx, lz] of [[-0.65, -0.45], [0.65, -0.45], [-0.65, 0.45], [0.65, 0.45]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.72, 8), mats.darkWoodMat);
    leg.position.set(lx, 0.36, lz);
    g.add(leg);
  }
  return g;
}

function makePainting(mats, x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 1.75, z);
  g.rotation.y = rotY;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.06), mats.brassMat);
  const canvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.06),
    new THREE.MeshStandardMaterial({ color: 0x2d1824, roughness: 0.9 })
  );
  canvas.position.z = 0.035;
  g.add(frame, canvas);
  return g;
}

export function buildMansion(scene, quality = 'med') {
  const wallH = 3.2;
  const worldW = GRID_COLS * CELL_SIZE;
  const worldD = GRID_ROWS * CELL_SIZE;
  const mats = createMansionMaterials(quality);

  mats.floorMat.map.repeat.set(GRID_COLS, GRID_ROWS);
  if (mats.floorMat.bumpMap) mats.floorMat.bumpMap.repeat.set(GRID_COLS, GRID_ROWS);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), mats.floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), mats.ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  scene.add(ceiling);

  const wallGeo = new THREE.BoxGeometry(CELL_SIZE, wallH, CELL_SIZE);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4b2c19, roughness: 0.75 });

  const doors = new Map();
  const interactables = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = MANSION_GRID[r][c];
      const pos = cellToWorld(c, r);

      if (ch === '#') {
        const wall = new THREE.Mesh(wallGeo, mats.wallMat);
        wall.position.set(pos.x, wallH / 2, pos.z);
        wall.receiveShadow = true;
        scene.add(wall);
      } else if (ch === 'D') {
        // Wooden Door Frame
        const frameGroup = new THREE.Group();
        frameGroup.position.set(pos.x, 0, pos.z);
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, wallH, 0.28), mats.darkWoodMat);
        postL.position.set(-CELL_SIZE / 2 + 0.07, wallH / 2, 0);
        const postR = postL.clone();
        postR.position.x = CELL_SIZE / 2 - 0.07;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE, 0.32, 0.28), mats.darkWoodMat);
        lintel.position.set(0, wallH - 0.16, 0);
        frameGroup.add(postL, postR, lintel);
        scene.add(frameGroup);

        const pivot = new THREE.Group();
        pivot.position.set(pos.x - CELL_SIZE / 2 + 0.12, 0, pos.z);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.88, wallH * 0.88, 0.14), doorMat);
        panel.position.set(CELL_SIZE * 0.44, wallH * 0.44, 0);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mats.brassMat);
        knob.position.set(CELL_SIZE * 0.78, 1.08, 0.09);
        const doorId = `${c},${r}`;
        panel.userData = { kind: 'door', doorId, label: 'Door' };
        pivot.add(panel, knob);
        scene.add(pivot);
        doors.set(doorId, pivot);
        interactables.push(panel);
      } else if (ch === 'B') {
        scene.add(makeBed(mats, pos, interactables));
      } else if (ch === 'W') {
        scene.add(makeWardrobe(mats, pos, interactables));
      } else if (ch === 'C') {
        scene.add(makeCurtain(mats, pos, interactables));
      }
    }
  }

  // Architectural Dressing: Chandelier, Piano, Bookshelves, Paintings, Stairs
  const hallCenter = cellToWorld(10, 9);
  scene.add(makeChandelier(mats, hallCenter.x, hallCenter.z));

  const pianoPos = cellToWorld(15, 13);
  scene.add(makeGrandPiano(mats, pianoPos.x, pianoPos.z));

  const libShelfPos = cellToWorld(6, 5);
  scene.add(makeBookshelf(mats, libShelfPos.x, libShelfPos.z - 0.85, 0));
  const libShelf2 = cellToWorld(2, 5);
  scene.add(makeBookshelf(mats, libShelf2.x, libShelf2.z - 0.85, 0));

  const paint1 = cellToWorld(9, 10);
  scene.add(makePainting(mats, paint1.x - 1.1, paint1.z, Math.PI / 2));

  // Attic & Basement Stair Cues
  const atticStairPos = cellToWorld(10, 3);
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.35), mats.darkWoodMat);
    step.position.set(atticStairPos.x, 0.08 + s * 0.14, atticStairPos.z + 0.6 - s * 0.3);
    scene.add(step);
  }

  // Ceiling Timber Beams across the Mansion
  for (let r = 2; r < GRID_ROWS - 1; r += 3) {
    const bp = cellToWorld(Math.floor(GRID_COLS / 2), r);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(worldW - 2, 0.22, 0.26), mats.darkWoodMat);
    beam.position.set(0, wallH - 0.11, bp.z);
    scene.add(beam);
  }

  // Woven Rugs in Bedrooms & Grand Hallway
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x581c2e, roughness: 0.95 });
  for (const [rc, rr, rw, rd] of [[2, 2, 2.8, 3.2], [18, 2, 2.8, 3.2], [10, 9, 4.2, 3.2]]) {
    const rp = cellToWorld(rc, rr);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.02, rd), rugMat);
    rug.position.set(rp.x, 0.01, rp.z);
    scene.add(rug);
  }

  // Kitchen Table & Chairs (17, 7)
  const kPos = cellToWorld(17, 7);
  const kTable = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.0), mats.darkWoodMat);
  kTable.position.set(kPos.x, 0.78, kPos.z);
  scene.add(kTable);
  for (const [lx, lz] of [[-0.65, -0.4], [0.65, -0.4], [-0.65, 0.4], [0.65, 0.4]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 6), mats.darkWoodMat);
    leg.position.set(kPos.x + lx, 0.38, kPos.z + lz);
    scene.add(leg);
  }

  // Chapel Wooden Pews (15, 14) & (17, 14)
  for (const [pc, pr] of [[15, 14], [17, 14]]) {
    const pp = cellToWorld(pc, pr);
    const pew = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.45), mats.darkWoodMat);
    pew.position.set(pp.x, 0.28, pp.z);
    scene.add(pew);
  }

  // Greenhouse Potted Plants (1, 13) & (5, 13)
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
  const potMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 });
  for (const [gc, gr] of [[1, 13], [5, 13]]) {
    const gp = cellToWorld(gc, gr);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 8), potMat);
    pot.position.set(gp.x, 0.18, gp.z);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), leafMat);
    bush.position.set(gp.x, 0.58, gp.z);
    scene.add(pot, bush);
  }

  // Warm flickering sconce lights + visible brass candle fixtures
  const sconces = [];
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (const [c, r, color, intensity] of [
    [2, 2, 0xffb074, 14.0],
    [18, 2, 0xf9a8d4, 14.0],
    [10, 2, 0xfde047, 15.0],
    [3, 6, 0xffb074, 13.0],
    [17, 6, 0xffb074, 13.0],
    [10, 9, 0x93c5fd, 16.0], // Cold blue moonlight in Grand Hallway
    [3, 13, 0x6ee7b7, 12.5],
    [17, 13, 0xfca5a5, 13.0],
  ]) {
    const p = cellToWorld(c, r);
    const pt = new THREE.PointLight(color, intensity, 16, 1.25);
    pt.position.set(p.x, 2.55, p.z);
    scene.add(pt);
    sconces.push(pt);

    const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.18, 8), mats.brassMat);
    fixture.position.set(p.x, 2.65, p.z);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), candleFlameMat);
    flame.position.set(p.x, 2.78, p.z);
    scene.add(fixture, flame);
  }

  // Broken Moonlit Window + Cold Blue Volumetric Light Shaft in Grand Hallway
  const moonPos = cellToWorld(10, 17);
  const moonWin = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.1),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.55 })
  );
  moonWin.position.set(moonPos.x, 1.9, moonPos.z + 1.12);
  moonWin.rotation.y = Math.PI;
  scene.add(moonWin);

  const shaft = new THREE.Mesh(
    new THREE.ConeGeometry(1.8, 5.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shaft.position.set(moonPos.x, 1.35, moonPos.z - 0.8);
  shaft.rotation.x = Math.PI * 0.36;
  scene.add(shaft);

  // Floating Dust Particles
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
    new THREE.PointsMaterial({ color: 0xfde68a, size: 0.045, transparent: true, opacity: 0.4 })
  );
  scene.add(dustPoints);

  // Item meshes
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
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    mesh.position.y = 0.6;
    mesh.userData = { kind: 'item', itemId: id, label };
    scene.add(mesh);
    itemMeshes.set(id, mesh);
    interactables.push(mesh);
  }

  // Co-op Puzzle 1: Greenhouse Dual Pressure Plates
  const plateMeshes = [];
  for (const [col, row] of [[2, 13], [4, 13]]) {
    const p = cellToWorld(col, row);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.74, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x10b981, emissiveIntensity: 0.6 })
    );
    plate.position.set(p.x, 0.04, p.z);
    scene.add(plate);
    plateMeshes.push(plate);
  }

  // Co-op Puzzle 2: Hidden Lantern Code Wall Sign in Library (1,6)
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
    new THREE.PlaneGeometry(1.5, 0.75),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0.06 })
  );
  const libPos = cellToWorld(1, 6);
  librarySign.position.set(libPos.x - 1.05, 1.7, libPos.z);
  librarySign.rotation.y = Math.PI / 2;
  scene.add(librarySign);

  // Chapel Keypad
  const keypadPos = cellToWorld(18, 13);
  const keypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.65, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x38bdf8, emissiveIntensity: 0.65 })
  );
  keypad.position.set(keypadPos.x, 1.35, keypadPos.z);
  keypad.userData = { kind: 'keypad', label: 'Chapel Code Lock' };
  scene.add(keypad);
  interactables.push(keypad);

  // Final Attic Altar
  const altarPos = cellToWorld(10, 2);
  const altar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.9, 1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x4c1d24, emissive: 0xf472b6, emissiveIntensity: 0.65 })
  );
  altar.position.set(altarPos.x, 0.5, altarPos.z);
  altar.userData = { kind: 'altar', label: 'Attic Altar (Free The Waiting One)' };
  scene.add(altar);
  interactables.push(altar);

  // 4 Memory Fragment Hearts
  const memoryMeshes = new Map();
  for (const [id, col, row, label] of [
    ['first_message', 2, 1, 'Memory: The First Message'],
    ['first_call', 5, 6, 'Memory: The First Call'],
    ['first_gift', 18, 6, 'Memory: The First Gift'],
    ['anniversary', 3, 14, 'Memory: One-Year Anniversary'],
  ]) {
    const p = cellToWorld(col, row);
    const heart = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25, 1),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xf472b6, emissiveIntensity: 1.1 })
    );
    heart.position.set(p.x, 1.15, p.z);
    heart.userData = { kind: 'memory', fragmentId: id, label };
    scene.add(heart);
    memoryMeshes.set(id, heart);
    interactables.push(heart);
  }

  // 2 Story Diary Notes
  for (const [id, col, row, label] of [
    ['note_1', 3, 2, 'Torn Diary Page'],
    ['note_2', 16, 13, 'Unfinished Vows'],
  ]) {
    const p = cellToWorld(col, row);
    const note = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.04, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.4 })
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
    new THREE.ConeGeometry(0.45, 1.65, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a1620, roughness: 0.9 })
  );
  gown.position.y = 0.82;

  const veil = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.9, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
  );
  veil.position.set(0, 1.48, -0.05);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
  );
  head.position.y = 1.7;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a4a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
  eyeL.position.set(-0.07, 1.72, 0.18);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.07;

  const aura = new THREE.PointLight(0xf43f5e, 6.0, 8, 1.5);
  aura.position.y = 1.5;

  group.add(gown, veil, head, eyeL, eyeR, aura);
  return group;
}

export function buildPartnerMesh() {
  const group = new THREE.Group();

  const coat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 1.38, 12),
    new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.75 })
  );
  coat.position.y = 0.72;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 })
  );
  head.position.y = 1.58;

  // Handheld glowing lantern
  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 1.5 })
  );
  lanternBody.position.set(0.32, 1.05, 0.28);

  const partnerLight = new THREE.PointLight(0xfbbf24, 8.5, 11, 1.4);
  partnerLight.position.set(0.32, 1.15, 0.28);

  // Floating Name Tag Sprite
  const tagCanvas = document.createElement('canvas');
  tagCanvas.width = 256;
  tagCanvas.height = 64;
  const tagTex = new THREE.CanvasTexture(tagCanvas);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, transparent: true }));
  nameSprite.position.y = 2.05;
  nameSprite.scale.set(1.2, 0.3, 1);

  const setPartnerName = (name) => {
    const ctx = tagCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(15, 10, 20, 0.65)';
    ctx.fillRect(16, 10, 224, 44);
    ctx.fillStyle = '#fbcfe8';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`♥ ${name}`, 128, 41);
    tagTex.needsUpdate = true;
  };

  group.add(coat, head, lanternBody, partnerLight, nameSprite);
  return { group, partnerLight, setPartnerName };
}
