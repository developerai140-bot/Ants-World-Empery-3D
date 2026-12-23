import * as THREE from 'three';
import type { AntRole, BuildingType, EnemyType, ResourceType } from './types';
import type { ProceduralTextureSet } from './textures';

export interface AntRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Group[];
  antennaL: THREE.Group;
  antennaR: THREE.Group;
  mandibleL: THREE.Mesh;
  mandibleR: THREE.Mesh;
  carrySocket: THREE.Group;
  carriedMesh: THREE.Mesh | null;
  gaster: THREE.Mesh;
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Group[];
  telegraphRing: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

export interface SharedMaterials {
  chitinQueen: THREE.MeshPhysicalMaterial;
  chitinWorker: THREE.MeshPhysicalMaterial;
  chitinSoldier: THREE.MeshPhysicalMaterial;
  chitinDark: THREE.MeshStandardMaterial;
  eyeBlack: THREE.MeshStandardMaterial;
  earthMound: THREE.MeshStandardMaterial;
  earthDark: THREE.MeshStandardMaterial;
  earthWet: THREE.MeshStandardMaterial;
  twig: THREE.MeshStandardMaterial;
  pebble: THREE.MeshStandardMaterial;
  leafGreen: THREE.MeshStandardMaterial;
  leafBright: THREE.MeshStandardMaterial;
  pineNeedle: THREE.MeshStandardMaterial;
  oakCanopy: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  amberResin: THREE.MeshPhysicalMaterial;
  acornNut: THREE.MeshStandardMaterial;
  acornCap: THREE.MeshStandardMaterial;
  clayChunk: THREE.MeshStandardMaterial;
  fungusCap: THREE.MeshStandardMaterial;
  fungusStem: THREE.MeshStandardMaterial;
  shadowDisc: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextureSet, isSoftwareGl: boolean): SharedMaterials {
  const chitinQueen = new THREE.MeshPhysicalMaterial({
    color: 0x8a2c12,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
  const chitinWorker = new THREE.MeshPhysicalMaterial({
    color: 0x451f10,
    roughness: 0.34,
    metalness: 0.1,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
  });
  const chitinSoldier = new THREE.MeshPhysicalMaterial({
    color: 0x6b1e14,
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.2,
  });
  const chitinDark = new THREE.MeshStandardMaterial({
    color: 0x1e130c,
    roughness: 0.58,
    metalness: 0.08,
  });
  const eyeBlack = new THREE.MeshStandardMaterial({
    color: 0x0a0909,
    roughness: 0.12,
    metalness: 0.25,
  });
  const earthMound = new THREE.MeshStandardMaterial({
    color: 0x6e4c30,
    map: tex.soilColor,
    bumpMap: tex.soilBump,
    bumpScale: 0.34,
    roughnessMap: tex.soilRoughness,
    roughness: 0.94,
    metalness: 0.0,
  });
  const earthDark = new THREE.MeshStandardMaterial({
    color: 0x261a10,
    bumpMap: tex.soilBump,
    bumpScale: 0.2,
    roughness: 0.98,
    metalness: 0.0,
  });
  const earthWet = new THREE.MeshStandardMaterial({
    color: 0x523924,
    bumpMap: tex.soilBump,
    bumpScale: 0.22,
    roughness: 0.62,
    metalness: 0.03,
  });
  const twig = new THREE.MeshStandardMaterial({
    color: 0x5a3b22,
    map: tex.barkColor,
    bumpMap: tex.barkBump,
    bumpScale: 0.16,
    roughness: 0.9,
  });
  const pebble = new THREE.MeshStandardMaterial({
    color: 0x9b968c,
    map: tex.rockColor,
    bumpMap: tex.rockBump,
    bumpScale: 0.18,
    roughness: 0.84,
    metalness: 0.03,
  });
  const leafGreen = new THREE.MeshStandardMaterial({
    color: 0x2f5e20,
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const leafBright = new THREE.MeshStandardMaterial({
    color: 0x54852c,
    roughness: 0.52,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const pineNeedle = new THREE.MeshStandardMaterial({
    color: 0x1d3b22,
    roughness: 0.82,
    metalness: 0.0,
  });
  const oakCanopy = new THREE.MeshStandardMaterial({
    color: 0x335921,
    roughness: 0.78,
    metalness: 0.0,
  });
  const bark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.barkColor,
    bumpMap: tex.barkBump,
    bumpScale: 0.18,
    roughness: 0.9,
  });
  const amberResin = new THREE.MeshPhysicalMaterial({
    color: 0xf09b28,
    emissive: 0x5c2c04,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.88 : 0.96,
    thickness: 0.6,
    ior: 1.54,
    clearcoat: 1.0,
  });
  const acornNut = new THREE.MeshStandardMaterial({
    color: 0xa4652f,
    roughness: 0.44,
    metalness: 0.06,
  });
  const acornCap = new THREE.MeshStandardMaterial({
    color: 0x4f351e,
    bumpMap: tex.barkBump,
    bumpScale: 0.1,
    roughness: 0.9,
  });
  const clayChunk = new THREE.MeshStandardMaterial({
    color: 0xb97b56,
    map: tex.rockColor,
    bumpMap: tex.soilBump,
    bumpScale: 0.18,
    roughness: 0.86,
  });
  const fungusCap = new THREE.MeshStandardMaterial({
    color: 0xd9cdb2,
    emissive: 0x284d2a,
    emissiveIntensity: 0.28,
    roughness: 0.42,
  });
  const fungusStem = new THREE.MeshStandardMaterial({
    color: 0xbca98e,
    roughness: 0.78,
  });
  const shadowDisc = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });

  const all = [
    chitinQueen,
    chitinWorker,
    chitinSoldier,
    chitinDark,
    eyeBlack,
    earthMound,
    earthDark,
    earthWet,
    twig,
    pebble,
    leafGreen,
    leafBright,
    pineNeedle,
    oakCanopy,
    bark,
    amberResin,
    acornNut,
    acornCap,
    clayChunk,
    fungusCap,
    fungusStem,
    shadowDisc,
  ];

  return {
    chitinQueen,
    chitinWorker,
    chitinSoldier,
    chitinDark,
    eyeBlack,
    earthMound,
    earthDark,
    earthWet,
    twig,
    pebble,
    leafGreen,
    leafBright,
    pineNeedle,
    oakCanopy,
    bark,
    amberResin,
    acornNut,
    acornCap,
    clayChunk,
    fungusCap,
    fungusStem,
    shadowDisc,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

// Reusable shared geometries for ants & pickups
const _antHeadGeo = new THREE.SphereGeometry(0.16, 12, 10);
const _antThoraxGeo = new THREE.CapsuleGeometry(0.1, 0.22, 6, 10);
const _antPetioleGeo = new THREE.SphereGeometry(0.06, 8, 8);
const _antGasterGeo = new THREE.SphereGeometry(0.22, 14, 12);
const _antEyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
const _antLegSegGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.28, 6);
const _antTibiaGeo = new THREE.CylinderGeometry(0.014, 0.008, 0.34, 6);
const _antMandibleGeo = new THREE.ConeGeometry(0.036, 0.16, 5);
const _shadowPlaneGeo = new THREE.PlaneGeometry(1, 1);
_shadowPlaneGeo.rotateX(-Math.PI / 2);

/**
 * Multi-part anatomical 3D ant model pivoted at bottom-center.
 */
export function createAntMesh(role: AntRole, mats: SharedMaterials): AntRig {
  const scale = role === 'queen' ? 1.55 : role === 'soldier' ? 1.25 : 0.96;
  const mat =
    role === 'queen' ? mats.chitinQueen : role === 'soldier' ? mats.chitinSoldier : mats.chitinWorker;

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.28 * scale;
  body.scale.setScalar(scale);
  root.add(body);

  // Soft contact shadow directly on the ground
  const sh = new THREE.Mesh(_shadowPlaneGeo, mats.shadowDisc);
  sh.scale.set(0.95 * scale, 1, 1.35 * scale);
  sh.position.y = 0.03;
  root.add(sh);

  // Thorax
  const thorax = new THREE.Mesh(_antThoraxGeo, mat);
  thorax.rotation.x = Math.PI / 2;
  thorax.scale.set(0.92, 1.0, 0.85);
  thorax.castShadow = true;
  body.add(thorax);

  // Petiole node (waist)
  const petiole = new THREE.Mesh(_antPetioleGeo, mats.chitinDark);
  petiole.position.set(0, 0.01, -0.2);
  body.add(petiole);

  // Gaster (abdomen)
  const gaster = new THREE.Mesh(_antGasterGeo, mat);
  gaster.position.set(0, 0.06, -0.45);
  gaster.scale.set(role === 'queen' ? 1.15 : 0.95, 0.92, role === 'queen' ? 1.48 : 1.28);
  gaster.rotation.x = -0.18;
  gaster.castShadow = true;
  body.add(gaster);

  // Subtle gold/amber stripe bands on queen abdomen for instant hero silhouette read
  if (role === 'queen') {
    const bandGeo = new THREE.TorusGeometry(0.19, 0.018, 6, 16);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xe6a642,
      roughness: 0.28,
      metalness: 0.45,
    });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.set(0, 0.07, -0.42);
    band.rotation.x = 0.2;
    body.add(band);
  }

  // Head
  const headSize = role === 'soldier' ? 1.26 : role === 'queen' ? 1.12 : 1.0;
  const head = new THREE.Mesh(_antHeadGeo, mat);
  head.position.set(0, 0.06, 0.28);
  head.scale.set(0.96 * headSize, 0.84 * headSize, 1.05 * headSize);
  head.castShadow = true;
  body.add(head);

  // Compound Eyes
  const eyeL = new THREE.Mesh(_antEyeGeo, mats.eyeBlack);
  eyeL.position.set(-0.11 * headSize, 0.09, 0.34);
  const eyeR = new THREE.Mesh(_antEyeGeo, mats.eyeBlack);
  eyeR.position.set(0.11 * headSize, 0.09, 0.34);
  body.add(eyeL, eyeR);

  // Mandibles
  const mSize = role === 'soldier' ? 1.65 : role === 'queen' ? 1.2 : 1.0;
  const mandibleL = new THREE.Mesh(_antMandibleGeo, mats.chitinDark);
  mandibleL.position.set(-0.07 * headSize, 0.0, 0.45);
  mandibleL.rotation.set(Math.PI / 2, 0, -0.35);
  mandibleL.scale.setScalar(mSize);
  const mandibleR = new THREE.Mesh(_antMandibleGeo, mats.chitinDark);
  mandibleR.position.set(0.07 * headSize, 0.0, 0.45);
  mandibleR.rotation.set(Math.PI / 2, 0, 0.35);
  mandibleR.scale.setScalar(mSize);
  body.add(mandibleL, mandibleR);

  // Elbowed Antennae
  const makeAntenna = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.07 * headSize, 0.12, 0.39);
    const scape = new THREE.Mesh(_antLegSegGeo, mats.chitinDark);
    scape.scale.set(0.65, 0.65, 0.65);
    scape.position.set(side * 0.05, 0.06, 0.06);
    scape.rotation.set(0.75, 0, -side * 0.45);
    const funiculus = new THREE.Mesh(_antTibiaGeo, mats.chitinDark);
    funiculus.scale.set(0.55, 0.55, 0.55);
    funiculus.position.set(side * 0.11, 0.12, 0.18);
    funiculus.rotation.set(1.25, 0, -side * 0.15);
    g.add(scape, funiculus);
    return g;
  };
  const antennaL = makeAntenna(-1);
  const antennaR = makeAntenna(1);
  body.add(antennaL, antennaR);

  // 6 Articulated Legs
  const legs: THREE.Group[] = [];
  const zOffsets = [0.13, 0.0, -0.13];
  const splayAngles = [0.45, 0.0, -0.45];
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.08, -0.02, zOffsets[i]);
      hip.rotation.y = side * splayAngles[i];

      const femur = new THREE.Mesh(_antLegSegGeo, mats.chitinDark);
      femur.position.set(side * 0.12, 0.04, 0);
      femur.rotation.z = side * -1.18;
      hip.add(femur);

      const tibia = new THREE.Mesh(_antTibiaGeo, mats.chitinDark);
      tibia.position.set(side * 0.27, -0.11, 0);
      tibia.rotation.z = side * -0.35;
      hip.add(tibia);

      body.add(hip);
      legs.push(hip);
    }
  }

  // Carry socket in front of mandibles
  const carrySocket = new THREE.Group();
  carrySocket.position.set(0, 0.06, 0.56);
  body.add(carrySocket);

  return {
    root,
    body,
    legs,
    antennaL,
    antennaR,
    mandibleL,
    mandibleR,
    carrySocket,
    carriedMesh: null,
    gaster,
  };
}

