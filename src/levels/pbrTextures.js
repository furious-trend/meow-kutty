import * as THREE from 'three';

function makeTex(size, drawFn, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMansionMaterials(quality = 'med') {
  const size = quality === 'low' ? 256 : 512;

  // 1. Aged Oak Wood Planks (Color + Bump/Roughness)
  const woodColor = makeTex(size, (ctx, s) => {
    ctx.fillStyle = '#523422';
    ctx.fillRect(0, 0, s, s);
    const planks = 8;
    const h = s / planks;
    for (let i = 0; i < planks; i++) {
      const shade = (i % 3 === 0 ? 12 : i % 2 === 0 ? -8 : 0);
      ctx.fillStyle = `rgb(${82 + shade}, ${52 + shade}, ${34 + shade})`;
      ctx.fillRect(0, i * h, s, h - 2);
      // Wood grain streaks
      ctx.fillStyle = 'rgba(28, 16, 9, 0.25)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect((g * 73 + i * 37) % s, i * h + (g * 7) % (h - 4), s * 0.35, 2);
      }
      // Seam
      ctx.fillStyle = '#1f120b';
      ctx.fillRect(0, (i + 1) * h - 2, s, 2);
    }
  }, true);

  const woodBump = makeTex(size, (ctx, s) => {
    ctx.fillStyle = '#999999';
    ctx.fillRect(0, 0, s, s);
    const h = s / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#222222';
      ctx.fillRect(0, (i + 1) * h - 2, s, 2);
    }
  }, false);

  // 2. Damaged Victorian Wallpaper + Dark Wainscoting Baseboard
  const wallColor = makeTex(size, (ctx, s) => {
    ctx.fillStyle = '#4e3944';
    ctx.fillRect(0, 0, s, s);
    // Damask vertical stripes
    ctx.fillStyle = '#3f2d36';
    for (let x = 0; x < s; x += s / 8) {
      ctx.fillRect(x, 0, s / 18, s);
    }
    // Water damage / peeling blotches
    ctx.fillStyle = 'rgba(26, 18, 22, 0.35)';
    ctx.beginPath();
    ctx.arc(s * 0.25, s * 0.32, s * 0.14, 0, Math.PI * 2);
    ctx.arc(s * 0.72, s * 0.55, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    // Dark wood wainscoting + trim rail
    ctx.fillStyle = '#321e16';
    ctx.fillRect(0, s * 0.74, s, s * 0.26);
    ctx.fillStyle = '#523324';
    ctx.fillRect(0, s * 0.72, s, s * 0.03);
  }, true);

  // 3. Stained Plaster Ceiling
  const ceilColor = makeTex(size, (ctx, s) => {
    ctx.fillStyle = '#1e1920';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(10, 8, 12, 0.45)';
    ctx.beginPath();
    ctx.arc(s * 0.4, s * 0.6, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }, true);

  return {
    floorMat: new THREE.MeshStandardMaterial({
      map: woodColor,
      bumpMap: woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.05,
    }),
    wallMat: new THREE.MeshStandardMaterial({
      map: wallColor,
      roughness: 0.88,
      metalness: 0.02,
    }),
    ceilMat: new THREE.MeshStandardMaterial({
      map: ceilColor,
      roughness: 0.94,
    }),
    darkWoodMat: new THREE.MeshStandardMaterial({
      color: 0x3b2316,
      roughness: 0.72,
      metalness: 0.08,
    }),
    brassMat: new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.32,
      metalness: 0.82,
    }),
    fabricMat: new THREE.MeshStandardMaterial({
      color: 0x6b1d2f,
      roughness: 0.92,
    }),
  };
}
