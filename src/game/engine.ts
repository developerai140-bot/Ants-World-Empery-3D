import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AntAudio } from './audio';
import {
  createAnthillMound,
  createAntMesh,
  createBoulderMesh,
  createBuildingMesh,
  createEnemyMesh,
  createFallenLogMesh,
  createFernMesh,
  createResourceMesh,
  createSharedMaterials,
  createTreeMesh,
  setAntCarriedItem,
  type AntRig,
  type EnemyRig,
  type SharedMaterials,
} from './models';
import {
  addResourceClamped,
  canAfford,
  computeColonyTier,
  computePopCap,
  computeScore,
  computeStorageCap,
  computeTemperatureC,
  createInitialResources,
  deductCost,
  formatDayTime,
  isValidSaveData,
  pickNextWeather,
  validateBuildingPlacement,
} from './rules';
import { biomeAt, distanceToStream, groundHeightAt, isWaterAt, terrainNormalAt, trailFactorAt, WATER_LEVEL } from './terrain';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  BUILDING_BLUEPRINTS,
  BUILDING_ORDER,
  NEST_CORE_RADIUS,
  NEST_X,
  NEST_Z,
  SOLDIER_COST,
  WEATHER_PRESETS,
  WORKER_COST,
  WORLD_PLAY_RADIUS,
  WORLD_TOTAL_SIZE,
  type AntRole,
  type BuildingInstance,
  type BuildingType,
  type CameraPreset,
  type EnemyType,
  type GamePhase,
  type HudSnapshot,
  type MinimapEntity,
  type ResourceNodeData,
  type Resources,
  type ResourceType,
  type SaveData,
  type WeatherType,
} from './types';

const SAVE_KEY = 'ant_world_empery_3d_save_v1';

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _dummy = new THREE.Object3D();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface AntActor {
  role: AntRole;
  rig: AntRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  gaitPhase: number;
  carrying: ResourceType | null;
  state: 'idle' | 'seek_resource' | 'return_nest' | 'seek_water' | 'patrol' | 'chase_enemy' | 'shelter';
  targetNodeId: string | null;
  targetEnemyId: string | null;
  homeX: number;
  homeZ: number;
  attackCooldown: number;
  waitTimer: number;
}

interface WorldResourceNode extends ResourceNodeData {
  mesh: THREE.Group;
}

interface WorldBuilding extends BuildingInstance {
  mesh: THREE.Group;
  workTimer: number;
}

interface WorldEnemy {
  id: string;
  type: EnemyType;
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'patrol' | 'chase' | 'windup' | 'recover' | 'ko';
  patrolX: number;
  patrolZ: number;
  stateTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  koTimer: number;
  gaitPhase: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export class AntWorldEngine {
  private container: HTMLElement;
  private onHud: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private skyMat!: THREE.ShaderMaterial;
  private waterMesh!: THREE.Mesh;
  private terrainMat!: THREE.MeshStandardMaterial;
  private cloudGroup!: THREE.Group;
  private grassMesh!: THREE.InstancedMesh;
  private grassCount = 0;
  private grassBaseData: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];

  private rainGeo!: THREE.BufferGeometry;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private readonly rainCount = 650;

  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private readonly maxParticles = 120;

  private textures!: ProceduralTextureSet;
  private mats!: SharedMaterials;
  private audio = new AntAudio();

  private beaconGroup!: THREE.Group;
  private activeBeacon: { x: number; z: number; timer: number } | null = null;
  private buildGhostGroup: THREE.Group | null = null;
  private buildGhostType: BuildingType | null = null;
  private buildGhostMat!: THREE.MeshBasicMaterial;
  private buildGhostRing!: THREE.Mesh;

  private anthillMesh!: THREE.Group;
  private player!: {
    rig: AntRig;
    x: number;
    y: number;
    z: number;
    yaw: number;
    vx: number;
    vz: number;
    gaitPhase: number;
    hp: number;
    maxHp: number;
    stamina: number;
    carrying: ResourceType | null;
    attackCooldown: number;
    hurtFlash: number;
    squashY: number;
  };

  private workers: AntActor[] = [];
  private soldiers: AntActor[] = [];
  private resourceNodes: WorldResourceNode[] = [];
  private buildings: WorldBuilding[] = [];
  private enemies: WorldEnemy[] = [];

  // Game state
  private phase: GamePhase = 'title';
  private resources: Resources = createInitialResources();
  private nestHp = 100;
  private nestMaxHp = 100;
  private dayNumber = 1;
  private dayProgress = 0.22; // Crisp bright morning
  private weather: WeatherType = 'clear';
  private weatherAuto = true;
  private weatherTimer = 42;
  private activeWetness = 0;
  private activeWind = 0.35;
  private activeRain = 0;
  private thunderTimer = 11;
  private lightningFlash = 0;

  private selectedBuild: BuildingType | null = null;
  private buildValid = false;
  private buildReason = '';
  private buildCursorX = 0;
  private buildCursorZ = 14;
  private hasBuildPointer = false;

  private totalGathered = 0;
  private enemiesDefeated = 0;
  private bestScore = 0;
  private playTimeSec = 0;
  private enemySpawnTimer = 24;
  private victoryTriggered = false;
  private saveTimer = 0;
  private toastMsg: string | null = null;
  private toastTimer = 0;
  private nearbyPrompt: string | null = null;

  // Camera rig
  private cameraPreset: CameraPreset = 'follow';
  private camYaw = 0.42;
  private camPitch = 0.36;
  private camDist = 19;
  private targetCamDist = 19;
  private camPos = new THREE.Vector3(16, 7.2, 22);
  private camLook = new THREE.Vector3(0, 2.2, 0);
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private titleTourAngle = 0.5;

  // Input state
  private keys = new Set<string>();
  private pointerDown = false;
  private pointerButton = 0;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private terrainMesh!: THREE.Mesh;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private hudAccum = 0;