export function setAntCarriedItem(rig: AntRig, type: ResourceType | null, mats: SharedMaterials): void {
  if (rig.carriedMesh) {
    rig.carrySocket.remove(rig.carriedMesh);
    rig.carriedMesh = null;
  }
  if (!type) return;

  let geo: THREE.BufferGeometry;
  let mat: THREE.Material;
  if (type === 'food') {
    geo = new THREE.SphereGeometry(0.11, 8, 8);
    mat = mats.acornNut;
  } else if (type === 'leaf') {
    geo = new THREE.BoxGeometry(0.24, 0.03, 0.18);
    mat = mats.leafBright;
  } else if (type === 'resin') {
    geo = new THREE.OctahedronGeometry(0.11, 0);
    mat = mats.amberResin;
  } else {
    geo = new THREE.DodecahedronGeometry(0.11, 0);
    mat = mats.clayChunk;
  }
  const mesh = new THREE.Mesh(geo, mat);
  rig.carrySocket.add(mesh);
  rig.carriedMesh = mesh;
}

/**
 * Grand central anthill mound — tall organic landmark visible from spawn.
 */
export function createAnthillMound(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Soft dark ambient occlusion ring blending mound base organically into clearing
  const baseAo = new THREE.Mesh(_shadowPlaneGeo, mats.shadowDisc);
  baseAo.scale.set(17.5, 1, 17.5);
  baseAo.position.y = 0.06;
  g.add(baseAo);

  // Sculpted organic vertex-displaced earthen dome (no smooth plastic torus/cone!)
  const moundGeo = new THREE.SphereGeometry(7.2, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = moundGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);

    // Flatten slightly into realistic broad forest ant mound silhouette
    const slope = Math.max(0, 1 - r / 7.2);
    y = Math.pow(slope, 0.78) * 3.85;

    // Subtle organic crater dimple at peak
    if (r < 2.2) {
      const dimple = Math.cos((r / 2.2) * (Math.PI / 2));
      y -= dimple * 1.15;
    }

    // Natural soil bumps, lumps & radial ridges
    const lump =
      Math.sin(x * 0.9 + z * 0.7) * 0.19 +
      Math.cos(x * 1.8 - z * 1.5) * 0.11 +
      Math.sin(ang * 7 + r * 1.1) * 0.09 * Math.min(1, r / 3.5);
    y = Math.max(0, y + lump * Math.min(1, r / 1.5));

    // Gentle radial asymmetry so silhouette never looks machine-lathed
    const radScale = 1.0 + Math.sin(ang * 3 + 0.6) * 0.09 + Math.cos(ang * 5 - 0.3) * 0.05;
    x *= radScale;
    z *= radScale;

    pos.setXYZ(i, x, y, z);

    // Vertex shading: rich dark humus inside crater & base, warm ochre-brown on sun-baked flanks
    const craterShade = r < 1.8 ? 0.32 : 1.0;
    const heightLight = 0.72 + Math.min(0.45, y * 0.12);
    const noiseShade = 0.9 + Math.sin(x * 2.1 + z * 1.9) * 0.1;
    const factor = craterShade * heightLight * noiseShade;
    cols[i * 3] = 0.48 * factor;
    cols[i * 3 + 1] = 0.33 * factor;
    cols[i * 3 + 2] = 0.21 * factor;
  }
  moundGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  moundGeo.computeVertexNormals();

  const moundMat = mats.earthMound.clone();
  moundMat.color.setHex(0xffffff);
  moundMat.vertexColors = true;
  moundMat.bumpScale = 0.42;
  moundMat.roughness = 0.95;

  const mainDome = new THREE.Mesh(moundGeo, moundMat);
  mainDome.position.y = -0.08;
  mainDome.castShadow = true;
  mainDome.receiveShadow = true;
  g.add(mainDome);

  // Dark inner nest shaft opening deep inside peak crater
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.7, 0.95, 16), mats.earthDark);
  pit.position.y = 2.48;
  g.add(pit);

  // 3 recessed natural side tunnel entrances with excavated soil mounds
  const tunnelAngles = [0.2, 2.35, -2.1];
  for (const ang of tunnelAngles) {
    const rad = 5.4;
    const tx = Math.sin(ang) * rad;
    const tz = Math.cos(ang) * rad;
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0.08, tz);
    tGroup.rotation.y = ang;

    const cave = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), mats.earthDark);
    cave.scale.set(1.05, 0.72, 0.7);
    cave.position.set(0, 0.42, -0.15);
    tGroup.add(cave);

    // Excavated sandy soil lip spilled outside entrance
    for (let k = -2; k <= 2; k++) {
      const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (Math.abs(k) % 2) * 0.16, 0), mats.earthWet);
      clod.position.set(k * 0.45, 0.16 + (k === 0 ? 0.08 : 0), 0.35 + Math.abs(k) * 0.12);
      clod.scale.set(1.3, 0.52, 1.15);
      clod.castShadow = true;
      clod.receiveShadow = true;
      tGroup.add(clod);
    }
    g.add(tGroup);
  }

  // Scattered organic pine twigs & bark chips resting tangentially across mound flanks
  const twigWarmMat = mats.twig.clone();
  twigWarmMat.color.setHex(0x6e4a2c);
  for (let i = 0; i < 38; i++) {
    const ang = (i / 38) * Math.PI * 2 + Math.sin(i * 4.1) * 0.18;
    const rad = 2.4 + ((i * 19) % 100) / 28;
    const slopeH = Math.pow(Math.max(0, 1 - rad / 7.2), 0.78) * 3.72;
    const len = 0.75 + ((i * 13) % 10) * 0.14;
    const tw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.055, len, 5),
      i % 2 === 0 ? twigWarmMat : mats.earthDark,
    );
    tw.position.set(Math.cos(ang) * rad, Math.max(0.18, slopeH + 0.04), Math.sin(ang) * rad);
    tw.rotation.set(
      (Math.sin(i * 3.3) - 0.5) * 1.4,
      ang + (Math.cos(i * 2.1) - 0.5) * 1.8,
      Math.PI / 2 + Math.sin(i * 1.7) * 0.55,
    );
    tw.castShadow = true;
    g.add(tw);
  }

  // Natural excavated dirt clods, mossy pebbles & amber nuggets around perimeter
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2 + 0.1;
    const rad = 5.9 + Math.sin(i * 3.7) * 1.3;
    const isAmber = i % 9 === 0;
    const isMoss = i % 4 === 0;
    const size = isAmber ? 0.34 : 0.28 + (i % 4) * 0.14;
    const p = new THREE.Mesh(
      new THREE.DodecahedronGeometry(size, 0),
      isAmber ? mats.amberResin : isMoss ? mats.leafGreen : i % 2 === 0 ? mats.pebble : mats.earthWet,
    );
    p.position.set(Math.cos(ang) * rad, isMoss ? 0.12 : 0.22, Math.sin(ang) * rad);
    p.scale.set(1.35, isMoss ? 0.38 : 0.62, 1.1);
    p.rotation.set(i * 0.4, ang, i * 0.2);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  }

  // Warm subtle amber glow inside the queen's central shaft
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.38, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe39b38,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 2.94;
  g.add(glowRing);

  return g;
}

