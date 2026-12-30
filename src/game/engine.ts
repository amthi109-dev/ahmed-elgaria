import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DesertAudio } from './audio';
import {
  HorseRig,
  SharedModelMaterials,
  StormWallRig,
  createBoostRing,
  createBrazier,
  createCheckpointGate,
  createFinishSanctuary,
  createHurdle,
  createMesa,
  createPalmTree,
  createRealisticArabianHorse,
  createSharedMaterials,
  createStormWall,
  createTent,
} from './models';
import {
  ActiveCourse,
  buildDesertTerrain,
  buildOasisWater,
  buildStageCourse,
  checkHurdleHit,
  isInsideOasisWater,
  resolveCourseCollision,
} from './terrain';
import { ProceduralTextureSet, createProceduralTextures } from './textures';
import {
  BoostData,
  CameraMode,
  ControlInput,
  GameMode,
  HORSE_CATALOG,
  HorseSkin,
  HudSnapshot,
  MinimapEntity,
  RIDER_CATALOG,
  RiderSkin,
  STAGES,
  TimePreset,
  WORLD_HALF_X,
} from './types';

const PI2 = Math.PI * 2;
const BEST_TIMES_KEY = 'kiro_desert_stage_best_times_v1';
const PROFILE_KEY = 'kiro_desert_profile_v1';

interface SavedProfile {
  coins: number;
  ownedRiders: string[];
  ownedHorses: string[];
  selectedRiderId: string;
  selectedHorseId: string;
  bestTimes: Record<number, number>;
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface PlayerState {
  x: number;
  y: number;
  z: number;
  vy: number;
  a: number;
  v: number;
  prevV: number;
  accel: number;
  turnDir: number;
  slopeAngle: number;
  stamina: number;
  boostTimer: number;
  stumbleTimer: number;
  landComp: number;
  phase: number;
  strideAccum: number;
  beatIndex: number;
  snortCooldown: number;
}

export class KiroDesertEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLost?: () => void;

  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private resizeObserver: ResizeObserver | null = null;
  private activeTouchId: number | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sky: Sky;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private stars: THREE.Points;
  private ambientWindParticles: THREE.Points;
  private dustPoints: THREE.Points;
  private dustPool: Particle[] = [];

  private textures: ProceduralTextureSet;
  private sharedMats: SharedModelMaterials;
  private audio = new DesertAudio();