  constructor(container: HTMLElement, onHud: (snapshot: HudSnapshot) => void, autostart = false) {
    this.container = container;
    this.onHud = onHud;

    // Detect software WebGL strictly from renderer string (never UA)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.initRendererAndScene();
    this.buildWorld();
    this.initActors();
    this.loadSavedState();
    this.bindEvents();

    if (autostart) {
      this.startGame(false);
    } else {
      document.body.dataset.state = 'title';
      this.emitHud();
    }

    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private initRendererAndScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.dataset.testid = 'game-canvas';
    canvas.tabIndex = 0;
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xcad8cf, 0.0062);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xcad8cf);

    // Zero-dependency PMREM studio environment reflection map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.25, 460);
    this.camera.position.copy(this.camPos);

    // Balanced warm/cool outdoor lighting rig (single shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0x8bbde8, 0x3b2c1d, 0.56);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffebd0, 3.1);
    this.sunLight.position.set(42, 62, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Procedural textures & PBR shared materials
    const maxAniso = this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = createSharedMaterials(this.textures, this.isSoftwareGl);

    // Sky gradient dome shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x2f6ba8) },
        uHorizon: { value: new THREE.Color(0xcfe2eb) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.65, 0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff2d2) },
        uSunStrength: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 24.0) * 0.35 * uSunStrength;
          col += uSunColor * smoothstep(0.996, 0.9992, sunDot) * 1.4 * uSunStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 28, 16), this.skyMat);
    this.scene.add(skyDome);
  }

  private buildWorld(): void {
    const rng = seededRandom(7731);

    // 1. Extended rolling heightfield terrain with rich biome vertex colors
    const segs = 128;
    const terrainGeo = new THREE.PlaneGeometry(WORLD_TOTAL_SIZE, WORLD_TOTAL_SIZE, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = groundHeightAt(x, z);
      posAttr.setY(i, y);

      const b = biomeAt(x, z);
      const trail = trailFactorAt(x, z);
      const r = Math.hypot(x, z);

      let cr = 0.21;
      let cg = 0.36;
      let cb = 0.13;

      if (b === 'water') {
        cr = 0.15; cg = 0.14; cb = 0.10;
      } else if (b === 'riverbank') {
        cr = 0.44; cg = 0.36; cb = 0.24;
      } else if (b === 'resin_grove') {
        cr = 0.18; cg = 0.22; cb = 0.11;
      } else if (b === 'forest') {
        cr = 0.15; cg = 0.26; cb = 0.11;
      } else if (b === 'ridge') {
        cr = 0.28; cg = 0.27; cb = 0.22;
      } else {
        // Rich sunlit meadow grass variation
        const n = 0.85 + Math.sin(x * 0.17) * Math.cos(z * 0.19) * 0.15;
        cr = 0.22 * n; cg = 0.39 * n; cb = 0.13 * n;
      }

      // Blend warm sandy loam around the central anthill clearing
      if (r < 14) {
        const dirtT = 1 - r / 14;
        cr = THREE.MathUtils.lerp(cr, 0.38, dirtT * 0.88);
        cg = THREE.MathUtils.lerp(cg, 0.26, dirtT * 0.88);
        cb = THREE.MathUtils.lerp(cb, 0.16, dirtT * 0.88);
      }

      // Blend worn dirt trails connecting the anthill to key biomes
      if (trail > 0.01) {
        cr = THREE.MathUtils.lerp(cr, 0.40, trail * 0.78);
        cg = THREE.MathUtils.lerp(cg, 0.29, trail * 0.78);
        cb = THREE.MathUtils.lerp(cb, 0.19, trail * 0.78);
      }

      colors[i * 3] = cr;
      colors[i * 3 + 1] = cg;
      colors[i * 3 + 2] = cb;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: this.textures.soilColor,
      bumpMap: this.textures.soilBump,
      bumpScale: 0.42,
      roughnessMap: this.textures.soilRoughness,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // 2. Deep glistening stream & pond water surface
    const waterGeo = new THREE.PlaneGeometry(140, WORLD_TOTAL_SIZE, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b566b,
      roughness: 0.12,
      metalness: 0.26,
      bumpMap: this.textures.waterRipple,
      bumpScale: 0.26,
      transparent: true,
      opacity: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(34, WATER_LEVEL, 0);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // 3. Central Anthill Mound landmark
    this.anthillMesh = createAnthillMound(this.mats);
    this.anthillMesh.position.set(NEST_X, groundHeightAt(NEST_X, NEST_Z) - 0.15, NEST_Z);
    this.scene.add(this.anthillMesh);

    // 4. Drifting sky cloud canopy
    this.cloudGroup = new THREE.Group();
    const cloudPlaneGeo = new THREE.PlaneGeometry(58, 34);
    cloudPlaneGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const cMat = new THREE.MeshBasicMaterial({
        map: this.textures.softCloud,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        color: 0xfaf7f0,
        side: THREE.DoubleSide,
      });
      const cm = new THREE.Mesh(cloudPlaneGeo, cMat);
      cm.position.set((rng() - 0.5) * 260, 48 + rng() * 16, (rng() - 0.5) * 260);
      cm.scale.set(0.8 + rng() * 1.1, 1, 0.8 + rng() * 1.0);
      cm.rotation.y = rng() * Math.PI * 2;
      this.cloudGroup.add(cm);
    }
    this.scene.add(this.cloudGroup);

    // 5. Lush Instanced Grass Tufts for rich organic ground cover
    const bladeGeo = new THREE.ConeGeometry(0.16, 1.05, 4);
    bladeGeo.translate(0, 0.48, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.0,
    });
    const maxGrass = 1800;
    const tempGrass: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    for (let i = 0; i < maxGrass; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 7.4 + Math.sqrt(rng()) * (WORLD_PLAY_RADIUS - 10);
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      if (isWaterAt(x, z) || distanceToStream(x, z) < 1.0 || trailFactorAt(x, z) > 0.42) continue;
      tempGrass.push({
        x,
        y: groundHeightAt(x, z) - 0.08,
        z,
        s: 0.75 + rng() * 0.95,
        rot: rng() * Math.PI * 2,
      });
    }
    this.grassCount = tempGrass.length;
    this.grassBaseData = tempGrass;
    this.grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, this.grassCount);
    this.grassMesh.frustumCulled = false;
    for (let i = 0; i < this.grassCount; i++) {
      const g = tempGrass[i];
      _dummy.position.set(g.x, g.y, g.z);
      _dummy.rotation.set(0, g.rot, 0);
      _dummy.scale.set(g.s, g.s, g.s);
      _dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, _dummy.matrix);
      const b = biomeAt(g.x, g.z);
      if (b === 'resin_grove') {
        _colorA.setHSL(0.2 + rng() * 0.05, 0.42, 0.16 + rng() * 0.09);
      } else {
        _colorA.setHSL(0.24 + rng() * 0.06, 0.52, 0.18 + rng() * 0.12);
      }
      this.grassMesh.setColorAt(i, _colorA);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) this.grassMesh.instanceColor.needsUpdate = true;
    this.grassMesh.computeBoundingSphere();
    this.scene.add(this.grassMesh);

    // 6. Instanced Wildflowers dotted across the sunlit meadow
    const flowerGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const flowerPositions: Array<{ x: number; y: number; z: number; c: number }> = [];
    const palette = [0xf2dc74, 0xf2f0e6, 0xdca5cf, 0xeb9b54];
    for (let i = 0; i < 190; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 11 + rng() * 58;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      if (isWaterAt(x, z) || distanceToStream(x, z) < 2 || trailFactorAt(x, z) > 0.3) continue;
      flowerPositions.push({
        x,
        y: groundHeightAt(x, z) + 0.35,
        z,
        c: palette[Math.floor(rng() * palette.length)],
      });
    }
    const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerPositions.length);
    flowers.frustumCulled = false;
    flowerPositions.forEach((f, idx) => {
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.scale.set(1, 0.55, 1);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.updateMatrix();
      flowers.setMatrixAt(idx, _dummy.matrix);
      _colorA.setHex(f.c);
      flowers.setColorAt(idx, _colorA);
    });
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    flowers.computeBoundingSphere();
    this.scene.add(flowers);

    // 7. Towering Forest Perimeter (Pines & Oaks) + Midground Landmarks
    for (let i = 0; i < 84; i++) {
      const isOuter = i < 58;
      const ang = isOuter ? (i / 58) * Math.PI * 2 + (rng() - 0.5) * 0.08 : rng() * Math.PI * 2;
      const rad = isOuter ? WORLD_PLAY_RADIUS - 2 + rng() * 24 : 30 + rng() * 44;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (isWaterAt(x, z) || distanceToStream(x, z) < 4.5) continue;
      if (!isOuter && Math.hypot(x, z) < 26) continue;
      const variant = x < -4 && z < 8 ? 'pine' : rng() > 0.48 ? 'oak' : 'pine';
      const tree = createTreeMesh(variant, i * 1.7 + rng() * 5, this.mats);
      tree.position.set(x, groundHeightAt(x, z) - 0.25, z);
      tree.rotation.y = rng() * Math.PI * 2;
      this.scene.add(tree);
    }

    // 8. Mossy Boulders, Ferns & Fallen Logs
    for (let i = 0; i < 36; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 16 + rng() * (WORLD_PLAY_RADIUS - 14);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (isWaterAt(x, z)) continue;
      const boulder = createBoulderMesh(0.9 + rng() * 1.8, i, this.mats);
      boulder.position.set(x, groundHeightAt(x, z) - 0.2, z);
      this.scene.add(boulder);
    }
    for (let i = 0; i < 48; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 14 + rng() * 58;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (isWaterAt(x, z) || distanceToStream(x, z) < 1.5) continue;
      const fern = createFernMesh(0.7 + rng() * 0.65, this.mats);
      fern.position.set(x, groundHeightAt(x, z) - 0.05, z);
      fern.rotation.y = rng() * Math.PI * 2;
      this.scene.add(fern);
    }
    const logCoords: Array<[number, number, number]> = [
      [-18, 19, 0.5],
      [-26, -18, -0.7],
      [16, 28, 1.1],
      [-34, 8, 0.2],
    ];
    for (const [lx, lz, lrot] of logCoords) {
      const log = createFallenLogMesh(this.mats);
      log.position.set(lx, groundHeightAt(lx, lz) - 0.12, lz);
      log.rotation.y = lrot;
      this.scene.add(log);
    }

    // 9. Spawn Rich Resource Nodes across Biomes
    this.spawnInitialResources(rng);

    // 10. Rain Particle System (LineSegments for silky streaks)
    this.rainPositions = new Float32Array(this.rainCount * 2 * 3);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (rng() - 0.5) * 90;
      const ry = rng() * 34;
      const rz = (rng() - 0.5) * 90;
      const base = i * 6;
      this.rainPositions[base] = rx;
      this.rainPositions[base + 1] = ry;
      this.rainPositions[base + 2] = rz;
      this.rainPositions[base + 3] = rx;
      this.rainPositions[base + 4] = ry - 1.7;
      this.rainPositions[base + 5] = rz;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xd0e2f0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 11. Zero-GC Pooled Particle Burst Ring Buffer
    const pGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _colorA.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 12. Pheromone Beacon Ring
    this.beaconGroup = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      map: this.textures.pheromoneRing,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.14;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.34, 4.4, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf0aa42,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    pillar.position.y = 2.2;
    this.beaconGroup.add(ringMesh, pillar);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);

    // 13. Build Ghost Material & Ring
    this.buildGhostMat = new THREE.MeshBasicMaterial({
      color: 0x62d47d,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.buildGhostRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.3, 28),
      new THREE.MeshBasicMaterial({
        color: 0x62d47d,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.buildGhostRing.rotation.x = -Math.PI / 2;
    this.buildGhostRing.position.y = 0.15;
    this.buildGhostRing.visible = false;
    this.scene.add(this.buildGhostRing);
  }

  private spawnInitialResources(rng: () => number): void {
    // Guaranteed friendly starter resources close to spawn clearing!
    const starters: Array<[ResourceType, number, number]> = [
      ['food', 6, 15],
      ['food', -8, 13],
      ['leaf', -12, 6],
      ['leaf', 13, 8],
      ['clay', -6, -12],
      ['clay', 11, -11],
      ['resin', -16, -11],
      ['resin', -18, -3],
    ];
    let idCounter = 1;
    const addNode = (type: ResourceType, x: number, z: number, amount = 45) => {
      const y = groundHeightAt(x, z);
      const mesh = createResourceMesh(type, this.mats);
      const scale = 0.9 + rng() * 0.35;
      mesh.scale.setScalar(scale);
      mesh.position.set(x, y - 0.04, z);
      mesh.rotation.y = rng() * Math.PI * 2;
      this.scene.add(mesh);
      this.resourceNodes.push({
        id: `res_${idCounter++}`,
        type,
        x,
        y,
        z,
        amount,
        maxAmount: amount,
        scale,
        respawnTimer: 0,
        mesh,
      });
    };

    for (const [t, x, z] of starters) {
      addNode(t, x, z, 50);
    }

    // Open-world biome clusters
    for (let i = 0; i < 42; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 54;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (isWaterAt(x, z)) continue;

      const b = biomeAt(x, z);
      let type: ResourceType = 'food';
      if (b === 'riverbank') type = rng() < 0.72 ? 'clay' : 'leaf';
      else if (b === 'resin_grove') type = rng() < 0.65 ? 'resin' : 'food';
      else if (b === 'forest') type = rng() < 0.45 ? 'food' : rng() < 0.8 ? 'leaf' : 'resin';
      else {
        const roll = rng();
        type = roll < 0.42 ? 'food' : roll < 0.75 ? 'leaf' : roll < 0.9 ? 'clay' : 'resin';
      }
      addNode(type, x, z, 40 + Math.floor(rng() * 35));
    }
  }

  private initActors(): void {
    // Player Queen / Lead Royal Scout spawning south of the anthill facing clear sunlit view
    const startX = 0;
    const startZ = 11.5;
    const startY = groundHeightAt(startX, startZ);
    const rig = createAntMesh('queen', this.mats);
    rig.root.position.set(startX, startY, startZ);
    rig.root.rotation.y = Math.PI;
    this.scene.add(rig.root);

    this.player = {
      rig,
      x: startX,
      y: startY,
      z: startZ,
      yaw: 0.3,
      vx: 0,
      vz: 0,
      gaitPhase: 0,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      carrying: null,
      attackCooldown: 0,
      hurtFlash: 0,
      squashY: 1,
    };

    // Starter colony crew
    for (let i = 0; i < 6; i++) {
      this.spawnAnt('worker');
    }
    this.spawnAnt('soldier');

    // Roaming predators patrolling outer biomes (safe distance from spawn!)
    this.spawnEnemy('beetle', -32, 26);
    this.spawnEnemy('spider', -36, -24);
    this.spawnEnemy('bug', 18, -36);
  }

  private spawnAnt(role: 'worker' | 'soldier'): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 7.4 + Math.random() * 2.2;
    const x = NEST_X + Math.cos(angle) * dist;
    const z = NEST_Z + Math.sin(angle) * dist;
    const y = groundHeightAt(x, z);
    const rig = createAntMesh(role, this.mats);
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);

    const actor: AntActor = {
      role,
      rig,
      x,
      y,
      z,
      yaw: angle,
      speed: role === 'soldier' ? 6.1 : 5.1,
      gaitPhase: Math.random() * Math.PI * 2,
      carrying: null,
      state: role === 'soldier' ? 'patrol' : 'idle',
      targetNodeId: null,
      targetEnemyId: null,
      homeX: x,
      homeZ: z,
      attackCooldown: 0,
      waitTimer: Math.random() * 1.2,
    };
    if (role === 'worker') this.workers.push(actor);
    else this.soldiers.push(actor);
  }

  private spawnEnemy(type: EnemyType, x: number, z: number): void {
    const y = groundHeightAt(x, z);
    const rig = createEnemyMesh(type, this.mats);
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);
    const maxHp = type === 'beetle' ? 75 : type === 'spider' ? 58 : 65;
    this.enemies.push({
      id: `enemy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      rig,
      x,
      y,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      speed: type === 'spider' ? 5.6 : type === 'beetle' ? 3.9 : 3.2,
      state: 'patrol',
      patrolX: x,
      patrolZ: z,
      stateTimer: 1.5,
      hitFlashTimer: 0,
      attackCooldown: 0,
      koTimer: 0,
      gaitPhase: Math.random() * 6,
    });
  }

  private clearColonyActorsAndBuildings(): void {
    for (const w of this.workers) this.scene.remove(w.rig.root);
    for (const s of this.soldiers) this.scene.remove(s.rig.root);
    for (const b of this.buildings) this.scene.remove(b.mesh);
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    this.workers = [];
    this.soldiers = [];
    this.buildings = [];
    this.enemies = [];
  }

  private addBuildingInternal(type: BuildingType, x: number, z: number, rotation: number, hp?: number): void {
    const y = groundHeightAt(x, z);
    const mesh = createBuildingMesh(type, this.mats);
    mesh.position.set(x, y - 0.08, z);
    mesh.rotation.y = rotation;
    this.scene.add(mesh);
    this.buildings.push({
      id: `bld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      x,
      y,
      z,
      rotation,
      builtAt: this.elapsedSec,
      hp: hp ?? 100,
      maxHp: 100,
      mesh,
      workTimer: 0,
    });
  }

  // ==================== Public Control API ====================

  public startGame(unlockAudio = true): void {
    if (unlockAudio) this.audio.unlock();
    this.keys.clear();
    this.pointerDown = false;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    // Blur any focused DOM button so keyboard goes to gameplay
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.pointerDown = false;
    document.body.dataset.state = 'paused';
    this.audio.setRainLevel(0);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.renderer.domElement.focus();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.selectedBuild = null;
    this.clearBuildGhost();
    this.keys.clear();
    document.body.dataset.state = 'title';
    this.audio.setRainLevel(0);
    this.emitHud();
  }

  public continueEndless(): void {
    if (this.phase === 'victory') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
      this.emitHud();
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    localStorage.removeItem(SAVE_KEY);
    this.clearColonyActorsAndBuildings();

    this.resources = createInitialResources();
    this.nestHp = 100;
    this.dayNumber = 1;
    this.dayProgress = 0.22;
    this.weather = 'clear';
    this.weatherAuto = true;
    this.weatherTimer = 42;
    this.totalGathered = 0;
    this.enemiesDefeated = 0;
    this.playTimeSec = 0;
    this.victoryTriggered = false;
    this.selectedBuild = null;
    this.activeBeacon = null;
    this.beaconGroup.visible = false;
    this.clearBuildGhost();

    this.player.x = 0;
    this.player.z = 11.5;
    this.player.y = groundHeightAt(0, 11.5);
    this.player.yaw = 0.3;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.hp = 100;
    this.player.stamina = 100;
    this.player.carrying = null;
    setAntCarriedItem(this.player.rig, null, this.mats);

    // Restore resources
    for (const node of this.resourceNodes) {
      node.amount = node.maxAmount;
      node.respawnTimer = 0;
      node.mesh.visible = true;
      node.mesh.scale.setScalar(node.scale);
    }

    for (let i = 0; i < 6; i++) this.spawnAnt('worker');
    this.spawnAnt('soldier');
    this.spawnEnemy('beetle', -32, 26);
    this.spawnEnemy('spider', -36, -24);
    this.spawnEnemy('bug', 18, -36);

    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.showToast('Новая колония основана');
    this.emitHud();
  }

  public selectBuild(type: BuildingType | null): void {
    this.audio.unlock();
    if (this.selectedBuild === type) {
      this.selectedBuild = null;
      this.clearBuildGhost();
    } else {
      this.selectedBuild = type;
      this.ensureBuildGhost(type);
    }
    this.emitHud();
  }

  public recruitAnt(role: 'worker' | 'soldier'): void {
    this.audio.unlock();
    const cost = role === 'worker' ? WORKER_COST : SOLDIER_COST;
    const cap = computePopCap(this.buildings);
    if (this.workers.length + this.soldiers.length >= cap) {
      this.showToast('Нужна новая Камера или Инкубатор для роста колонии');
      return;
    }
    if (!canAfford(this.resources, cost)) {
      this.showToast('Недостаточно ресурсов для вывода муравья');
      return;
    }
    this.resources = deductCost(this.resources, cost);
    this.spawnAnt(role);
    this.audio.playHatch();
    this.burstParticles(NEST_X, groundHeightAt(NEST_X, NEST_Z) + 2.5, NEST_Z, 0xf2d398, 10, 4.5);
    this.showToast(role === 'worker' ? 'Вылупился рабочий муравей' : 'Вылупился муравей-солдат');
    this.emitHud();
  }

  public setWeather(mode: WeatherType | 'auto'): void {
    this.audio.unlock();
    if (mode === 'auto') {
      this.weatherAuto = true;
      this.weatherTimer = 28;
      this.showToast('Погода: автоматическая смена');
    } else {
      this.weatherAuto = false;
      this.weather = mode;
      this.showToast(`Погода: ${WEATHER_PRESETS[mode].label}`);
      if (mode === 'storm') {
        this.lightningFlash = 0.85;
        this.audio.playThunder();
      }
    }
    this.emitHud();
  }

  public cycleCameraPreset(): void {
    const order: CameraPreset[] = ['follow', 'macro', 'overview'];
    const next = order[(order.indexOf(this.cameraPreset) + 1) % order.length];
    this.cameraPreset = next;
    if (next === 'follow') {
      this.targetCamDist = 20;
      this.camPitch = 0.56;
    } else if (next === 'macro') {
      this.targetCamDist = 8.5;
      this.camPitch = 0.36;
    } else {
      this.targetCamDist = 48;
      this.camPitch = 0.92;
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public triggerPrimaryAction(): void {
    this.audio.unlock();
    if (this.selectedBuild) {
      this.tryPlaceSelectedBuild();
      return;
    }
    this.performPlayerAction();
  }

  public summonBeaconAtPlayer(): void {
    this.audio.unlock();
    this.setBeacon(this.player.x, this.player.z);
  }

  private setBeacon(x: number, z: number): void {
    if (isWaterAt(x, z)) return;
    this.activeBeacon = { x, z, timer: 24 };
    this.beaconGroup.position.set(x, groundHeightAt(x, z), z);
    this.beaconGroup.visible = true;
    this.audio.playBeacon();
    this.burstParticles(x, groundHeightAt(x, z) + 0.5, z, 0xf2b54b, 8, 3.2);
    this.showToast('Феромоновый след поставлен — рабочие спешат сюда');
  }

  private showToast(msg: string): void {
    this.toastMsg = msg;
    this.toastTimer = 3.0;
  }

  // ==================== Save / Load ====================

  private saveState(): void {
    try {
      const data: SaveData = {
        version: 1,
        resources: this.resources,
        workers: this.workers.length,
        soldiers: this.soldiers.length,
        buildings: this.buildings.map((b) => ({
          type: b.type,
          x: b.x,
          z: b.z,
          rotation: b.rotation,
          hp: b.hp,
        })),
        dayNumber: this.dayNumber,
        dayProgress: this.dayProgress,
        weather: this.weather,
        enemiesDefeated: this.enemiesDefeated,
        totalGathered: this.totalGathered,
        bestScore: Math.max(
          this.bestScore,
          computeScore({
            buildings: this.buildings.length,
            workers: this.workers.length,
            soldiers: this.soldiers.length,
            totalGathered: this.totalGathered,
            enemiesDefeated: this.enemiesDefeated,
          }),
        ),
        playTimeSec: this.playTimeSec,
      };
      this.bestScore = data.bestScore;
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // storage quota unavailable
    }
  }

  private loadSavedState(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!isValidSaveData(parsed)) return;

      this.resources = { ...createInitialResources(), ...parsed.resources };
      this.dayNumber = parsed.dayNumber || 1;
      this.dayProgress = typeof parsed.dayProgress === 'number' ? parsed.dayProgress : 0.22;
      this.weather = WEATHER_PRESETS[parsed.weather] ? parsed.weather : 'clear';
      this.enemiesDefeated = parsed.enemiesDefeated || 0;
      this.totalGathered = parsed.totalGathered || 0;
      this.bestScore = parsed.bestScore || 0;
      this.playTimeSec = parsed.playTimeSec || 0;

      // Rebuild saved structures & ants
      for (const w of this.workers) this.scene.remove(w.rig.root);
      for (const s of this.soldiers) this.scene.remove(s.rig.root);
      this.workers = [];
      this.soldiers = [];

      const targetW = Math.max(4, Math.min(48, parsed.workers));
      const targetS = Math.max(1, Math.min(24, parsed.soldiers));
      for (let i = 0; i < targetW; i++) this.spawnAnt('worker');
      for (let i = 0; i < targetS; i++) this.spawnAnt('soldier');

      for (const b of parsed.buildings) {
        if (BUILDING_BLUEPRINTS[b.type]) {
          this.addBuildingInternal(b.type, b.x, b.z, b.rotation || 0, b.hp || 100);
        }
      }
    } catch {
      // ignore invalid save
    }
  }

  // ==================== Build Ghost ====================

  private ensureBuildGhost(type: BuildingType | null): void {
    this.clearBuildGhost();
    if (!type) return;
    this.buildGhostType = type;
    const mesh = createBuildingMesh(type, this.mats);
    mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = this.buildGhostMat;
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
    this.buildGhostGroup = mesh;
    this.scene.add(mesh);
    const bp = BUILDING_BLUEPRINTS[type];
    this.buildGhostRing.scale.setScalar(bp.radius / 3.0);
    this.buildGhostRing.visible = true;
  }

  private clearBuildGhost(): void {
    if (this.buildGhostGroup) {
      this.scene.remove(this.buildGhostGroup);
      this.buildGhostGroup = null;
    }
    this.buildGhostType = null;
    this.buildGhostRing.visible = false;
  }

  private tryPlaceSelectedBuild(): void {
    if (!this.selectedBuild) return;
    const x = this.buildCursorX;
    const z = this.buildCursorZ;
    const check = validateBuildingPlacement(this.selectedBuild, x, z, this.resources, this.buildings);
    if (!check.valid) {
      this.showToast(check.reason);
      return;
    }
    const bp = BUILDING_BLUEPRINTS[this.selectedBuild];
    this.resources = deductCost(this.resources, bp.cost);
    this.addBuildingInternal(this.selectedBuild, x, z, Math.random() * Math.PI * 2);
    this.audio.playBuild();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
    this.burstParticles(x, groundHeightAt(x, z) + 0.6, z, 0xa87c52, 18, 6.2);

    // Guard post spawns 1 free soldier on completion
    if (this.selectedBuild === 'guard') {
      this.spawnAnt('soldier');
    }

    this.showToast(`Построено: ${bp.name}`);
    this.selectedBuild = null;
    this.clearBuildGhost();
    this.saveState();
    this.emitHud();
  }

  // ==================== Events & Input ====================

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.selectedBuild) {
        this.selectedBuild = null;
        this.clearBuildGhost();
        this.emitHud();
      } else if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    this.keys.add(code);

    if (code === 'Space') {
      this.triggerPrimaryAction();
    } else if (code === 'KeyC') {
      this.cycleCameraPreset();
    } else if (code === 'KeyF') {
      this.summonBeaconAtPlayer();
    } else if (code.startsWith('Digit')) {
      const idx = parseInt(code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < BUILDING_ORDER.length) {
        this.selectBuild(BUILDING_ORDER[idx]);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.pointerDown = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.pointerDown = true;
    this.pointerButton = e.button;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    if (this.pointerDown) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.camYaw -= dx * 0.0065;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, 0.24, 1.22);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    if (this.selectedBuild) {
      this.hasBuildPointer = true;
      this.updateBuildRay();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.phase !== 'playing') {
      this.pointerDown = false;
      return;
    }
    const wasClick = !this.dragMoved;
    this.pointerDown = false;
    if (!wasClick || this.pointerButton !== 0) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    if (hits.length > 0) {
      const p = hits[0].point;
      if (this.selectedBuild) {
        this.buildCursorX = p.x;
        this.buildCursorZ = p.z;
        this.tryPlaceSelectedBuild();
      } else {
        this.setBeacon(p.x, p.z);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.targetCamDist = THREE.MathUtils.clamp(this.targetCamDist + e.deltaY * 0.025, 7.5, 58);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private updateBuildRay(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    if (hits.length > 0) {
      this.buildCursorX = hits[0].point.x;
      this.buildCursorZ = hits[0].point.z;
    }
  }

  // ==================== Particle Pool ====================

  private burstParticles(x: number, y: number, z: number, hexColor: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = 2.2 + Math.random() * 3.8;
      p.vz = Math.sin(a) * sp;
      p.life = 0;
      p.maxLife = 0.36 + Math.random() * 0.35;
      p.size = 0.65 + Math.random() * 0.75;
      p.color.setHex(hexColor);
    }
  }

  // ==================== Simulation Tick ====================

  private performPlayerAction(): void {
    if (this.player.attackCooldown > 0) return;

    // 1. Check nearby predator attack first
    let nearestEnemy: WorldEnemy | null = null;
    let bestEDist = 4.6;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = Math.hypot(e.x - this.player.x, e.z - this.player.z);
      if (d < bestEDist) {
        bestEDist = d;
        nearestEnemy = e;
      }
    }
    if (nearestEnemy) {
      this.player.attackCooldown = 0.38;
      this.player.squashY = 0.82;
      const dmg = 26;
      nearestEnemy.hp -= dmg;
      nearestEnemy.hitFlashTimer = 0.14;
      const dirX = nearestEnemy.x - this.player.x;
      const dirZ = nearestEnemy.z - this.player.z;
      const dl = Math.hypot(dirX, dirZ) || 1;
      nearestEnemy.x += (dirX / dl) * 0.9;
      nearestEnemy.z += (dirZ / dl) * 0.9;
      this.audio.playHit(nearestEnemy.hp <= 0);
      this.burstParticles(nearestEnemy.x, nearestEnemy.y + 0.8, nearestEnemy.z, 0xe86b3a, 10, 5.0);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
      if (nearestEnemy.hp <= 0) {
        nearestEnemy.state = 'ko';
        nearestEnemy.koTimer = 0.65;
        this.hitstopTimer = 0.045;
        this.enemiesDefeated += 1;
        this.resources = addResourceClamped(this.resources, 'food', 22, computeStorageCap(this.buildings));
        this.totalGathered += 22;
        this.showToast('Хищник побеждён · +22 еды');
      }
      this.emitHud();
      return;
    }

    // 2. Deposit carried item near the anthill
    const distNest = Math.hypot(this.player.x - NEST_X, this.player.z - NEST_Z);
    if (this.player.carrying && distNest < NEST_CORE_RADIUS + 3.8) {
      const cap = computeStorageCap(this.buildings);
      this.resources = addResourceClamped(this.resources, this.player.carrying, 12, cap);
      this.totalGathered += 12;
      this.player.carrying = null;
      setAntCarriedItem(this.player.rig, null, this.mats);
      this.audio.playGather();
      this.burstParticles(this.player.x, this.player.y + 0.7, this.player.z, 0xf2b54b, 8, 3.6);
      this.emitHud();
      return;
    }

    // 3. Gather from nearby water stream
    if (distanceToStream(this.player.x, this.player.z) < 2.2) {
      const cap = computeStorageCap(this.buildings);
      this.resources = addResourceClamped(this.resources, 'water', 14, cap);
      this.totalGathered += 14;
      this.player.attackCooldown = 0.45;
      this.audio.playGather();
      this.burstParticles(this.player.x, this.player.y + 0.5, this.player.z, 0x62b2e0, 8, 3.2);
      this.showToast('+14 воды из ручья');
      this.emitHud();
      return;
    }

    // 4. Gather from nearby resource node
    let nearestRes: WorldResourceNode | null = null;
    let bestRDist = 4.6;
    for (const node of this.resourceNodes) {
      if (node.amount <= 0) continue;
      const d = Math.hypot(node.x - this.player.x, node.z - this.player.z);
      if (d < bestRDist) {
        bestRDist = d;
        nearestRes = node;
      }
    }
    if (nearestRes) {
      const harvest = Math.min(10, nearestRes.amount);
      nearestRes.amount -= harvest;
      const cap = computeStorageCap(this.buildings);
      this.resources = addResourceClamped(this.resources, nearestRes.type, harvest, cap);
      this.totalGathered += harvest;
      this.player.attackCooldown = 0.32;
      this.player.squashY = 0.85;
      if (!this.player.carrying) {
        this.player.carrying = nearestRes.type;
        setAntCarriedItem(this.player.rig, nearestRes.type, this.mats);
      }
      this.audio.playGather();
      const col =
        nearestRes.type === 'food'
          ? 0xdc983c
          : nearestRes.type === 'leaf'
            ? 0x7cb84c
            : nearestRes.type === 'resin'
              ? 0xf5ab2e
              : 0xc28058;
      this.burstParticles(nearestRes.x, nearestRes.y + 0.7, nearestRes.z, col, 9, 4.0);
      if (nearestRes.amount <= 0) {
        nearestRes.mesh.visible = false;
        nearestRes.respawnTimer = 46;
      } else {
        const ratio = 0.45 + 0.55 * (nearestRes.amount / nearestRes.maxAmount);
        nearestRes.mesh.scale.setScalar(nearestRes.scale * ratio);
      }
      this.emitHud();
      return;
    }

    // 5. Fallback: drop pheromone rally beacon
    this.summonBeaconAtPlayer();
  }

  private updateWeatherAndSky(dt: number): void {
    // Advance day-time cycle smoothly during active play
    if (this.phase === 'playing') {
      this.dayProgress += dt / 180; // 3 real minutes per full day arc
      if (this.dayProgress >= 1) {
        this.dayProgress -= 1;
        this.dayNumber += 1;
        this.showToast(`Наступил день ${this.dayNumber}`);
      }
      if (this.weatherAuto) {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0) {
          this.weather = pickNextWeather(this.weather, this.dayProgress, Math.random());
          this.weatherTimer = 34 + Math.random() * 24;
          this.showToast(`Погода сменилась: ${WEATHER_PRESETS[this.weather].label}`);
        }
      }
    }

    const preset = WEATHER_PRESETS[this.weather];
    const blend = 1 - Math.exp(-1.1 * dt);

    // Lightning flash in storm
    if (this.weather === 'storm' && this.phase === 'playing') {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 9 + Math.random() * 14;
        this.lightningFlash = 1.0;
        this.audio.playThunder();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);

    // Sky gradient uniforms
    this.skyMat.uniforms.uTop.value.lerp(_colorA.setHex(preset.skyTop), blend);
    this.skyMat.uniforms.uHorizon.value.lerp(_colorB.setHex(preset.skyHorizon), blend);
    const sunElev = preset.sunElevation * Math.PI * 0.45;
    const sunAz = preset.sunAzimuth + (this.dayProgress - 0.5) * 0.6;
    const sx = Math.cos(sunAz) * Math.cos(sunElev) * 85;
    const sy = Math.max(12, Math.sin(sunElev) * 95);
    const sz = Math.sin(sunAz) * Math.cos(sunElev) * 85;
    this.sunLight.position.lerp(_v1.set(sx, sy, sz), blend);
    this.skyMat.uniforms.uSunDir.value.copy(this.sunLight.position).normalize();
    this.skyMat.uniforms.uSunColor.value.lerp(_colorA.setHex(preset.sunColor), blend);
    this.skyMat.uniforms.uSunStrength.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uSunStrength.value,
      preset.rainIntensity > 0.2 ? 0.15 : 1.0,
      blend,
    );

    // Fog & Scene background continuity
    this.fog.color.lerp(_colorA.setHex(preset.fogColor), blend);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.fog.color);
    }
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, preset.fogDensity, blend);

    // Lights
    this.sunLight.color.lerp(_colorA.setHex(preset.sunColor), blend);
    this.sunLight.intensity =
      THREE.MathUtils.lerp(this.sunLight.intensity, preset.sunIntensity, blend) + this.lightningFlash * 3.2;
    this.hemiLight.color.lerp(_colorA.setHex(preset.hemiSky), blend);
    this.hemiLight.groundColor.lerp(_colorB.setHex(preset.hemiGround), blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, preset.hemiIntensity, blend);

    // Wet terrain sheen during rain/storm
    this.activeWetness = THREE.MathUtils.lerp(this.activeWetness, preset.wetness, blend);
    this.terrainMat.roughness = THREE.MathUtils.lerp(0.94, 0.52, this.activeWetness);
    this.activeWind = THREE.MathUtils.lerp(this.activeWind, preset.windStrength, blend);
    this.activeRain = THREE.MathUtils.lerp(this.activeRain, preset.rainIntensity, blend);
    this.audio.setRainLevel(this.phase === 'playing' ? this.activeRain : 0);

    // Drift clouds & match color
    this.cloudGroup.children.forEach((child, idx) => {
      child.position.x += (0.8 + this.activeWind * 2.2) * dt * (idx % 2 === 0 ? 1 : 0.7);
      if (child.position.x > 130) child.position.x = -130;
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
        child.material.opacity = THREE.MathUtils.lerp(child.material.opacity, preset.cloudOpacity * 0.55, blend);
        child.material.color.lerp(_colorA.setHex(preset.cloudColor), blend);
      }
    });

    // Update rain streaks centered around the camera target
    const rainMat = this.rainLines.material as THREE.LineBasicMaterial;
    rainMat.opacity = this.activeRain * 0.55;
    this.rainLines.visible = this.activeRain > 0.04;
    if (this.rainLines.visible) {
      const cx = this.camLook.x;
      const cz = this.camLook.z;
      const fallSpeed = 28 + this.activeRain * 18;
      const windX = this.activeWind * 4.5;
      for (let i = 0; i < this.rainCount; i++) {
        const b = i * 6;
        let x = this.rainPositions[b] + windX * dt;
        let y = this.rainPositions[b + 1] - fallSpeed * dt;
        let z = this.rainPositions[b + 2];
        if (y < -2) {
          y = 26 + Math.random() * 14;
          x = cx + (Math.random() - 0.5) * 86;
          z = cz + (Math.random() - 0.5) * 86;
        }
        this.rainPositions[b] = x;
        this.rainPositions[b + 1] = y;
        this.rainPositions[b + 2] = z;
        this.rainPositions[b + 3] = x + windX * 0.05;
        this.rainPositions[b + 4] = y - 1.65;
        this.rainPositions[b + 5] = z;
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }

    // Subtle water ripple UV scroll
    this.textures.waterRipple.offset.x += dt * (0.04 + this.activeWind * 0.06);
    this.textures.waterRipple.offset.y += dt * (0.06 + this.activeRain * 0.08);
    this.waterMesh.position.y = WATER_LEVEL + Math.sin(this.elapsedSec * 1.4) * 0.025;

    // Gentle wind sway on meadow grass (skip full update on software WebGL for speed after initial)
    if (!this.isSoftwareGl || Math.floor(this.elapsedSec * 4) % 2 === 0) {
      const amp = 0.06 + this.activeWind * 0.14;
      const t = this.elapsedSec * (1.8 + this.activeWind * 1.6);
      const stride = this.isSoftwareGl ? 3 : 1;
      for (let i = 0; i < this.grassCount; i += stride) {
        const g = this.grassBaseData[i];
        _dummy.position.set(g.x, g.y, g.z);
        _dummy.rotation.set(Math.sin(t + g.x * 0.25) * amp, g.rot, Math.cos(t + g.z * 0.25) * amp * 0.6);
        _dummy.scale.set(g.s, g.s, g.s);
        _dummy.updateMatrix();
        this.grassMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.grassMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.squashY = THREE.MathUtils.damp(p.squashY, 1.0, 14, dt);

    // Camera-relative WASD + Arrow keys
    let inForward = 0;
    let inRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inRight -= 1;

    if (this.keys.has('KeyQ')) this.camYaw += 1.75 * dt;
    if (this.keys.has('KeyE')) this.camYaw -= 1.75 * dt;

    const weatherMult = WEATHER_PRESETS[this.weather].antSpeedMult;
    const isSprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && p.stamina > 8 && (inForward !== 0 || inRight !== 0);
    if (isSprinting) {
      p.stamina = Math.max(0, p.stamina - 22 * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + 14 * dt);
    }

    const baseSpeed = 8.4 * weatherMult * (isSprinting ? 1.48 : 1.0);
    const len = Math.hypot(inForward, inRight);
    let targetVx = 0;
    let targetVz = 0;
    if (len > 0) {
      const f = inForward / len;
      const r = inRight / len;
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const rx = Math.cos(this.camYaw);
      const rz = -Math.sin(this.camYaw);
      targetVx = (fx * f + rx * r) * baseSpeed;
      targetVz = (fz * f + rz * r) * baseSpeed;
    }

    const accel = 1 - Math.exp(-10 * dt);
    p.vx += (targetVx - p.vx) * accel;
    p.vz += (targetVz - p.vz) * accel;

    const nx = p.x + p.vx * dt;
    const nz = p.z + p.vz * dt;
    const r = Math.hypot(nx, nz);

    // Keep player out of deep water & inside natural playable ridge
    if (r < WORLD_PLAY_RADIUS - 3 && !isWaterAt(nx, nz)) {
      // Softly slide around solid anthill core
      if (r > NEST_CORE_RADIUS + 0.4) {
        p.x = nx;
        p.z = nz;
      } else {
        const push = (NEST_CORE_RADIUS + 0.42) / (r || 1);
        p.x = nx * push;
        p.z = nz * push;
      }
    }

    p.y = groundHeightAt(p.x, p.z);
    const speed = Math.hypot(p.vx, p.vz);
    if (speed > 0.25) {
      const targetYaw = Math.atan2(p.vx, p.vz);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * (1 - Math.exp(-14 * dt));
      p.gaitPhase += speed * dt * 3.1;
    }

    // Align player ant smoothly with terrain normal
    p.rig.root.position.set(p.x, p.y, p.z);
    const n = terrainNormalAt(p.x, p.z);
    _v1.set(n.x, n.y, n.z);
    _quat.setFromUnitVectors(_up, _v1);
    _v2.set(0, 1, 0);
    _quat.multiply(new THREE.Quaternion().setFromAxisAngle(_v2, p.yaw));
    p.rig.root.quaternion.slerp(_quat, 1 - Math.exp(-14 * dt));
    p.rig.body.scale.set(1.55 / Math.sqrt(p.squashY), 1.55 * p.squashY, 1.55 / Math.sqrt(p.squashY));
    this.animateAntRig(p.rig, p.gaitPhase, speed > 0.3);

    // Passive HP recovery near anthill
    if (Math.hypot(p.x, p.z) < 12) {
      p.hp = Math.min(p.maxHp, p.hp + 4.5 * dt);
    }

    // Auto-deposit if carrying and walking right up to the mound
    if (p.carrying && Math.hypot(p.x, p.z) < NEST_CORE_RADIUS + 2.4) {
      const cap = computeStorageCap(this.buildings);
      this.resources = addResourceClamped(this.resources, p.carrying, 12, cap);
      this.totalGathered += 12;
      p.carrying = null;
      setAntCarriedItem(p.rig, null, this.mats);
      this.audio.playGather();
      this.burstParticles(p.x, p.y + 0.8, p.z, 0xf2b54b, 7, 3.2);
    }

    // Update nearby contextual prompt
    let prompt: string | null = null;
    if (this.selectedBuild) {
      const bp = BUILDING_BLUEPRINTS[this.selectedBuild];
      prompt = `Клик / [Space]: Построить «${bp.name}»`;
    } else if (this.enemies.some((e) => e.state !== 'ko' && Math.hypot(e.x - p.x, e.z - p.z) < 4.6)) {
      prompt = '[Space] Укусить хищника';
    } else if (p.carrying && Math.hypot(p.x, p.z) < NEST_CORE_RADIUS + 3.8) {
      prompt = '[Space] Сдать ресурс в муравейник';
    } else if (distanceToStream(p.x, p.z) < 2.2) {
      prompt = '[Space] Набрать воду';
    } else {
      const rNode = this.resourceNodes.find(
        (rn) => rn.amount > 0 && Math.hypot(rn.x - p.x, rn.z - p.z) < 4.6,
      );
      if (rNode) {
        const names: Record<ResourceType, string> = {
          food: 'еду',
          leaf: 'листья',
          resin: 'смолу',
          clay: 'глину',
        };
        prompt = `[Space] Собрать ${names[rNode.type]}`;
      }
    }
    this.nearbyPrompt = prompt;

    // Update build ghost position & validity
    if (this.selectedBuild && this.buildGhostGroup) {
      if (!this.hasBuildPointer) {
        this.buildCursorX = p.x + Math.sin(p.yaw) * 7.5;
        this.buildCursorZ = p.z + Math.cos(p.yaw) * 7.5;
      }
      const check = validateBuildingPlacement(
        this.selectedBuild,
        this.buildCursorX,
        this.buildCursorZ,
        this.resources,
        this.buildings,
      );
      this.buildValid = check.valid;
      this.buildReason = check.reason;
      const gy = groundHeightAt(this.buildCursorX, this.buildCursorZ);
      this.buildGhostGroup.position.set(this.buildCursorX, gy - 0.06, this.buildCursorZ);
      this.buildGhostRing.position.set(this.buildCursorX, gy + 0.14, this.buildCursorZ);
      const col = check.valid ? 0x62d47d : 0xe05248;
      this.buildGhostMat.color.setHex(col);
      (this.buildGhostRing.material as THREE.MeshBasicMaterial).color.setHex(col);
    }
  }

  private animateAntRig(rig: AntRig, phase: number, moving: boolean): void {
    const legAmp = moving ? 0.42 : 0.04;
    for (let i = 0; i < rig.legs.length; i++) {
      // Alternating tripod gait!
      const offset = (i === 0 || i === 3 || i === 4) ? 0 : Math.PI;
      rig.legs[i].rotation.x = Math.sin(phase + offset) * legAmp;
    }
    const antWave = Math.sin(this.elapsedSec * 6.5 + phase) * 0.14;
    rig.antennaL.rotation.x = antWave;
    rig.antennaR.rotation.x = -antWave;
    rig.body.position.y = (0.28 + (moving ? Math.abs(Math.sin(phase)) * 0.025 : 0)) * (rig.body.scale.y / 1.0);
  }

  private updateColony(dt: number): void {
    const weatherPreset = WEATHER_PRESETS[this.weather];
    const storageCap = computeStorageCap(this.buildings);
    const popCap = computePopCap(this.buildings);

    // Passive water replenishment from rain & stream evaporation
    if (this.phase === 'playing') {
      this.resources = addResourceClamped(this.resources, 'water', weatherPreset.waterGainRate * dt, storageCap);
    }

    // Active structures passive production (fungal gardens & nurseries)
    for (const b of this.buildings) {
      if (this.phase !== 'playing') continue;
      b.workTimer += dt;
      if (b.type === 'fungus' && b.workTimer >= 6.5 / weatherPreset.fungusMult) {
        b.workTimer = 0;
        if (this.resources.leaf >= 4) {
          this.resources = deductCost(this.resources, { leaf: 4 });
          this.resources = addResourceClamped(this.resources, 'food', 9, storageCap);
          this.totalGathered += 9;
          this.burstParticles(b.x, b.y + 1.8, b.z, 0x86cc74, 4, 2.2);
        }
      } else if (b.type === 'nursery' && b.workTimer >= 16) {
        b.workTimer = 0;
        if (this.workers.length + this.soldiers.length < popCap && this.resources.food >= 10) {
          this.resources = deductCost(this.resources, { food: 10 });
          this.spawnAnt('worker');
          this.audio.playHatch();
          this.burstParticles(b.x, b.y + 1.1, b.z, 0xf4ead4, 6, 3.0);
        }
      }
    }

    // Beacon decay
    if (this.activeBeacon) {
      this.activeBeacon.timer -= dt;
      this.beaconGroup.rotation.y += dt * 1.4;
      if (this.activeBeacon.timer <= 0) {
        this.activeBeacon = null;
        this.beaconGroup.visible = false;
      }
    }

    // Worker AI
    const stormShelter = this.weather === 'storm';
    for (const w of this.workers) {
      let targetX = w.homeX;
      let targetZ = w.homeZ;
      let arrived = false;

      if (w.carrying) {
        w.state = 'return_nest';
        targetX = NEST_X;
        targetZ = NEST_Z;
        if (Math.hypot(w.x - NEST_X, w.z - NEST_Z) < NEST_CORE_RADIUS + 1.5) {
          if (this.phase === 'playing') {
            this.resources = addResourceClamped(this.resources, w.carrying, 5, storageCap);
            this.totalGathered += 5;
          }
          w.carrying = null;
          setAntCarriedItem(w.rig, null, this.mats);
          w.state = 'idle';
          w.waitTimer = 0.5;
        }
      } else if (stormShelter) {
        w.state = 'shelter';
        targetX = NEST_X;
        targetZ = NEST_Z;
        if (Math.hypot(w.x - NEST_X, w.z - NEST_Z) < NEST_CORE_RADIUS + 2.5) {
          arrived = true;
        }
      } else {
        let node = this.resourceNodes.find((n) => n.id === w.targetNodeId && n.amount > 0) ?? null;
        if (!node) {
          // Pick closest node near active pheromone beacon (if any), else near mound
          const refX = this.activeBeacon ? this.activeBeacon.x : NEST_X;
          const refZ = this.activeBeacon ? this.activeBeacon.z : NEST_Z;
          let bestDist = Infinity;
          for (const candidate of this.resourceNodes) {
            if (candidate.amount <= 0) continue;
            const d = Math.hypot(candidate.x - refX, candidate.z - refZ);
            if (d < bestDist) {
              bestDist = d;
              node = candidate;
            }
          }
          w.targetNodeId = node ? node.id : null;
        }
        if (node) {
          targetX = node.x;
          targetZ = node.z;
          if (Math.hypot(w.x - node.x, w.z - node.z) < 2.2) {
            w.carrying = node.type;
            setAntCarriedItem(w.rig, node.type, this.mats);
            if (this.phase === 'playing') {
              node.amount = Math.max(0, node.amount - 4);
              if (node.amount <= 0) {
                node.mesh.visible = false;
                node.respawnTimer = 46;
              }
            }
            w.state = 'return_nest';
          }
        }
      }

      if (!arrived) {
        this.steerActor(w, targetX, targetZ, w.speed * weatherPreset.antSpeedMult, dt);
      } else {
        this.animateAntRig(w.rig, w.gaitPhase, false);
      }
    }

    // Soldier AI — patrol colony perimeter and intercept predators
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      s.attackCooldown = Math.max(0, s.attackCooldown - dt);
      let threat: WorldEnemy | null = null;
      let bestDist = 28;
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        const d = Math.hypot(e.x - NEST_X, e.z - NEST_Z);
        if (d < bestDist + 16 && Math.hypot(e.x - s.x, e.z - s.z) < bestDist) {
          bestDist = Math.hypot(e.x - s.x, e.z - s.z);
          threat = e;
        }
      }

      if (threat) {
        this.steerActor(s, threat.x, threat.z, s.speed * weatherPreset.antSpeedMult, dt);
        if (Math.hypot(s.x - threat.x, s.z - threat.z) < 2.6 && s.attackCooldown <= 0) {
          s.attackCooldown = 0.72;
          threat.hp -= 12;
          threat.hitFlashTimer = 0.1;
          this.burstParticles(threat.x, threat.y + 0.6, threat.z, 0xe87b4a, 4, 3.0);
          if (threat.hp <= 0) {
            threat.state = 'ko';
            threat.koTimer = 0.65;
            this.enemiesDefeated += 1;
            this.resources = addResourceClamped(this.resources, 'food', 18, storageCap);
            this.totalGathered += 18;
          }
        }
      } else {
        const patrolAng = this.elapsedSec * 0.28 + (i / Math.max(1, this.soldiers.length)) * Math.PI * 2;
        const px = NEST_X + Math.cos(patrolAng) * 14.5;
        const pz = NEST_Z + Math.sin(patrolAng) * 14.5;
        this.steerActor(s, px, pz, s.speed * 0.72 * weatherPreset.antSpeedMult, dt);
      }
    }
  }

  private steerActor(actor: AntActor, tx: number, tz: number, speed: number, dt: number): void {
    const dx = tx - actor.x;
    const dz = tz - actor.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) {
      this.animateAntRig(actor.rig, actor.gaitPhase, false);
      return;
    }
    const nx = actor.x + (dx / dist) * speed * dt;
    const nz = actor.z + (dz / dist) * speed * dt;
    if (!isWaterAt(nx, nz)) {
      actor.x = nx;
      actor.z = nz;
    } else {
      // Sidestep stream gently
      actor.x += (-dz / dist) * speed * 0.7 * dt;
      actor.z += (dx / dist) * speed * 0.7 * dt;
    }
    actor.y = groundHeightAt(actor.x, actor.z);
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - actor.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    actor.yaw += diff * (1 - Math.exp(-8 * dt));
    actor.gaitPhase += speed * dt * 3.8;
    actor.rig.root.position.set(actor.x, actor.y, actor.z);
    actor.rig.root.rotation.y = actor.yaw;
    this.animateAntRig(actor.rig, actor.gaitPhase, true);
  }

  private updateEnemiesAndResources(dt: number): void {
    // Respawn depleted resource nodes gracefully
    for (const node of this.resourceNodes) {
      if (node.amount <= 0) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.amount = node.maxAmount;
          node.mesh.visible = true;
          node.mesh.scale.setScalar(node.scale);
        }
      }
    }

    if (this.phase !== 'playing') return;

    // Periodic roaming wildlife spawns from outer ridges (capped to keep fair)
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0 && this.enemies.length < 5) {
      this.enemySpawnTimer = 38 + Math.random() * 18;
      const a = Math.random() * Math.PI * 2;
      const sx = Math.cos(a) * 48;
      const sz = Math.sin(a) * 48;
      if (!isWaterAt(sx, sz)) {
        const types: EnemyType[] = ['beetle', 'spider', 'bug'];
        this.spawnEnemy(types[Math.floor(Math.random() * types.length)], sx, sz);
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        for (const m of e.rig.hitFlashMaterials) {
          m.emissive.setHex(e.hitFlashTimer > 0 ? 0xffaa66 : 0x000000);
          m.emissiveIntensity = e.hitFlashTimer > 0 ? 1.2 : 0;
        }
      }

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.rig.body.rotation.z = Math.min(Math.PI, e.rig.body.rotation.z + dt * 5.2);
        e.rig.root.position.y -= dt * 0.45;
        if (e.koTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dPlayer = Math.hypot(this.player.x - e.x, this.player.z - e.z);
      const dNest = Math.hypot(NEST_X - e.x, NEST_Z - e.z);
      const ringMat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = 0;

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        ringMat.opacity = 0.72;
        e.rig.telegraphRing.scale.setScalar(1.0 + (0.55 - e.stateTimer) * 0.7);
        if (e.stateTimer <= 0) {
          // Execute telegraphed strike
          if (dPlayer < 4.2) {
            this.player.hp = Math.max(0, this.player.hp - 12);
            this.audio.playHit(true);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
            this.burstParticles(this.player.x, this.player.y + 0.7, this.player.z, 0xe84838, 10, 4.5);
          } else if (dNest < NEST_CORE_RADIUS + 3.2) {
            this.nestHp = Math.max(0, this.nestHp - 8);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.25);
          }
          e.state = 'recover';
          e.stateTimer = 0.85;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'patrol';
      } else {
        // Distinct archetypes:
        // - beetle chases player/nest straight
        // - spider flanks & lunges at player
        // - bug slowly patrols until approached
        const aggroRange = e.type === 'bug' ? 14 : 24;
        if (dPlayer < aggroRange || (e.type === 'beetle' && dNest < 24)) {
          const tx = dPlayer < aggroRange ? this.player.x : NEST_X;
          const tz = dPlayer < aggroRange ? this.player.z : NEST_Z;
          const dx = tx - e.x;
          const dz = tz - e.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist < 3.4) {
            e.state = 'windup';
            e.stateTimer = 0.55;
          } else {
            const nx = e.x + (dx / dist) * e.speed * dt;
            const nz = e.z + (dz / dist) * e.speed * dt;
            if (!isWaterAt(nx, nz)) {
              e.x = nx;
              e.z = nz;
            }
            e.yaw = Math.atan2(dx, dz);
            e.gaitPhase += e.speed * dt * 2.8;
          }
        } else {
          // Gentle patrol orbit around home point
          const pa = this.elapsedSec * 0.25 + i * 2.1;
          const tx = e.patrolX + Math.cos(pa) * 9;
          const tz = e.patrolZ + Math.sin(pa) * 9;
          const dx = tx - e.x;
          const dz = tz - e.z;
          const dist = Math.hypot(dx, dz) || 1;
          e.x += (dx / dist) * e.speed * 0.45 * dt;
          e.z += (dz / dist) * e.speed * 0.45 * dt;
          e.yaw = Math.atan2(dx, dz);
          e.gaitPhase += e.speed * dt * 1.4;
        }
      }

      e.y = groundHeightAt(e.x, e.z);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      for (let li = 0; li < e.rig.legs.length; li++) {
        e.rig.legs[li].rotation.x = Math.sin(e.gaitPhase + (li % 2 === 0 ? 0 : Math.PI)) * 0.35;
      }
    }

    // Check Defeat condition
    if (this.player.hp <= 0 || this.nestHp <= 0) {
      this.phase = 'defeat';
      document.body.dataset.state = 'gameover';
      this.audio.setRainLevel(0);
      this.emitHud();
    }

    // Check Empire Tier 5 Victory condition
    if (!this.victoryTriggered) {
      const tier = computeColonyTier(
        this.buildings.length,
        this.workers.length + this.soldiers.length + 1,
        this.totalGathered,
      ).tier;
      if (tier.level >= 5) {
        this.victoryTriggered = true;
        this.phase = 'victory';
        document.body.dataset.state = 'gameover';
        this.audio.playVictory();
        this.saveState();
        this.emitHud();
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.size * t);
      _dummy.rotation.set(p.life * 4, p.life * 3, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-7.5 * dt);
    if (this.phase === 'title') {
      // Sweeping heroic horizon orbit showcasing anthill, sunlit pines, clouds & sky
      this.titleTourAngle += dt * 0.14;
      const rad = 24;
      const tx = Math.cos(this.titleTourAngle) * rad;
      const tz = Math.sin(this.titleTourAngle) * rad;
      const ty = 5.6 + Math.sin(this.titleTourAngle * 0.7) * 0.9;
      this.camPos.lerp(_v1.set(tx, ty, tz), damp);
      this.camLook.lerp(_v2.set(0, 3.0, 0), damp);
    } else {
      this.camDist = THREE.MathUtils.lerp(this.camDist, this.targetCamDist, 1 - Math.exp(-9 * dt));
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const desiredX = this.player.x + Math.sin(this.camYaw) * horiz;
      const desiredZ = this.player.z + Math.cos(this.camYaw) * horiz;
      const groundAtCam = groundHeightAt(desiredX, desiredZ);
      const desiredY = Math.max(groundAtCam + 1.8, this.player.y + Math.sin(this.camPitch) * this.camDist + 1.2);
      this.camPos.lerp(_v1.set(desiredX, desiredY, desiredZ), damp);
      this.camLook.lerp(_v2.set(this.player.x, this.player.y + 1.2, this.player.z), damp);
    }

    // Apply decaying trauma camera shake
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    const shake = this.shakeTrauma * this.shakeTrauma * 0.65;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake,
      this.camPos.y + (Math.random() - 0.5) * shake,
      this.camPos.z + (Math.random() - 0.5) * shake,
    );
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const counts: Record<BuildingType, number> = {
      chamber: 0,
      granary: 0,
      nursery: 0,
      fungus: 0,
      guard: 0,
    };
    for (const b of this.buildings) counts[b.type] += 1;

    const totalAnts = this.workers.length + this.soldiers.length + 1;
    const { tier, nextProgress } = computeColonyTier(this.buildings.length, totalAnts, this.totalGathered);
    const score = computeScore({
      buildings: this.buildings.length,
      workers: this.workers.length,
      soldiers: this.soldiers.length,
      totalGathered: this.totalGathered,
      enemiesDefeated: this.enemiesDefeated,
    });
    if (score > this.bestScore) this.bestScore = score;

    const minimapEntities: MinimapEntity[] = [
      { x: NEST_X, z: NEST_Z, kind: 'nest' },
      ...this.buildings.map((b) => ({ x: b.x, z: b.z, kind: 'building' as const })),
      ...this.resourceNodes
        .filter((rn) => rn.amount > 0)
        .map((rn) => ({ x: rn.x, z: rn.z, kind: rn.type })),
      ...this.enemies.filter((e) => e.state !== 'ko').map((e) => ({ x: e.x, z: e.z, kind: 'enemy' as const })),
    ];
    if (this.activeBeacon) {
      minimapEntities.push({ x: this.activeBeacon.x, z: this.activeBeacon.z, kind: 'beacon' });
    }

    this.onHud({
      phase: this.phase,
      resources: {
        food: Math.floor(this.resources.food),
        leaf: Math.floor(this.resources.leaf),
        resin: Math.floor(this.resources.resin),
        clay: Math.floor(this.resources.clay),
        water: Math.floor(this.resources.water),
      },
      storageCap: computeStorageCap(this.buildings),
      workers: this.workers.length,
      soldiers: this.soldiers.length,
      popCap: computePopCap(this.buildings),
      playerHp: Math.round(this.player.hp),
      playerMaxHp: this.player.maxHp,
      playerStamina: Math.round(this.player.stamina),
      playerCarrying: this.player.carrying,
      nestHp: Math.round(this.nestHp),
      nestMaxHp: this.nestMaxHp,
      buildings: this.buildings.length,
      buildingCounts: counts,
      selectedBuild: this.selectedBuild,
      buildValid: this.buildValid,
      buildReason: this.buildReason,
      weather: this.weather,
      weatherAuto: this.weatherAuto,
      weatherLabel: WEATHER_PRESETS[this.weather].label,
      dayNumber: this.dayNumber,
      dayTimeLabel: formatDayTime(this.dayProgress),
      dayProgress: this.dayProgress,
      temperatureC: computeTemperatureC(this.weather, this.dayProgress),
      tierLevel: tier.level,
      tierName: tier.name,
      nextTierProgress: nextProgress,
      enemiesAlive: this.enemies.filter((e) => e.state !== 'ko').length,
      enemiesDefeated: this.enemiesDefeated,
      totalGathered: Math.floor(this.totalGathered),
      activeBeacon: Boolean(this.activeBeacon),
      cameraPreset: this.cameraPreset,
      muted: this.audio.isMuted(),
      nearbyPrompt: this.nearbyPrompt,
      toast: this.toastMsg,
      playerPos: { x: this.player.x, z: this.player.z, yaw: this.player.yaw },
      minimapEntities,
      bestScore: this.bestScore,
      score,
      playTimeSec: Math.floor(this.playTimeSec),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMsg = null;
    }

    if (this.phase === 'playing' || this.phase === 'title') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        if (this.phase === 'playing') {
          this.playTimeSec += dt;
          this.updatePlayer(dt);
          this.saveTimer += dt;
          if (this.saveTimer >= 12) {
            this.saveTimer = 0;
            this.saveState();
          }
        }
        this.updateColony(dt);
        this.updateEnemiesAndResources(dt);
      }
      this.updateParticles(dt);
      this.updateWeatherAndSky(dt);
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.14) {
      this.hudAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    this.saveState();
    this.textures.dispose();
    this.mats.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