/**
 * Buildable composite colony structures pivoted at bottom-center.
 */
export function createBuildingMesh(type: BuildingType, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Contact shadow disc
  const sh = new THREE.Mesh(_shadowPlaneGeo, mats.shadowDisc);
  sh.scale.set(7.6, 1, 7.6);
  sh.position.y = 0.04;
  g.add(sh);

  if (type === 'chamber') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.earthMound);
    dome.scale.set(1, 0.72, 1);
    dome.position.y = -0.1;
    dome.castShadow = true;
    dome.receiveShadow = true;
    g.add(dome);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.3, 8, 16), mats.earthWet);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.65;
    g.add(collar);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.5, 12), mats.earthDark);
    hole.position.y = 1.48;
    g.add(hole);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mats.pebble);
      p.position.set(Math.cos(a) * 2.55, 0.2, Math.sin(a) * 2.55);
      p.scale.set(1.2, 0.65, 1);
      g.add(p);
    }
  } else if (type === 'granary') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.1, 1.3, 18), mats.earthMound);
    base.position.y = 0.6;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.25, 12), mats.twig);
    roof.position.y = 1.8;
    roof.castShadow = true;
    g.add(roof);

    // Stacked golden acorns & resin crates around the granary
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), i % 2 === 0 ? mats.acornNut : mats.amberResin);
      nut.position.set(Math.cos(a) * 2.15, 0.38, Math.sin(a) * 2.15);
      nut.scale.set(1.1, 0.85, 0.9);
      nut.castShadow = true;
      g.add(nut);
    }
  } else if (type === 'nursery') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.82, 10, 20), mats.earthMound);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.55;
    ring.castShadow = true;
    ring.receiveShadow = true;
    g.add(ring);

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.45, 16), mats.earthDark);
    floor.position.y = 0.22;
    g.add(floor);

    // Pale pearlescent brood eggs sheltered inside
    const eggMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4ead4,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.85,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.65 : 1.1;
      const egg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 6, 8), eggMat);
      egg.position.set(Math.cos(a) * rad, 0.58, Math.sin(a) * rad);
      egg.rotation.set(0.5, a, 0.4);
      g.add(egg);
    }
  } else if (type === 'fungus') {
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.72, 18), mats.earthWet);
    bed.position.y = 0.32;
    bed.receiveShadow = true;
    g.add(bed);

    const offsets = [
      [0, 0, 1.15],
      [-1.2, 0.8, 0.82],
      [1.15, 0.65, 0.9],
      [-0.8, -1.1, 0.76],
      [1.0, -0.95, 0.68],
    ];
    for (const [ox, oz, s] of offsets) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.35 * s, 8), mats.fungusStem);
      stem.position.set(ox, 0.6 + 0.62 * s, oz);
      stem.castShadow = true;
      g.add(stem);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.85 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        mats.fungusCap,
      );
      cap.position.set(ox, 0.6 + 1.2 * s, oz);
      cap.scale.set(1.15, 0.62, 1.15);
      cap.castShadow = true;
      g.add(cap);
    }
  } else {
    // Guard mound tower
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.75, 2.8, 14), mats.earthMound);
    tower.position.y = 1.35;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.32, 8, 16), mats.earthWet);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 2.75;
    g.add(crown);

    // Defensive angled thorn stakes around perimeter
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stake = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.65, 6), mats.twig);
      stake.position.set(Math.cos(a) * 2.25, 1.45, Math.sin(a) * 2.25);
      stake.rotation.z = -Math.cos(a) * 0.65;
      stake.rotation.x = Math.sin(a) * 0.65;
      stake.castShadow = true;
      g.add(stake);
    }

    // Amber beacon crystal perched at apex
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.amberResin);
    beacon.position.y = 3.25;
    g.add(beacon);
  }

  return g;
}