  // Dynamic per-stage world objects
  private worldGroup = new THREE.Group();
  private course!: ActiveCourse;
  private horseRig: HorseRig | null = null;
  private stormRig: StormWallRig | null = null;
  private torchLights: THREE.PointLight[] = [];
  private flames: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];
  private pennants: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  private oasisWaters: THREE.MeshPhysicalMaterial[] = [];
  private palmCrowns: Array<{ obj: THREE.Object3D; phase: number }> = [];
  private finishRing: THREE.Mesh | null = null;
  private boostMeshes: Array<{ data: BoostData; mesh: THREE.Group }> = [];
  private checkpointPassed: boolean[] = [];

  private stageIndex = 0;
  private mode: GameMode = 'title';
  private elapsedSec = 0;
  private bestTimes: Record<number, number> = {};
  private coins = 200;
  private runCoins = 0;
  private ownedRiders: string[] = ['nomad'];
  private ownedHorses: string[] = ['bay'];
  private selectedRiderId = 'nomad';
  private selectedHorseId = 'bay';
  private previewRiderId: string | null = null;
  private previewHorseId: string | null = null;
  private garageOpen = false;
  private simTime = 0;
  private dayT = STAGES[0].defaultDayT;
  private timePreset: TimePreset = 'auto';
  private cameraMode: CameraMode = 'chase';
  private stormZ = 0;
  private stormDanger = 0;
  private lightningFlash = 0;
  private lightningTimer = 5.5;
  private shake = 0;
  private hitShakeFlash = 0;
  private cameraYawOffset = 0;
  private cameraPitchOffset = 0;
  private isDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private hudEmitAccum = 0;
  private toast: { id: number; text: string; tone: 'info' | 'warn' | 'gold'; timer: number } | null = null;
  private nextToastId = 1;

  private keys: Record<string, boolean> = {};
  private touchInput: ControlInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    lookBack: false,
    touchMode: false,
    touchActive: false,
    touchSteer: 0,
    touchThrottle: 0,
  };
  private queuedJump = false;

  private player: PlayerState = {
    x: WORLD_HALF_X,
    y: 0,
    z: 0,
    vy: 0,
    a: -Math.PI / 2,
    v: 0,
    prevV: 0,
    accel: 0,
    turnDir: 0,
    slopeAngle: 0,
    stamina: 100,
    boostTimer: 0,
    stumbleTimer: 0,
    landComp: 0,
    phase: 0,
    strideAccum: 0,
    beatIndex: 0,
    snortCooldown: 3,
  };

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;

  // Reusable scratch objects (zero GC)
  private readonly _sunVec = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _camLookAt = new THREE.Vector3();
  private readonly _camCurLook = new THREE.Vector3();
  private readonly _fogTargetColor = new THREE.Color();
  private readonly _sunColor = new THREE.Color();

  private readonly cDawnFog = new THREE.Color(0xdca87c);
  private readonly cNoonFog = new THREE.Color(0xe6cba0);
  private readonly cSunsetFog = new THREE.Color(0xc97b4c);
  private readonly cNightFog = new THREE.Color(0x162033);
  private readonly cStormFog = new THREE.Color();

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLost?: () => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLost = onContextLost;

    try {
      const savedProfile = localStorage.getItem(PROFILE_KEY);
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile) as Partial<SavedProfile>;
        if (typeof parsed.coins === 'number') this.coins = Math.max(0, Math.floor(parsed.coins));
        if (Array.isArray(parsed.ownedRiders) && parsed.ownedRiders.length > 0) this.ownedRiders = parsed.ownedRiders;
        if (Array.isArray(parsed.ownedHorses) && parsed.ownedHorses.length > 0) this.ownedHorses = parsed.ownedHorses;
        if (typeof parsed.selectedRiderId === 'string') this.selectedRiderId = parsed.selectedRiderId;
        if (typeof parsed.selectedHorseId === 'string') this.selectedHorseId = parsed.selectedHorseId;
        if (parsed.bestTimes && typeof parsed.bestTimes === 'object') this.bestTimes = parsed.bestTimes;
      } else {
        const oldBest = localStorage.getItem(BEST_TIMES_KEY);
        if (oldBest) this.bestTimes = JSON.parse(oldBest);
      }
    } catch {
      this.bestTimes = {};
    }
    if (!this.ownedRiders.includes('nomad')) this.ownedRiders.push('nomad');
    if (!this.ownedHorses.includes('bay')) this.ownedHorses.push('bay');
    if (!this.ownedRiders.includes(this.selectedRiderId)) this.selectedRiderId = 'nomad';
    if (!this.ownedHorses.includes(this.selectedHorseId)) this.selectedHorseId = 'bay';

    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && Math.min(window.innerWidth, window.innerHeight) < 900);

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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const maxPr = this.isSoftwareGl ? 1 : this.isMobile ? 1.35 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(STAGES[0].fogColor, 0.0011);
    this.camera = new THREE.PerspectiveCamera(58, w / Math.max(1, h), 0.5, this.isMobile ? 5400 : 6500);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.sky = new Sky();
    this.sky.scale.setScalar(4500);
    const skyU = this.sky.material.uniforms;
    skyU['turbidity'].value = 7;
    skyU['rayleigh'].value = 2.4;
    skyU['mieCoefficient'].value = 0.006;
    skyU['mieDirectionalG'].value = 0.82;
    this.scene.add(this.sky);

    this.sunLight = new THREE.DirectionalLight(0xffd29a, 2.35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shSize = this.isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(shSize, shSize);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    Object.assign(this.sunLight.shadow.camera, {
      left: -85,
      right: 85,
      top: 85,
      bottom: -85,
      near: 10,
      far: 420,
    });
    this.scene.add(this.sunLight, this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0xc2dcf8, 0xa0703e, 0.68);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0x9bc4ec, 0.5);
    this.rimLight.position.set(-1, 0.55, -1);
    this.scene.add(this.rimLight);

    this.stars = this.buildStarfield();
    this.scene.add(this.stars);

    this.textures = createProceduralTextures(this.renderer);
    this.sharedMats = createSharedMaterials(this.textures);

    this.ambientWindParticles = this.buildWindParticles();
    this.scene.add(this.ambientWindParticles);

    const dustSys = this.buildDustPool(this.isMobile ? 96 : 180);
    this.dustPoints = dustSys.points;
    this.dustPool = dustSys.pool;
    this.scene.add(this.dustPoints);

    this.scene.add(this.worldGroup);

    // Load Stage 1 initially
    this.loadStage(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private clearStageGroup(): void {
    if (this.horseRig) {
      this.worldGroup.remove(this.horseRig.root);
      this.horseRig.dispose();
      this.horseRig = null;
    }
    if (this.stormRig) {
      this.worldGroup.remove(this.stormRig.group);
      this.stormRig.dispose();
      this.stormRig = null;
    }
    this.worldGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mm) => {
          if (
            mm &&
            mm !== this.sharedMats.steel &&
            mm !== this.sharedMats.brass &&
            mm !== this.sharedMats.leather &&
            mm !== this.sharedMats.darkWood &&
            mm !== this.sharedMats.hoof &&
            mm !== this.sharedMats.stone &&
            mm !== this.sharedMats.rock &&
            mm !== this.sharedMats.tent &&
            mm !== this.sharedMats.rug &&
            mm !== this.sharedMats.palmTrunk &&
            mm !== this.sharedMats.palmLeaf &&
            mm !== this.sharedMats.banner &&
            mm !== this.sharedMats.shadowMat
          ) {
            mm.dispose();
          }
        });
      }
    });
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.torchLights.length = 0;
    this.flames.length = 0;
    this.pennants.length = 0;
    this.oasisWaters.length = 0;
    this.palmCrowns.length = 0;
    this.boostMeshes.length = 0;
    this.finishRing = null;
  }

  private loadStage(idx: number): void {
    this.stageIndex = clamp(idx, 0, STAGES.length - 1);
    const stage = STAGES[this.stageIndex];
    this.clearStageGroup();

    this.course = buildStageCourse(stage);
    this.dayT = stage.defaultDayT;
    this.timePreset = 'auto';
    this.cStormFog.setHex(stage.stormColor);
    (this.scene.fog as THREE.FogExp2).color.setHex(stage.fogColor);

    // 1. Repeating hills terrain
    this.worldGroup.add(buildDesertTerrain(this.course, this.textures));

    // 2. Flanking sandstone mesas
    for (const c of this.course.canyons) {
      const mesa = createMesa(c, this.sharedMats);
      mesa.position.set(c.x, this.course.heightAt(c.x, c.z), c.z);
      mesa.rotation.y = c.rot;
      this.worldGroup.add(mesa);
    }

    // 3. Starting caravan camp
    [
      { dx: -34, dz: 26, rot: 0.35 },
      { dx: 36, dz: 22, rot: -0.45 },
      { dx: -44, dz: -18, rot: 0.9 },
      { dx: 42, dz: -12, rot: -0.8 },
    ].forEach((t) => {
      const tx = WORLD_HALF_X + t.dx;
      const tz = this.course.startZ + t.dz;
      const tent = createTent(this.sharedMats);
      tent.position.set(tx, this.course.heightAt(tx, tz), tz);
      tent.rotation.y = t.rot;
      this.worldGroup.add(tent);
    });

    // 4. Valley oases
    this.course.oases.forEach((o, oi) => {
      const { mesh: wMesh, material: wMat } = buildOasisWater(this.course, o);
      this.worldGroup.add(wMesh);
      this.oasisWaters.push(wMat);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI2 + oi * 0.4;
        const dist = o.r + 6 + (i % 2) * 8;
        const px = o.x + Math.cos(a) * dist;
        const pz = o.z + Math.sin(a) * dist;
        const palm = createPalmTree(this.sharedMats, 0.85 + (i % 3) * 0.18);
        palm.position.set(px, this.course.heightAt(px, pz) - 0.3, pz);
        palm.rotation.y = Math.random() * PI2;
        this.worldGroup.add(palm);
        const crown = palm.getObjectByName('crown');
        if (crown) this.palmCrowns.push({ obj: crown, phase: Math.random() * PI2 });
      }
      const bx = o.x + (o.x < WORLD_HALF_X ? o.r + 8 : -o.r - 8);
      const br = createBrazier(this.sharedMats);
      br.group.position.set(bx, this.course.heightAt(bx, o.z), o.z);
      this.worldGroup.add(br.group);
      this.flames.push({ mesh: br.flame, phase: oi * 1.3, baseY: 3.95 });
    });

    // 5. Hilltop Checkpoint Gates
    this.course.checkpoints.forEach((cp) => {
      const gate = createCheckpointGate(this.sharedMats);
      gate.group.position.set(cp.x, this.course.heightAt(cp.x, cp.z), cp.z);
      gate.group.rotation.y = cp.rot;
      this.worldGroup.add(gate.group);
      gate.pennants.forEach((pen, i) => this.pennants.push({ mesh: pen, phase: cp.index * 1.1 + i }));
      gate.flames.forEach((fl, i) => this.flames.push({ mesh: fl, phase: cp.index * 0.9 + i, baseY: 3.95 }));
    });
    this.checkpointPassed = this.course.checkpoints.map(() => false);

    // 6. Jumpable hurdles
    for (const h of this.course.hurdles) {
      const m = createHurdle(h, this.sharedMats);
      m.position.set(h.x, this.course.heightAt(h.x, h.z), h.z);
      m.rotation.y = h.rot;
      this.worldGroup.add(m);
    }

    // 7. Golden wind-boost rings
    for (const b of this.course.boosts) {
      const mesh = createBoostRing();
      mesh.position.set(b.x, this.course.heightAt(b.x, b.z) + 5.2, b.z);
      this.worldGroup.add(mesh);
      this.boostMeshes.push({ data: b, mesh });
    }

    // 8. Monumental Finish Sanctuary
    const sanctuary = createFinishSanctuary(this.sharedMats);
    sanctuary.group.position.set(WORLD_HALF_X, this.course.heightAt(WORLD_HALF_X, this.course.finishZ), this.course.finishZ);
    this.worldGroup.add(sanctuary.group);
    this.finishRing = sanctuary.glyphRing;
    sanctuary.pennants.forEach((pen, i) => this.pennants.push({ mesh: pen, phase: i * 1.7 }));

    const fLight = new THREE.PointLight(0xffcf65, 16, 130, 1.4);
    fLight.position.set(WORLD_HALF_X, this.course.heightAt(WORLD_HALF_X, this.course.finishZ) + 18, this.course.finishZ);
    this.worldGroup.add(fLight);
    this.torchLights.push(fLight);

    // 9. Customized Realistic Arabian Horse + Rider
    this.horseRig = createRealisticArabianHorse(this.sharedMats, this.getActiveHorseSkin(), this.getActiveRiderSkin());
    this.worldGroup.add(this.horseRig.root);

    // 10. 3D Volumetric Haboob Sandstorm Wall
    this.stormRig = createStormWall(this.textures.dustSprite, stage.stormColor, this.isMobile);
    this.stormZ = this.course.startZ + stage.stormStartGap;
    this.stormRig.group.position.set(WORLD_HALF_X, 0, this.stormZ);
    this.worldGroup.add(this.stormRig.group);

    // Reset player state
    const horse = this.getActiveHorseSkin();
    const p = this.player;
    p.x = WORLD_HALF_X;
    p.z = this.course.startZ;
    p.y = this.course.heightAt(p.x, p.z);
    p.vy = 0;
    p.a = -Math.PI / 2;
    p.v = 0;
    p.prevV = 0;
    p.accel = 0;
    p.turnDir = 0;
    p.slopeAngle = 0;
    p.stamina = horse.maxStamina;
    p.boostTimer = 0;
    p.stumbleTimer = 0;
    p.landComp = 0;
    p.phase = 0;
    p.strideAccum = 0;
    p.beatIndex = 0;
    p.snortCooldown = 2.8;

    this.elapsedSec = 0;
    this.runCoins = 0;
    this.stormDanger = 0;
    this.lightningFlash = 0;
    this.shake = 0;
    this.hitShakeFlash = 0;
    this.cameraYawOffset = 0;
    this.cameraPitchOffset = 0;
    this._camCurLook.set(p.x, p.y + 4.8, p.z);
    this.animateHorseRig(0.016, true);
  }

  private saveProfile(): void {
    try {
      const payload: SavedProfile = {
        coins: this.coins,
        ownedRiders: this.ownedRiders,
        ownedHorses: this.ownedHorses,
        selectedRiderId: this.selectedRiderId,
        selectedHorseId: this.selectedHorseId,
        bestTimes: this.bestTimes,
      };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }

  private getEquippedRiderSkin(): RiderSkin {
    return RIDER_CATALOG.find((r) => r.id === this.selectedRiderId) ?? RIDER_CATALOG[0];
  }

  private getEquippedHorseSkin(): HorseSkin {
    return HORSE_CATALOG.find((h) => h.id === this.selectedHorseId) ?? HORSE_CATALOG[0];
  }

  private getActiveRiderSkin(): RiderSkin {
    const id = this.garageOpen && this.previewRiderId ? this.previewRiderId : this.selectedRiderId;
    return RIDER_CATALOG.find((r) => r.id === id) ?? RIDER_CATALOG[0];
  }

  private getActiveHorseSkin(): HorseSkin {
    const id = this.garageOpen && this.previewHorseId ? this.previewHorseId : this.selectedHorseId;
    return HORSE_CATALOG.find((h) => h.id === id) ?? HORSE_CATALOG[0];
  }

  private rebuildHorseRig(): void {
    if (this.horseRig) {
      this.worldGroup.remove(this.horseRig.root);
      this.horseRig.dispose();
    }
    this.horseRig = createRealisticArabianHorse(this.sharedMats, this.getActiveHorseSkin(), this.getActiveRiderSkin());
    this.worldGroup.add(this.horseRig.root);
    this.player.stamina = Math.min(this.player.stamina, this.getActiveHorseSkin().maxStamina);
    this.animateHorseRig(0.016, this.mode !== 'playing');
  }

  private buildStarfield(): THREE.Points {
    const count = 850;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * PI2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * 3200;
      pos[i * 3 + 1] = Math.cos(phi) * 3200;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * 3200;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xfef5dc, size: 6, transparent: true, opacity: 0, depthWrite: false })
    );
  }

  private buildWindParticles(): THREE.Points {
    const count = this.isMobile ? 420 : 950;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.textures.dustSprite,
        color: 0xe3ba84,
        size: 2.2,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    pts.frustumCulled = false;
    return pts;
  }

  private buildDustPool(count: number): { points: THREE.Points; pool: Particle[] } {
    const pos = new Float32Array(count * 3);
    const pool: Particle[] = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] = -999;
      pool.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, active: false });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.textures.dustSprite,
        color: 0xe8c48a,
        size: 3.1,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    points.frustumCulled = false;
    return { points, pool };
  }

  private spawnDust(x: number, y: number, z: number, count = 3, spread = 1.6, speed = 4): void {
    let spawned = 0;
    for (let i = 0; i < this.dustPool.length && spawned < count; i++) {
      const pt = this.dustPool[i];
      if (!pt.active) {
        pt.active = true;
        pt.x = x + (Math.random() - 0.5) * spread;
        pt.y = y + 0.35 + Math.random() * 0.4;
        pt.z = z + (Math.random() - 0.5) * spread;
        pt.vx = (Math.random() - 0.5) * speed;
        pt.vy = 1.8 + Math.random() * 3.0;
        pt.vz = (Math.random() - 0.5) * speed + 2.5;
        pt.life = 0.6 + Math.random() * 0.4;
        pt.maxLife = pt.life;
        spawned++;
      }
    }
  }

  // ============ Public API ============
  public selectStage(idx: number): void {
    this.audio.unlock();
    this.loadStage(idx);
    this.emitHud();
  }

  public setGarageOpen(open: boolean): void {
    this.audio.unlock();
    this.garageOpen = open;
    if (!open) {
      this.previewRiderId = null;
      this.previewHorseId = null;
      this.rebuildHorseRig();
    }
    this.emitHud();
  }

  public previewRider(id: string): void {
    this.audio.unlock();
    this.previewRiderId = id;
    if (this.ownedRiders.includes(id)) {
      this.selectedRiderId = id;
      this.saveProfile();
    }
    this.rebuildHorseRig();
    this.emitHud();
  }

  public previewHorse(id: string): void {
    this.audio.unlock();
    this.previewHorseId = id;
    if (this.ownedHorses.includes(id)) {
      this.selectedHorseId = id;
      this.saveProfile();
    }
    this.rebuildHorseRig();
    this.emitHud();
  }

  public buyRider(id: string): void {
    const skin = RIDER_CATALOG.find((r) => r.id === id);
    if (!skin) return;
    this.audio.unlock();
    if (this.ownedRiders.includes(id)) {
      this.selectedRiderId = id;
      this.previewRiderId = null;
      this.saveProfile();
      this.rebuildHorseRig();
      this.emitHud();
      return;
    }
    if (this.coins < skin.price) {
      this.showToast('رصيد العملات غير كافٍ — اجمع عملات من السباق!', 'warn');
      this.emitHud();
      return;
    }
    this.coins -= skin.price;
    this.ownedRiders.push(id);
    this.selectedRiderId = id;
    this.previewRiderId = null;
    this.saveProfile();
    this.audio.playChime(true);
    this.showToast(`تم شراء وتجهيز: ${skin.name}!`, 'gold');
    this.rebuildHorseRig();
    this.emitHud();
  }

  public buyHorse(id: string): void {
    const skin = HORSE_CATALOG.find((h) => h.id === id);
    if (!skin) return;
    this.audio.unlock();
    if (this.ownedHorses.includes(id)) {
      this.selectedHorseId = id;
      this.previewHorseId = null;
      this.saveProfile();
      this.rebuildHorseRig();
      this.emitHud();
      return;
    }
    if (this.coins < skin.price) {
      this.showToast('رصيد العملات غير كافٍ — اجمع عملات من السباق!', 'warn');
      this.emitHud();
      return;
    }
    this.coins -= skin.price;
    this.ownedHorses.push(id);
    this.selectedHorseId = id;
    this.previewHorseId = null;
    this.saveProfile();
    this.audio.playWhinny(true);
    this.audio.playChime(true);
    this.showToast(`تم شراء وتجهيز الجواد: ${skin.name}!`, 'gold');
    this.rebuildHorseRig();
    this.emitHud();
  }

  public startGame(stageIdx?: number): void {
    this.audio.unlock();
    this.garageOpen = false;
    this.previewRiderId = null;
    this.previewHorseId = null;
    this.loadStage(stageIdx !== undefined ? stageIdx : this.stageIndex);
    this.mode = 'playing';
    this.audio.playWhinny(true);
    const st = STAGES[this.stageIndex];
    this.showToast(`المرحلة ${st.number}: ${st.name} — انطلق قبل العاصفة!`, 'gold');
    this.emitHud();
  }

  public nextStage(): void {
    const next = (this.stageIndex + 1) % STAGES.length;
    this.startGame(next);
  }

  public restartGame(): void {
    this.startGame(this.stageIndex);
  }

  public goToTitle(): void {
    this.mode = 'title';
    this.garageOpen = false;
    this.previewRiderId = null;
    this.previewHorseId = null;
    this.loadStage(this.stageIndex);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.emitHud();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public setCameraMode(cm: CameraMode): void {
    this.cameraMode = cm;
    this.cameraYawOffset = 0;
    this.cameraPitchOffset = 0;
    this.emitHud();
  }

  public setTimePreset(preset: TimePreset): void {
    this.timePreset = preset;
    this.emitHud();
  }

  public setTouchInput(partial: Partial<ControlInput>): void {
    this.audio.unlock();
    if (partial.jump) this.queuedJump = true;
    Object.assign(this.touchInput, partial);
  }

  private showToast(text: string, tone: 'info' | 'warn' | 'gold' = 'info'): void {
    this.toast = { id: this.nextToastId++, text, tone, timer: 3.4 };
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.handleResize);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    el.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    el.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    el.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', this.handleTouchEnd, { passive: true });
    el.addEventListener('webglcontextlost', this.handleContextLost, false);
  }

  private handleTouchStart = (e: TouchEvent): void => {
    if (this.mode !== 'playing' || this.touchInput.touchMode) return;
    this.audio.unlock();
    if (this.activeTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.lastDragX = t.clientX;
      this.lastDragY = t.clientY;
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.activeTouchId === null || this.mode !== 'playing' || this.touchInput.touchMode) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeTouchId) {
        this.cameraYawOffset = clamp(this.cameraYawOffset - (t.clientX - this.lastDragX) * 0.0065, -2.5, 2.5);
        this.cameraPitchOffset = clamp(this.cameraPitchOffset + (t.clientY - this.lastDragY) * 0.0045, -0.25, 0.65);
        this.lastDragX = t.clientX;
        this.lastDragY = t.clientY;
        break;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeTouchId) {
        this.activeTouchId = null;
        break;
      }
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.mode !== 'playing' || this.touchInput.touchMode) return;
    this.audio.unlock();
    if (e.button === 0) {
      this.isDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private handleMouseUp = (): void => {
    this.isDragging = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.isDragging || this.mode !== 'playing') return;
    this.cameraYawOffset = clamp(this.cameraYawOffset - (e.clientX - this.lastDragX) * 0.0055, -2.5, 2.5);
    this.cameraPitchOffset = clamp(this.cameraPitchOffset + (e.clientY - this.lastDragY) * 0.004, -0.25, 0.65);
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      this.touchInput.touchMode = false;
    }
    this.audio.unlock();
    this.keys[code] = true;
    if ((code === 'Space' || code === 'KeyE') && this.mode === 'playing') this.queuedJump = true;
    if ((code === 'KeyP' || code === 'Escape') && (this.mode === 'playing' || this.mode === 'paused')) {
      this.togglePause();
    }
    if (code === 'Enter' && (this.mode === 'gameover' || this.mode === 'title')) this.startGame();
    if (code === 'Enter' && this.mode === 'victory') this.nextStage();
    if (code === 'KeyM') this.toggleMute();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleResize = (): void => {
    const vv = window.visualViewport;
    const w = this.container.clientWidth || (vv ? vv.width : window.innerWidth);
    const h = this.container.clientHeight || (vv ? vv.height : window.innerHeight);
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private stepSimulation(dt: number): void {
    this.simTime += dt;

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    for (const mat of this.oasisWaters) {
      if (mat.userData.uniforms?.uTime) mat.userData.uniforms.uTime.value = this.simTime;
    }
    for (const p of this.palmCrowns) {
      p.obj.rotation.z =
        Math.sin(this.simTime * (1.8 + this.stormDanger * 3.0) + p.phase) * (0.06 + this.stormDanger * 0.14);
    }
    for (const pen of this.pennants) {
      pen.mesh.rotation.y = Math.sin(this.simTime * (5.5 + this.stormDanger * 6) + pen.phase) * 0.24 - 0.15;
    }
    for (const fl of this.flames) {
      const flick = 0.85 + Math.sin(this.simTime * 15 + fl.phase) * 0.2 + Math.cos(this.simTime * 23) * 0.1;
      fl.mesh.scale.set(1, flick * 1.15, 1);
      fl.mesh.position.y = fl.baseY + (flick - 1) * 0.45;
    }
    for (const b of this.boostMeshes) {
      if (!b.data.collected) {
        b.mesh.rotation.y += dt * 2.2;
        b.mesh.rotation.z = Math.sin(this.simTime * 3 + b.data.id) * 0.18;
      }
    }
    if (this.finishRing) this.finishRing.rotation.z = this.simTime * 0.7;

    if (this.timePreset === 'auto') {
      this.dayT = this.course.stage.defaultDayT;
    } else if (this.timePreset === 'dawn') this.dayT = 0.04;
    else if (this.timePreset === 'noon') this.dayT = 0.25;
    else if (this.timePreset === 'sunset') this.dayT = 0.46;
    else if (this.timePreset === 'night') this.dayT = 0.72;

    const sunAngle = this.dayT * PI2;
    const elevDeg = Math.sin(sunAngle) * 68;
    const sunAmt = clamp(Math.sin(sunAngle), 0, 1);
    const nightAmt = clamp(1 - sunAmt * 3.8, 0, 1);

    if (this.mode === 'playing') {
      this.elapsedSec += dt;
      this.updatePlayer(dt);
      this.updateStormWall(dt);
    } else {
      this.animateStormWall(dt);
      this.animateHorseRig(dt, true);
    }

    this.updateAtmosphere(elevDeg, sunAmt, nightAmt, dt);
    this.updateParticles(dt);
    this.audio.updateAmbience(this.stormDanger, clamp(Math.abs(this.player.v) / 68, 0, 1));

    this.shake = THREE.MathUtils.damp(this.shake, 0, 7, dt);
    this.hitShakeFlash = Math.max(0, this.hitShakeFlash - dt * 2.4);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.2);

    this.updateCamera(dt);
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const rider = this.getEquippedRiderSkin();
    const horse = this.getEquippedHorseSkin();
    const maxStamina = horse.maxStamina;

    const touchActive = !!this.touchInput.touchActive;
    const touchSteer = clamp(this.touchInput.touchSteer ?? 0, -1, 1);
    const touchThrottle = clamp(this.touchInput.touchThrottle ?? 0, 0, 1);

    const keyForward = !!(this.keys.KeyW || this.keys.ArrowUp);
    const keyBackward = !!(this.keys.KeyS || this.keys.ArrowDown);
    const keyLeft = !!(this.keys.KeyA || this.keys.ArrowLeft);
    const keyRight = !!(this.keys.KeyD || this.keys.ArrowRight);
    const keySprint = !!(this.keys.ShiftLeft || this.keys.ShiftRight);

    const forward = keyForward || touchActive || !!this.touchInput.forward;
    const backward = keyBackward || !!this.touchInput.backward;
    const left = keyLeft || !!this.touchInput.left;
    const right = keyRight || !!this.touchInput.right;
    const sprint = keySprint || (touchActive && touchThrottle >= 0.72) || !!this.touchInput.sprint;

    const steerRate = 2.45 * (1 - clamp(Math.abs(p.v) / 170, 0, 0.3));
    let turnDir = 0;
    if (left) {
      p.a -= steerRate * dt;
      turnDir = -1;
    } else if (right) {
      p.a += steerRate * dt;
      turnDir = 1;
    } else if (Math.abs(touchSteer) > 0.04) {
      // Direct analog steering from mobile finger direction!
      p.a += steerRate * touchSteer * 1.15 * dt;
      turnDir = touchSteer;
    }
    p.turnDir = THREE.MathUtils.damp(p.turnDir, turnDir, 10, dt);

    if (p.boostTimer > 0) p.boostTimer -= dt;
    if (p.stumbleTimer > 0) p.stumbleTimer -= dt;

    const canSprint = sprint && p.stamina > 6;
    const inWater = isInsideOasisWater(this.course, p.x, p.z, -1);

    // Repeating hills slope physics: downhill speeds you up, uphill demands sprint!
    const slope = this.course.slopeAt(p.x, p.z, p.a);
    p.slopeAngle = THREE.MathUtils.damp(p.slopeAngle, slope, 7, dt);
    const slopeBonus = clamp(-slope * 22, -8, 12);

    let maxSpeed = 0;
    if (p.boostTimer > 0) maxSpeed = 78 + horse.speedBonus + Math.max(0, slopeBonus * 0.5);
    else if (forward && canSprint) maxSpeed = 63 + horse.speedBonus + slopeBonus;
    else if (forward) {
      const th = touchActive && !keyForward ? Math.max(0.75, touchThrottle) : 1;
      maxSpeed = (48 + horse.speedBonus * 0.72 + slopeBonus) * th;
    }
    if (p.stumbleTimer > 0) maxSpeed = Math.min(maxSpeed, 24 + horse.speedBonus * 0.35);
    if (inWater) maxSpeed *= 0.88;

    if (p.boostTimer > 0) {
      if (this.touchInput.touchMode && !touchActive && !keyForward) {
        p.v *= Math.exp(-9.0 * dt);
        if (Math.abs(p.v) < 1.2) p.v = 0;
      } else {
        p.v = Math.min(maxSpeed, p.v + (74 + horse.accelBonus) * dt);
      }
    } else if (forward) {
      const accel = (canSprint ? 54 : 40) + horse.accelBonus + (slope < -0.05 ? 14 : 0);
      if (p.v < maxSpeed) p.v = Math.min(maxSpeed, p.v + accel * dt);
      else p.v = THREE.MathUtils.damp(p.v, maxSpeed, 3.2, dt);
    } else if (backward) {
      p.v = Math.max(-14, p.v - 46 * dt);
    } else if (this.touchInput.touchMode) {
      // Crisp immediate stop when player lifts finger off the phone screen!
      p.v *= Math.exp(-10.5 * dt);
      if (Math.abs(p.v) < 1.5) p.v = 0;
    } else {
      p.v *= Math.exp(-2.1 * dt);
      if (Math.abs(p.v) < 0.25) p.v = 0;
    }

    if (p.boostTimer > 0) p.stamina = Math.min(maxStamina, p.stamina + 28 * rider.staminaRegenMult * dt);
    else if (canSprint && forward) p.stamina -= 14 * rider.staminaDrainMult * dt;
    else p.stamina += 12 * rider.staminaRegenMult * dt;
    p.stamina = clamp(p.stamina, 0, maxStamina);

    // Jump with expressive audio + horse/rider jump bonuses!
    const groundY = this.course.heightAt(p.x, p.z);
    if (this.queuedJump) {
      this.queuedJump = false;
      if (p.y <= groundY + 0.35 && Math.abs(p.vy) < 3) {
        p.vy = 24 + horse.jumpBonus + rider.jumpBonus;
        this.audio.playJump();
        this.spawnDust(p.x, groundY, p.z, 9, 3.4, 7);
      }
    }
    p.vy -= 50 * dt;
    p.y += p.vy * dt;

    const nx = p.x + Math.cos(p.a) * p.v * dt;
    const nz = p.z + Math.sin(p.a) * p.v * dt;
    const col = resolveCourseCollision(this.course, nx, nz, 4.2);
    p.x = col.x;
    p.z = col.z;
    if (col.hit && p.v > 28) p.v *= 0.9;

    if (checkHurdleHit(this.course, p.x, p.y, p.z) && p.stumbleTimer <= 0) {
      p.stumbleTimer = 0.72 * rider.stumbleMult;
      p.v *= 0.42 + (1 - rider.stumbleMult) * 0.35;
      this.shake = 0.9;
      this.hitShakeFlash = 0.55;
      this.audio.playBump();
      this.spawnDust(p.x, this.course.heightAt(p.x, p.z), p.z, 10, 4, 8);
      this.showToast('تعثّرت بحاجز! اقفز فوقه بزر مسافة أو E', 'warn');
    }

    const newGroundY = this.course.heightAt(p.x, p.z);
    if (p.y <= newGroundY) {
      if (p.vy < -12) {
        p.landComp = 1.0;
        this.spawnDust(p.x, newGroundY, p.z, 10, 3.8, 7);
        this.audio.playLand(clamp(Math.abs(p.vy) / 22, 0.5, 1.2), inWater);
        this.shake = Math.max(this.shake, 0.3);
      }
      p.y = newGroundY;
      p.vy = 0;
    }
    p.landComp *= Math.exp(-9 * dt);

    // 3-beat gallop hoofbeats synced with speed & surface
    const absV = Math.abs(p.v);
    p.phase += absV * dt * 0.34;
    if (absV > 5 && p.y <= newGroundY + 0.35) {
      const beatPeriod = clamp(0.45 - (absV / 88) * 0.27, 0.12, 0.48);
      p.strideAccum += dt;
      if (p.strideAccum >= beatPeriod) {
        p.strideAccum -= beatPeriod;
        this.audio.playHoof(clamp(absV / 64, 0.15, 1.0), p.beatIndex, inWater);
        const sideOff = p.beatIndex === 0 ? -0.9 : p.beatIndex === 1 ? 0.9 : 0;
        this.spawnDust(
          p.x - Math.cos(p.a) * 1.9 - Math.sin(p.a) * sideOff,
          newGroundY,
          p.z - Math.sin(p.a) * 1.9 + Math.cos(p.a) * sideOff,
          absV > 38 ? 4 : 2,
          1.6,
          5
        );
        p.beatIndex = (p.beatIndex + 1) % 3;
      }
    }

    p.snortCooldown -= dt;
    if (p.snortCooldown <= 0 && absV > 40) {
      this.audio.playHorseSnort(clamp(absV / 70, 0.4, 0.9));
      p.snortCooldown = 4.2 + Math.random() * 3.5;
    }

    if (this.course.oases.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r + 16)) {
      p.stamina = Math.min(maxStamina, p.stamina + 34 * rider.staminaRegenMult * dt);
    }

    for (const b of this.boostMeshes) {
      if (b.data.collected) continue;
      if (Math.hypot(p.x - b.data.x, p.z - b.data.z) < 11.5) {
        b.data.collected = true;
        b.mesh.visible = false;
        p.boostTimer = 2.6 + rider.boostExtraSec;
        p.stamina = maxStamina;
        const gained = Math.round(25 * rider.coinMult);
        this.runCoins += gained;
        this.coins += gained;
        this.saveProfile();
        this.audio.playBoost();
        this.showToast(`اندفاعة ريح! +${gained} عملة ذهبية`, 'gold');
        this.spawnDust(b.data.x, newGroundY + 2, b.data.z, 14, 5, 10);
      }
    }

    this.course.checkpoints.forEach((cp, idx) => {
      if (!this.checkpointPassed[idx] && p.z < cp.z) {
        this.checkpointPassed[idx] = true;
        p.stamina = Math.min(maxStamina, p.stamina + 30);
        const gained = Math.round(35 * rider.coinMult);
        this.runCoins += gained;
        this.coins += gained;
        this.saveProfile();
        this.audio.playCheckpoint();
        this.showToast(`بوابة ${idx + 1}/${this.course.checkpoints.length} · +${gained} عملة`, 'info');
      }
    });

    p.accel = (p.v - p.prevV) / Math.max(0.001, dt);
    p.prevV = p.v;

    this.animateHorseRig(dt, false);

    if (p.z <= this.course.finishZ + 26 && Math.abs(p.x - WORLD_HALF_X) < this.course.finishR + 20) {
      this.mode = 'victory';
      this.audio.playWhinny(true);
      this.audio.playChime(true);
      const reward = Math.round(this.course.stage.rewardCoins * rider.coinMult);
      this.runCoins += reward;
      this.coins += reward;
      const prevBest = this.bestTimes[this.stageIndex];
      if (prevBest === undefined || this.elapsedSec < prevBest) {
        this.bestTimes[this.stageIndex] = Math.round(this.elapsedSec);
      }
      this.saveProfile();
      this.showToast(`أتممت المرحلة ${this.course.stage.number}! +${reward} عملة ذهبية`, 'gold');
      this.emitHud();
    }
  }

  private updateStormWall(dt: number): void {
    const p = this.player;
    const st = this.course.stage;
    const progress = clamp((this.course.startZ - p.z) / st.length, 0, 1);
    const stormSpd = THREE.MathUtils.lerp(st.stormBaseSpeed, st.stormMaxSpeed, progress);
    this.stormZ -= stormSpd * dt;

    const maxGap = 240;
    if (this.stormZ > p.z + maxGap) {
      this.stormZ = THREE.MathUtils.damp(this.stormZ, p.z + maxGap, 0.9, dt);
    }

    const gap = this.stormZ - p.z;
    this.stormDanger = clamp(1 - (gap - 12) / 210, 0, 1);
    this.animateStormWall(dt);

    if (this.stormDanger > 0.6) {
      this.shake = Math.max(this.shake, (this.stormDanger - 0.6) * 0.45);
    }

    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningFlash = 0.85;
      this.lightningTimer = (this.stageIndex === 2 ? 3.5 : 6.0) + Math.random() * 5.0;
      if (this.stormDanger > 0.25 || this.stageIndex === 2) {
        this.audio.playThunder();
      }
    }

    if (this.stormZ <= p.z + 8) {
      this.mode = 'gameover';
      const rider = this.getEquippedRiderSkin();
      const consolation = Math.round(progress * st.rewardCoins * 0.35 * rider.coinMult);
      if (consolation > 0) {
        this.runCoins += consolation;
        this.coins += consolation;
        this.saveProfile();
      }
      this.audio.playChime(false);
      this.showToast('ابتلعتك العاصفة الرملية!', 'warn');
      this.emitHud();
    }
  }

  private animateStormWall(dt: number): void {
    if (!this.stormRig) return;
    const rig = this.stormRig;
    const groundY = this.course.heightAt(this.player.x, Math.min(this.course.startZ + 120, this.stormZ));
    rig.group.position.set(
      THREE.MathUtils.damp(rig.group.position.x, this.player.x, 1.5, dt),
      groundY * 0.35,
      this.stormZ
    );

    // Billowing churning 3D cloud domes
    for (const l of rig.lobes) {
      const t = this.simTime * l.speed + l.phase;
      l.mesh.position.y = l.baseY + Math.sin(t) * 7.5;
      l.mesh.position.x = l.baseX + Math.cos(t * 0.7) * 8;
      l.mesh.rotation.y += dt * 0.08 * (l.phase % 2 > 1 ? 1 : -1);
    }

    // Spinning dust-devil vortices
    for (let i = 0; i < rig.funnels.length; i++) {
      rig.funnels[i].rotation.y += dt * (2.6 + i * 0.35);
      rig.funnels[i].position.x = [-145, -48, 52, 150][i] + Math.sin(this.simTime * 0.9 + i) * 14;
    }

    // Internal lightning glow flash
    rig.flashLight.intensity = this.lightningFlash * 28;
    (rig.flashGlow.material as THREE.MeshBasicMaterial).opacity = this.lightningFlash * 0.42;

    // Dense rushing dust particles inside the front
    const arr = rig.frontParticles.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += 36 * dt;
      arr[i + 1] += Math.sin(this.simTime * 2.4 + i) * 8 * dt;
      if (arr[i] > 230) arr[i] -= 460;
      if (arr[i + 1] < 0) arr[i + 1] = 115;
      if (arr[i + 1] > 115) arr[i + 1] = 2;
    }
    rig.frontParticles.geometry.attributes.position.needsUpdate = true;
  }

  private animateHorseRig(dt: number, idle: boolean): void {
    const rig = this.horseRig;
    if (!rig) return;
    const p = this.player;
    const speed = idle ? 0 : clamp(Math.abs(p.v) / 62, 0, 1.25);
    const gy = this.course.heightAt(p.x, p.z);
    const airH = Math.max(0, p.y - gy);
    const airborne = airH > 0.5;
    const ph = idle ? this.simTime * 1.4 : p.phase;

    rig.root.position.set(p.x, p.y, p.z);
    rig.root.rotation.y = Math.PI / 2 - p.a;

    rig.shadowDisc.position.y = gy - p.y + 0.1;
    rig.shadowDisc.scale.setScalar(Math.max(0.55, 1 - airH * 0.04));

    const gallopBob = idle ? Math.sin(ph) * 0.06 : Math.sin(ph) * 0.48 * speed;
    rig.spineGroup.position.y = 3.18 + gallopBob - p.landComp * 0.72;

    // Align horse pitch realistically along climbing/descending hill slope!
    let targetPitch = -p.slopeAngle * 0.92 + clamp(-(p.accel) * 0.0024, -0.12, 0.12);
    if (airborne) targetPitch = clamp(-p.vy * 0.022, -0.38, 0.38);
    else if (!idle) targetPitch += Math.cos(ph) * 0.11 * speed;

    rig.spineGroup.rotation.x = THREE.MathUtils.damp(rig.spineGroup.rotation.x, targetPitch, 10, dt);
    rig.spineGroup.rotation.z = THREE.MathUtils.damp(
      rig.spineGroup.rotation.z,
      clamp(p.turnDir * speed * 0.24, -0.26, 0.26),
      10,
      dt
    );

    rig.frontBody.rotation.x = idle ? 0 : Math.sin(ph + 0.6) * 0.09 * speed;
    rig.rearBody.rotation.x = idle ? 0 : -Math.sin(ph + 0.6) * 0.1 * speed;

    rig.neckPivot.rotation.x = THREE.MathUtils.damp(
      rig.neckPivot.rotation.x,
      idle ? Math.sin(ph * 0.8) * 0.04 : speed * 0.35 + Math.cos(ph - 0.5) * 0.14 * speed,
      9,
      dt
    );
    rig.neckPivot.rotation.y = THREE.MathUtils.damp(rig.neckPivot.rotation.y, -p.turnDir * 0.22, 8, dt);

    rig.headPivot.rotation.x = idle ? Math.sin(ph * 0.9 + 0.5) * 0.05 : -speed * 0.14 + Math.sin(ph) * 0.1 * speed;

    const earFlick = Math.sin(this.simTime * 3.1) * 0.07;
    rig.ears[0].rotation.x = 0.24 + earFlick - speed * 0.18;
    rig.ears[1].rotation.x = 0.24 - earFlick * 0.6 - speed * 0.18;

    const windPower = 0.28 + speed * 0.95 + this.stormDanger * 0.58;
    rig.maneStrands.forEach((strand, i) => {
      strand.rotation.x = 0.42 + windPower * 0.68 + Math.sin(this.simTime * 11 + i * 0.9) * (0.14 * windPower);
      strand.rotation.z = (i % 2 === 0 ? 0.22 : -0.22) + Math.cos(this.simTime * 9 + i) * (0.12 * windPower);
    });

    rig.tailPivot.rotation.x = 0.25 + speed * 0.65 + this.stormDanger * 0.3 + Math.sin(ph) * 0.12;
    rig.tailPivot.rotation.y = Math.sin(this.simTime * 3.5) * 0.16 - p.turnDir * 0.22;
    rig.tailStrands.forEach((ts, i) => {
      ts.rotation.x = 0.42 + windPower * 0.4 + Math.sin(this.simTime * 12 + i * 1.1) * 0.14 * windPower;
    });

    for (const l of rig.legs) {
      if (airborne) {
        if (l.front) {
          l.hip.rotation.x = THREE.MathUtils.damp(l.hip.rotation.x, -0.82, 12, dt);
          l.mid.rotation.x = THREE.MathUtils.damp(l.mid.rotation.x, 1.22, 12, dt);
          l.fetlock.rotation.x = 0.42;
        } else {
          l.hip.rotation.x = THREE.MathUtils.damp(l.hip.rotation.x, 0.74, 12, dt);
          l.mid.rotation.x = THREE.MathUtils.damp(l.mid.rotation.x, -0.36, 12, dt);
          l.fetlock.rotation.x = -0.36;
        }
      } else if (idle) {
        l.hip.rotation.x = THREE.MathUtils.damp(l.hip.rotation.x, 0, 8, dt);
        l.mid.rotation.x = THREE.MathUtils.damp(l.mid.rotation.x, 0, 8, dt);
        l.fetlock.rotation.x = THREE.MathUtils.damp(l.fetlock.rotation.x, 0, 8, dt);
      } else {
        const s = Math.sin(ph + l.phaseOffset);
        const c = Math.cos(ph + l.phaseOffset);
        const amp = 0.28 + 0.66 * Math.min(1, speed);
        l.hip.rotation.x = s * amp;
        const lift = Math.max(0, -c) * (0.28 + 0.85 * Math.min(1, speed));
        l.mid.rotation.x = l.front ? lift : -lift * 0.62;
        l.fetlock.rotation.x = l.front ? Math.max(0, c) * 0.35 * speed : -Math.max(0, c) * 0.32 * speed;
      }
    }

    // Dynamic rider crouch & 2-segment wave cloak animation!
    const crouch = idle ? 0.08 : 0.16 + speed * 0.44 + Math.max(0, p.slopeAngle) * 0.35;
    rig.riderTorso.rotation.x = THREE.MathUtils.damp(rig.riderTorso.rotation.x, crouch, 8, dt);
    rig.riderTorso.rotation.z = THREE.MathUtils.damp(rig.riderTorso.rotation.z, p.turnDir * speed * 0.16, 8, dt);
    rig.riderPivot.position.y = 1.12 + (idle ? Math.sin(ph) * 0.03 : Math.abs(Math.sin(ph - 0.3)) * 0.22 * speed);
    rig.riderHead.rotation.x = -crouch * 0.68;
    rig.riderHead.rotation.y = -p.turnDir * 0.24;

    rig.capeUpper.rotation.x = 0.22 + windPower * 0.72 + Math.sin(this.simTime * 11) * 0.12 * windPower;
    rig.capeUpper.rotation.z = Math.sin(this.simTime * 7) * 0.1 * windPower;
    rig.capeLower.rotation.x = 0.18 + Math.sin(this.simTime * 14 - 1.1) * 0.28 * windPower;
    rig.scarfTails.rotation.x = 0.36 + windPower * 0.92 + Math.cos(this.simTime * 15) * 0.18 * windPower;
  }

  private updateAtmosphere(elevDeg: number, sunAmt: number, nightAmt: number, dt: number): void {
    const p = this.player;
    this._sunVec.setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - Math.max(-8, elevDeg)),
      THREE.MathUtils.degToRad(215)
    );
    this.sky.material.uniforms['sunPosition'].value.copy(this._sunVec);

    this.sunLight.position.set(p.x + this._sunVec.x * 160, p.y + Math.max(26, this._sunVec.y * 160), p.z + this._sunVec.z * 160);
    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.sunLight.intensity = (sunAmt > 0.02 ? 0.95 + sunAmt * 1.65 : 0.56) + this.lightningFlash * 0.9;
    if (sunAmt > 0.05) {
      this._sunColor.setHSL(0.08 + sunAmt * 0.03, 0.72 - sunAmt * 0.35, 0.72 + sunAmt * 0.22);
    } else {
      this._sunColor.setHex(0x8faedd);
    }
    this.sunLight.color.copy(this._sunColor);

    this.hemiLight.intensity = 0.32 + sunAmt * 0.46 + nightAmt * 0.16;
    (this.stars.material as THREE.PointsMaterial).opacity = nightAmt * (1 - this.stormDanger * 0.88);

    if (nightAmt > 0.4) this._fogTargetColor.copy(this.cNightFog);
    else if (sunAmt < 0.25) this._fogTargetColor.copy(this.dayT < 0.25 ? this.cDawnFog : this.cSunsetFog);
    else this._fogTargetColor.copy(this.cNoonFog);
    this._fogTargetColor.lerp(this.cStormFog, this.stormDanger * 0.85);

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.lerp(this._fogTargetColor, Math.min(1, dt * 2.0));
    fog.density = THREE.MathUtils.damp(fog.density, 0.00095 + nightAmt * 0.00075 + this.stormDanger * 0.0072, 2.2, dt);
  }

  private updateParticles(dt: number): void {
    const p = this.player;
    const wMat = this.ambientWindParticles.material as THREE.PointsMaterial;
    wMat.opacity = 0.16 + this.stormDanger * 0.56 + clamp(p.v / 90, 0, 0.25);
    this.ambientWindParticles.position.set(p.x, p.y, p.z);
    const wArr = this.ambientWindParticles.geometry.attributes.position.array as Float32Array;
    const windZ = -(36 + this.stormDanger * 86);
    for (let i = 0; i < wArr.length; i += 3) {
      wArr[i] += 12 * dt;
      wArr[i + 2] += windZ * dt;
      if (wArr[i] > 70) wArr[i] -= 140;
      if (wArr[i + 2] < -70) wArr[i + 2] += 140;
    }
    this.ambientWindParticles.geometry.attributes.position.needsUpdate = true;

    const dArr = this.dustPoints.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < this.dustPool.length; i++) {
      const pt = this.dustPool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        dArr[i * 3 + 1] = -999;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy *= 0.94;
      dArr[i * 3] = pt.x;
      dArr[i * 3 + 1] = pt.y;
      dArr[i * 3 + 2] = pt.z;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const lookBack = !!(this.keys.KeyB || this.touchInput.lookBack);

    if (this.mode === 'title') {
      if (this.garageOpen) {
        const isPortrait = this.camera.aspect < 0.92;
        const orbit = Math.sin(this.simTime * 0.42) * 0.35;
        this._camTargetPos.set(
          p.x + Math.cos(orbit) * (isPortrait ? 12.2 : 10.6),
          p.y + (isPortrait ? 6.2 : 5.6),
          p.z - (isPortrait ? 6.2 : 5.2) + Math.sin(orbit) * 4.2
        );
        this.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 4.5));
        // On portrait phones shift look target DOWN slightly so the horse sits cleanly above the bottom sheet!
        this._camLookAt.set(
          p.x + (isPortrait ? 0 : -1.2),
          p.y + (isPortrait ? 1.8 : 4.3),
          p.z + (isPortrait ? 0.5 : 1.2)
        );
        this._camCurLook.lerp(this._camLookAt, Math.min(1, dt * 5));
        this.camera.lookAt(this._camCurLook);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, isPortrait ? 52 : 48, 5, dt);
        this.camera.updateProjectionMatrix();
        return;
      }
      const isPortrait = this.camera.aspect < 0.9;
      const sway = Math.sin(this.simTime * 0.25) * (isPortrait ? 4 : 6);
      this._camTargetPos.set(p.x + (isPortrait ? 13 : 15) + sway, p.y + (isPortrait ? 9.5 : 8.6), p.z - (isPortrait ? 18.5 : 15.5));
      this.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 3));
      this._camLookAt.set(p.x, p.y + (isPortrait ? 3.8 : 5.0), p.z + 18);
      this._camCurLook.lerp(this._camLookAt, Math.min(1, dt * 4));
      this.camera.lookAt(this._camCurLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, isPortrait ? 60 : 54, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const baseDist = this.cameraMode === 'wide' ? 28 : this.cameraMode === 'close' ? 12.2 : 18.5;
    const baseHeight = this.cameraMode === 'wide' ? 13.5 : this.cameraMode === 'close' ? 6.6 : 9.0;
    const yaw = lookBack ? p.a : p.a + Math.PI + this.cameraYawOffset;

    let tx = p.x + Math.cos(yaw) * baseDist;
    let tz = p.z + Math.sin(yaw) * baseDist;
    let ty = Math.max(this.course.heightAt(tx, tz) + 3.2, p.y + baseHeight + this.cameraPitchOffset * 10);

    const s = this.shake + (p.v > 48 ? (p.v - 48) * 0.008 : 0);
    if (s > 0.01) {
      tx += (Math.random() - 0.5) * s * 1.4;
      ty += (Math.random() - 0.5) * s * 1.1;
      tz += (Math.random() - 0.5) * s * 1.4;
    }

    this._camTargetPos.set(tx, ty, tz);
    this.camera.position.lerp(this._camTargetPos, 1 - Math.exp(-8.5 * dt));

    const fx = Math.cos(p.a);
    const fz = Math.sin(p.a);
    this._camLookAt.set(
      p.x + (lookBack ? -fx * 18 : fx * 12),
      p.y + (lookBack ? 8.5 : 4.8 - p.slopeAngle * 6),
      p.z + (lookBack ? -fz * 18 : fz * 12)
    );
    this._camCurLook.lerp(this._camLookAt, 1 - Math.exp(-11 * dt));
    this.camera.lookAt(this._camCurLook);

    const portraitBoost = this.camera.aspect < 0.9 ? clamp((0.9 - this.camera.aspect) * 28, 0, 14) : 0;
    const targetFov = 56 + portraitBoost + clamp((p.v - 20) / 54, 0, 1) * 16 + (p.boostTimer > 0 ? 6 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const p = this.player;
    const st = this.course.stage;
    const sunAmt = clamp(Math.sin(this.dayT * PI2), 0, 1);
    const timeLabel = sunAmt > 0.7 ? 'ظهيرة' : sunAmt > 0.18 ? (this.dayT < 0.25 ? 'فجر ذهبي' : 'غروب') : 'ليل';

    const distLeft = Math.max(0, Math.round(p.z - this.course.finishZ));
    const progressPct = clamp(((this.course.startZ - p.z) / st.length) * 100, 0, 100);
    const absV = Math.abs(p.v);
    const gaitLabel =
      p.boostTimer > 0 ? 'اندفاعة ريح' : absV > 48 ? 'عدو سريع' : absV > 30 ? 'خبب' : absV > 10 ? 'مشي سريع' : 'توقف';
    const slopeLabel = p.slopeAngle > 0.06 ? 'صعود هضبة' : p.slopeAngle < -0.06 ? 'نزول سريع' : 'مستوٍ';

    const minimapEntities: MinimapEntity[] = [
      { x: WORLD_HALF_X, z: this.course.startZ, kind: 'start' },
      { x: WORLD_HALF_X, z: this.course.finishZ, kind: 'finish' },
      ...this.course.oases.map((o) => ({ x: o.x, z: o.z, kind: 'oasis' as const })),
      ...this.course.checkpoints.map((cp) => ({ x: cp.x, z: cp.z, kind: 'checkpoint' as const })),
      ...this.boostMeshes.filter((b) => !b.data.collected).map((b) => ({ x: b.data.x, z: b.data.z, kind: 'boost' as const })),
    ];

    const maxStamina = this.getEquippedHorseSkin().maxStamina;
    this.onHudUpdate({
      mode: this.mode,
      stageIndex: this.stageIndex,
      stageNumber: st.number,
      stageName: st.name,
      stageLength: st.length,
      stamina: Math.round(p.stamina),
      maxStamina,
      speedKmh: Math.round(absV * 1.15),
      gaitLabel,
      progressPct,
      distanceLeftM: distLeft,
      stormGapM: Math.max(0, Math.round(this.stormZ - p.z)),
      stormDanger: this.stormDanger,
      timeLabel,
      timePreset: this.timePreset,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      inOasis: this.course.oases.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r + 16),
      boosting: p.boostTimer > 0,
      lookingBack: !!(this.keys.KeyB || this.touchInput.lookBack),
      airborne: p.y > this.course.heightAt(p.x, p.z) + 0.5,
      slopeLabel,
      playerX: p.x,
      playerZ: p.z,
      playerA: p.a,
      stormZ: this.stormZ,
      startZ: this.course.startZ,
      finishZ: this.course.finishZ,
      minimapEntities,
      toast: this.toast ? { id: this.toast.id, text: this.toast.text, tone: this.toast.tone } : null,
      elapsedSec: Math.floor(this.elapsedSec),
      bestTimes: { ...this.bestTimes },
      coins: this.coins,
      runCoins: this.runCoins,
      ownedRiders: [...this.ownedRiders],
      ownedHorses: [...this.ownedHorses],
      selectedRiderId: this.selectedRiderId,
      selectedHorseId: this.selectedHorseId,
      garageOpen: this.garageOpen,
      speedLineAlpha: clamp((absV - 42) / 26, 0, 1) * (this.mode === 'playing' ? 1 : 0),
      stormEdgeAlpha: this.stormDanger * (this.mode === 'playing' ? 0.72 : 0),
      hitShakeFlash: this.hitShakeFlash,
      lightningFlash: this.lightningFlash * 0.25,
      checkpointReached: this.checkpointPassed.filter(Boolean).length,
      checkpointTotal: this.course.checkpoints.length,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    if (this.mode !== 'paused') this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.075) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
    if (this.isSoftwareGl) this.afterDraw(() => this.loop(performance.now()));
    else this.frameId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.handleResize);
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    const el = this.renderer.domElement;
    el.removeEventListener('mousedown', this.handleMouseDown);
    el.removeEventListener('touchstart', this.handleTouchStart);
    el.removeEventListener('touchmove', this.handleTouchMove);
    el.removeEventListener('touchend', this.handleTouchEnd);
    el.removeEventListener('touchcancel', this.handleTouchEnd);
    el.removeEventListener('webglcontextlost', this.handleContextLost);
    this.clearStageGroup();
    this.textures.dispose();
    this.sharedMats.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}
