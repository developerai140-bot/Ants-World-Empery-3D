import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextureSet {
  soilColor: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  soilRoughness: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  rockColor: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softCloud: THREE.CanvasTexture;
  pheromoneRing: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  opts: { srgb?: boolean; repeat?: number; maxAniso?: number; clamp?: boolean },
): THREE.CanvasTexture {
  tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (opts.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    const rep = opts.repeat ?? 1;
    tex.repeat.set(rep, rep);
  }
  tex.anisotropy = opts.maxAniso ?? 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  // 1. Rich soil / loam micro-detail albedo + bump + roughness (blended with vertex colors!)
  const [soilC, sCtx] = makeCanvas(512);
  const [soilB, sbCtx] = makeCanvas(512);
  const [soilR, srCtx] = makeCanvas(512);
  const rng = mulberry32(101);

  sCtx.fillStyle = '#9c9282';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#787878';
  sbCtx.fillRect(0, 0, 512, 512);
  srCtx.fillStyle = '#e0e0e0';
  srCtx.fillRect(0, 0, 512, 512);

  // Rich organic soil & moss mottling
  for (let i = 0; i < 820; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 5 + rng() * 26;
    const v = 95 + Math.floor(rng() * 115);
    const tint = Math.floor(rng() * 22);
    sCtx.fillStyle = `rgba(${v}, ${v - tint * 0.65}, ${v - tint * 1.15}, 0.22)`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();

    const bv = 40 + Math.floor(rng() * 175);
    sbCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    sbCtx.beginPath();
    sbCtx.arc(x, y, r * 0.78, 0, Math.PI * 2);
    sbCtx.fill();

    const rv = 155 + Math.floor(rng() * 95);
    srCtx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    srCtx.beginPath();
    srCtx.arc(x, y, r, 0, Math.PI * 2);
    srCtx.fill();
  }

  // Fine sand grains, humus specks & micro pebbles for realism at macro ant zoom
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const sz = 0.8 + rng() * 2.8;
    const shade = 55 + Math.floor(rng() * 165);
    sCtx.fillStyle = `rgba(${shade}, ${shade - 5}, ${shade - 12}, ${0.28 + rng() * 0.42})`;
    sCtx.fillRect(x, y, sz, sz);

    const bShade = rng() > 0.5 ? 240 : 25;
    sbCtx.fillStyle = `rgba(${bShade},${bShade},${bShade},0.48)`;
    sbCtx.fillRect(x, y, sz, sz);
  }

  // Tiny grass blade / pine needle flecks
  for (let i = 0; i < 720; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 5 + rng() * 13;
    const ang = rng() * Math.PI * 2;
    sCtx.strokeStyle = `rgba(${78 + Math.floor(rng() * 68)}, ${82 + Math.floor(rng() * 62)}, 52, 0.36)`;
    sCtx.lineWidth = 1.1;
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    sCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    sCtx.stroke();
  }

  // 2. Pine & Oak Bark
  const [barkC, bCtx] = makeCanvas(256);
  const [barkB, bbCtx] = makeCanvas(256);
  const brng = mulberry32(202);
  bCtx.fillStyle = '#4b3626';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#707070';
  bbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 220; i++) {
    const x = brng() * 256;
    const w = 2 + brng() * 7;
    const dark = brng() > 0.45;
    bCtx.fillStyle = dark ? 'rgba(34,22,14,0.55)' : 'rgba(116,85,60,0.42)';
    bCtx.fillRect(x, 0, w, 256);
    bbCtx.fillStyle = dark ? 'rgba(28,28,28,0.65)' : 'rgba(215,215,215,0.52)';
    bbCtx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 180; i++) {
    const x = brng() * 256;
    const y = brng() * 256;
    bCtx.fillStyle = 'rgba(24,15,9,0.4)';
    bCtx.fillRect(x, y, 2 + brng() * 14, 1 + brng() * 3);
    bbCtx.fillStyle = 'rgba(20,20,20,0.5)';
    bbCtx.fillRect(x, y, 2 + brng() * 14, 1 + brng() * 3);
  }

  // 3. Mossy Granite Rock
  const [rockC, rCtx] = makeCanvas(256);
  const [rockB, rbCtx] = makeCanvas(256);
  const rrng = mulberry32(303);
  rCtx.fillStyle = '#7c7872';
  rCtx.fillRect(0, 0, 256, 256);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = rrng() * 256;
    const y = rrng() * 256;
    const r = 2 + rrng() * 16;
    const g = 90 + Math.floor(rrng() * 85);
    const moss = rrng() > 0.9;
    rCtx.fillStyle = moss
      ? `rgba(82, 102, 62, 0.25)`
      : `rgba(${g}, ${g - 2}, ${g - 6}, 0.22)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
    rbCtx.fillStyle = `rgba(${g},${g},${g},0.28)`;
    rbCtx.beginPath();
    rbCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    rbCtx.fill();
  }

  // 4. Water Ripple Tile
  const [waterC, wCtx] = makeCanvas(256);
  const wrng = mulberry32(404);
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = wrng() * 256;
    const y = wrng() * 256;
    const rx = 14 + wrng() * 34;
    const ry = 4 + wrng() * 10;
    const grad = wCtx.createRadialGradient(x, y, 0, x, y, rx);
    grad.addColorStop(0, wrng() > 0.5 ? 'rgba(230,230,230,0.22)' : 'rgba(40,40,40,0.22)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    wCtx.save();
    wCtx.translate(x, y);
    wCtx.scale(1, ry / rx);
    wCtx.fillStyle = grad;
    wCtx.beginPath();
    wCtx.arc(0, 0, rx, 0, Math.PI * 2);
    wCtx.fill();
    wCtx.restore();
  }

  // 5. Soft Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(128);
  const sg = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  sg.addColorStop(0, 'rgba(12, 9, 6, 0.72)');
  sg.addColorStop(0.55, 'rgba(12, 9, 6, 0.34)');
  sg.addColorStop(1, 'rgba(12, 9, 6, 0)');
  shCtx.fillStyle = sg;
  shCtx.fillRect(0, 0, 128, 128);

  // 6. Soft Cloud Puff
  const [clC, clCtx] = makeCanvas(256);
  const cg = clCtx.createRadialGradient(128, 128, 14, 128, 128, 122);
  cg.addColorStop(0, 'rgba(255,255,255,0.92)');
  cg.addColorStop(0.45, 'rgba(255,255,255,0.52)');
  cg.addColorStop(0.8, 'rgba(255,255,255,0.12)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  clCtx.fillStyle = cg;
  clCtx.fillRect(0, 0, 256, 256);

  // 7. Pheromone Beacon Ring
  const [phC, phCtx] = makeCanvas(256);
  phCtx.clearRect(0, 0, 256, 256);
  const pg = phCtx.createRadialGradient(128, 128, 42, 128, 128, 118);
  pg.addColorStop(0, 'rgba(240, 174, 64, 0)');
  pg.addColorStop(0.68, 'rgba(240, 174, 64, 0.25)');
  pg.addColorStop(0.84, 'rgba(255, 204, 96, 0.9)');
  pg.addColorStop(0.92, 'rgba(240, 160, 48, 0.45)');
  pg.addColorStop(1, 'rgba(240, 160, 48, 0)');
  phCtx.fillStyle = pg;
  phCtx.fillRect(0, 0, 256, 256);

  const soilColor = configureTexture(new THREE.CanvasTexture(soilC), { srgb: true, repeat: 28, maxAniso });
  const soilBump = configureTexture(new THREE.CanvasTexture(soilB), { repeat: 28, maxAniso });
  const soilRoughness = configureTexture(new THREE.CanvasTexture(soilR), { repeat: 28, maxAniso });
  const barkColor = configureTexture(new THREE.CanvasTexture(barkC), { srgb: true, repeat: 2, maxAniso });
  const barkBump = configureTexture(new THREE.CanvasTexture(barkB), { repeat: 2, maxAniso });
  const rockColor = configureTexture(new THREE.CanvasTexture(rockC), { srgb: true, repeat: 2, maxAniso });
  const rockBump = configureTexture(new THREE.CanvasTexture(rockB), { repeat: 2, maxAniso });
  const waterRipple = configureTexture(new THREE.CanvasTexture(waterC), { repeat: 6, maxAniso });
  const contactShadow = configureTexture(new THREE.CanvasTexture(shC), { srgb: true, clamp: true, maxAniso: 1 });
  const softCloud = configureTexture(new THREE.CanvasTexture(clC), { srgb: true, clamp: true, maxAniso: 1 });
  const pheromoneRing = configureTexture(new THREE.CanvasTexture(phC), { srgb: true, clamp: true, maxAniso: 1 });

  return {
    soilColor,
    soilBump,
    soilRoughness,
    barkColor,
    barkBump,
    rockColor,
    rockBump,
    waterRipple,
    contactShadow,
    softCloud,
    pheromoneRing,
    dispose: () => {
      soilColor.dispose();
      soilBump.dispose();
      soilRoughness.dispose();
      barkColor.dispose();
      barkBump.dispose();
      rockColor.dispose();
      rockBump.dispose();
      waterRipple.dispose();
      contactShadow.dispose();
      softCloud.dispose();
      pheromoneRing.dispose();
    },
  };
}