/**
 * Rich multi-part resource nodes in the open world.
 */
export function createResourceMesh(type: ResourceType, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  const sh = new THREE.Mesh(_shadowPlaneGeo, mats.shadowDisc);
  sh.scale.set(2.8, 1, 2.8);
  sh.position.y = 0.04;
  g.add(sh);

  if (type === 'food') {
    // Cluster of realistic acorns & golden grain seeds
    const spots = [
      [0, 0, 1.0, 0.2],
      [-0.65, 0.42, 0.78, -0.5],
      [0.62, -0.35, 0.85, 0.8],
    ];
    for (const [ox, oz, s, ry] of spots) {
      const acorn = new THREE.Group();
      acorn.position.set(ox, 0.34 * s, oz);
      acorn.rotation.set(0.35, ry, 0.25);
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 12, 10), mats.acornNut);
      nut.scale.set(0.95, 1.25, 0.95);
      nut.castShadow = true;
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.45 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
        mats.acornCap,
      );
      cap.position.y = 0.14 * s;
      acorn.add(nut, cap);
      g.add(acorn);
    }
  } else if (type === 'leaf') {
    // Lush clover / succulent leaf sprig patch
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 5), mats.leafGreen);
      stem.position.set(Math.cos(a) * 0.25, 0.32, Math.sin(a) * 0.25);
      stem.rotation.z = -Math.cos(a) * 0.35;
      stem.rotation.x = Math.sin(a) * 0.35;
      g.add(stem);

      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), i % 2 === 0 ? mats.leafBright : mats.leafGreen);
      blade.position.set(Math.cos(a) * 0.65, 0.62 + (i % 2) * 0.14, Math.sin(a) * 0.65);
      blade.scale.set(1.35, 0.16, 0.78);
      blade.rotation.y = -a;
      blade.castShadow = true;
      g.add(blade);
    }
  } else if (type === 'resin') {
    // Translucent golden pine amber crystal cluster
    const crystals = [
      [0, 0.65, 0, 0.55, 1.35, 0.1],
      [-0.5, 0.4, 0.35, 0.38, 0.9, -0.35],
      [0.48, 0.36, -0.3, 0.42, 0.82, 0.4],
    ];
    for (const [ox, oy, oz, r, h, rz] of crystals) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mats.amberResin);
      c.position.set(ox, oy, oz);
      c.rotation.z = rz;
      c.castShadow = true;
      g.add(c);
    }
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), mats.twig);
    base.position.y = 0.2;
    base.scale.set(1.35, 0.5, 1.15);
    g.add(base);
  } else {
    // Terracotta clay mound / river stone deposit
    const chunks = [
      [0, 0.42, 0, 0.72],
      [-0.65, 0.28, 0.3, 0.48],
      [0.58, 0.32, 0.38, 0.52],
      [0.15, 0.28, -0.62, 0.46],
    ];
    for (const [ox, oy, oz, r] of chunks) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mats.clayChunk);
      c.position.set(ox, oy, oz);
      c.scale.set(1.15, 0.78, 1.0);
      c.castShadow = true;
      c.receiveShadow = true;
      g.add(c);
    }
  }

  return g;
}

/**
 * 3 distinct roaming wildlife predator archetypes.
 */
export function createEnemyMesh(type: EnemyType, mats: SharedMaterials): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const legs: THREE.Group[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];

  const sh = new THREE.Mesh(_shadowPlaneGeo, mats.shadowDisc);
  sh.scale.set(type === 'spider' ? 3.2 : 2.5, 1, type === 'spider' ? 3.2 : 2.8);
  sh.position.y = 0.04;
  root.add(sh);

  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.45, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe64a35,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.08;
  root.add(telegraphRing);

  if (type === 'beetle') {
    body.position.y = 0.55;
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x1a382c,
      roughness: 0.22,
      metalness: 0.55,
    });
    hitFlashMaterials.push(shellMat);

    const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), shellMat);
    carapace.scale.set(0.95, 0.68, 1.38);
    carapace.castShadow = true;
    body.add(carapace);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mats.chitinDark);
    head.position.set(0, -0.04, 0.95);
    body.add(head);

    // Curved rhino horn
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 6), mats.chitinDark);
    horn.position.set(0, 0.22, 1.32);
    horn.rotation.x = 0.85;
    body.add(horn);

    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.55, -0.1, (i - 1) * 0.45);
        const seg = new THREE.Mesh(_antLegSegGeo, mats.chitinDark);
        seg.scale.set(2.2, 2.1, 2.2);
        seg.position.set(side * 0.35, -0.18, 0);
        seg.rotation.z = side * -0.9;
        leg.add(seg);
        body.add(leg);
        legs.push(leg);
      }
    }
  } else if (type === 'spider') {
    body.position.y = 0.65;
    const furMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c25,
      roughness: 0.82,
      metalness: 0.05,
    });
    hitFlashMaterials.push(furMat);

    const abd = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), furMat);
    abd.position.set(0, 0.08, -0.65);
    abd.scale.set(1.0, 0.86, 1.25);
    abd.castShadow = true;
    body.add(abd);

    const ceph = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), furMat);
    ceph.position.set(0, 0.02, 0.28);
    ceph.castShadow = true;
    body.add(ceph);

    // Subtle warning red-amber eye cluster
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
    for (const ex of [-0.14, -0.05, 0.05, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
      eye.position.set(ex, 0.16, 0.66);
      body.add(eye);
    }

    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.32, 0.0, 0.15 - i * 0.22);
        leg.rotation.y = side * (0.45 - i * 0.32);
        const femur = new THREE.Mesh(_antLegSegGeo, furMat);
        femur.scale.set(1.8, 3.0, 1.8);
        femur.position.set(side * 0.38, 0.24, 0);
        femur.rotation.z = side * -1.05;
        const tibia = new THREE.Mesh(_antTibiaGeo, mats.chitinDark);
        tibia.scale.set(1.6, 3.0, 1.6);
        tibia.position.set(side * 0.88, -0.18, 0);
        tibia.rotation.z = side * -0.28;
        leg.add(femur, tibia);
        body.add(leg);
        legs.push(leg);
      }
    }
  } else {
    // Shield stink bug (toxic area denier)
    body.position.y = 0.52;
    const bugMat = new THREE.MeshStandardMaterial({
      color: 0x455f32,
      roughness: 0.45,
      metalness: 0.18,
    });
    hitFlashMaterials.push(bugMat);

    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.48, 6), bugMat);
    shield.scale.set(1.0, 1.0, 1.25);
    shield.castShadow = true;
    body.add(shield);

    const accent = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0x9be04a,
        emissive: 0x4a7a14,
        emissiveIntensity: 0.4,
        roughness: 0.3,
      }),
    );
    accent.position.set(0, 0.22, -0.45);
    accent.scale.set(1.3, 0.55, 0.9);
    body.add(accent);

    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.52, -0.1, (i - 1) * 0.4);
        const seg = new THREE.Mesh(_antLegSegGeo, mats.chitinDark);
        seg.scale.set(1.6, 2.0, 1.6);
        seg.position.set(side * 0.3, -0.15, 0);
        seg.rotation.z = side * -0.95;
        leg.add(seg);
        body.add(leg);
        legs.push(leg);
      }
    }
  }

  root.add(body);
  return { root, body, legs, telegraphRing, hitFlashMaterials };
}

/**
 * Towering composite pine or oak trees forming natural forest boundaries.
 */
export function createTreeMesh(variant: 'pine' | 'oak', seed: number, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = 0.82 + ((seed * 37) % 100) / 220;

  if (variant === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.85 * s, 9.5 * s, 9), mats.bark);
    trunk.position.y = 4.5 * s;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const tiers = [
      [4.2, 4.4, 3.8],
      [6.2, 3.6, 3.4],
      [8.2, 2.8, 3.0],
      [10.0, 2.0, 2.6],
    ];
    for (const [y, r, h] of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 10), mats.pineNeedle);
      cone.position.y = y * s;
      cone.rotation.y = seed + y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * s, 1.15 * s, 6.2 * s, 9), mats.bark);
    trunk.position.y = 3.0 * s;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const puffs = [
      [0, 7.6, 0, 3.6],
      [-2.1, 6.6, 1.0, 2.4],
      [2.2, 6.8, -0.8, 2.5],
      [0.4, 6.7, 2.0, 2.2],
      [-0.8, 8.9, -0.5, 2.3],
    ];
    for (const [ox, oy, oz, r] of puffs) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r * s, 1), mats.oakCanopy);
      p.position.set(ox * s, oy * s, oz * s);
      p.scale.set(1.15, 0.85, 1.08);
      p.castShadow = true;
      p.receiveShadow = true;
      g.add(p);
    }
  }

  return g;
}

export function createBoulderMesh(scale: number, seed: number, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 1), mats.pebble);
  main.scale.set(1.25, 0.72 + (seed % 3) * 0.1, 1.05);
  main.position.y = scale * 0.36;
  main.rotation.set((seed * 1.1) % 3, (seed * 2.3) % 6, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);
  return g;
}

export function createFernMesh(scale: number, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32 * scale, 1.9 * scale, 4), mats.leafGreen);
    frond.position.set(Math.cos(a) * 0.65 * scale, 0.42 * scale, Math.sin(a) * 0.65 * scale);
    frond.rotation.z = -Math.cos(a) * 1.15;
    frond.rotation.x = Math.sin(a) * 1.15;
    frond.scale.set(1, 1, 0.2);
    g.add(frond);
  }
  return g;
}

export function createFallenLogMesh(mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 8.4, 10), mats.bark);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.52;
  log.castShadow = true;
  log.receiveShadow = true;
  g.add(log);

  // Moss patches & shelf fungi
  for (const x of [-2.2, 0.5, 2.5]) {
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mats.leafGreen);
    moss.position.set(x, 0.98, 0.1);
    moss.scale.set(1.6, 0.35, 0.95);
    g.add(moss);
  }
  return g;
}
