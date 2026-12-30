import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ProceduralTextureSet } from './textures';
import { CanyonData, HorseSkin, HurdleData, RiderSkin } from './types';

export interface HorseRig {
  root: THREE.Group;
  spineGroup: THREE.Group;
  frontBody: THREE.Group;
  rearBody: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  ears: [THREE.Group, THREE.Group];
  maneStrands: THREE.Mesh[];
  tailPivot: THREE.Group;
  tailStrands: THREE.Mesh[];
  legs: Array<{
    hip: THREE.Group;
    mid: THREE.Group;
    fetlock: THREE.Group;
    front: boolean;
    side: number;
    phaseOffset: number;
  }>;
  riderPivot: THREE.Group;
  riderTorso: THREE.Group;
  riderHead: THREE.Group;
  capeUpper: THREE.Group;
  capeLower: THREE.Group;
  scarfTails: THREE.Group;
  shadowDisc: THREE.Mesh;
  dispose: () => void;
}

export interface StormWallRig {
  group: THREE.Group;
  lobes: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number; speed: number }>;
  funnels: THREE.Group[];
  flashLight: THREE.PointLight;
  flashGlow: THREE.Mesh;
  frontParticles: THREE.Points;
  dispose: () => void;
}

export interface SharedModelMaterials {
  steel: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  leather: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  hoof: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  tent: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  banner: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(textures: ProceduralTextureSet): SharedModelMaterials {
  const mats: SharedModelMaterials = {
    steel: new THREE.MeshPhysicalMaterial({ color: 0xdce2ea, metalness: 0.9, roughness: 0.24, clearcoat: 0.3 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xdca94f, metalness: 0.88, roughness: 0.24, clearcoat: 0.3 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x3f2312, roughness: 0.72, metalness: 0.06 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x362012, roughness: 0.86, metalness: 0.0 }),
    hoof: new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: 0.36, metalness: 0.12 }),
    stone: new THREE.MeshStandardMaterial({ map: textures.stoneColor, color: 0xdecbb0, roughness: 0.9 }),
    rock: new THREE.MeshStandardMaterial({
      map: textures.rockColor,
      bumpMap: textures.rockBump,
      bumpScale: 0.65,
      color: 0xc27b4c,
      roughness: 0.95,
    }),
    tent: new THREE.MeshStandardMaterial({ map: textures.tentPattern, roughness: 0.92, side: THREE.DoubleSide }),
    rug: new THREE.MeshStandardMaterial({ map: textures.rugPattern, roughness: 0.95 }),
    palmTrunk: new THREE.MeshStandardMaterial({ color: 0x6f4d2e, roughness: 0.94 }),
    palmLeaf: new THREE.MeshStandardMaterial({ color: 0x3e7d32, roughness: 0.72, side: THREE.DoubleSide }),
    banner: new THREE.MeshStandardMaterial({ color: 0xa6261d, roughness: 0.82, side: THREE.DoubleSide }),
    shadowMat: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
    dispose: () => {
      Object.values(mats).forEach((v) => {
        if (v && typeof v === 'object' && 'dispose' in v) (v as THREE.Material).dispose();
      });
    },
  };
  return mats;
}

function createHorseCoatTexture(coat: HorseSkin['coat']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, coat.top);
  grad.addColorStop(0.35, coat.mid);
  grad.addColorStop(0.68, coat.light);
  grad.addColorStop(1, coat.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 232, 200, 0.08)' : 'rgba(22, 12, 6, 0.08)';
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + Math.random() * 10, 2 + Math.random() * 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Refined anatomical Arabian Horse + Detailed Articulated Desert Rider.
 */
export function createRealisticArabianHorse(
  shared: SharedModelMaterials,
  horseSkin: HorseSkin,
  riderSkin: RiderSkin
): HorseRig {
  const root = new THREE.Group();
  root.scale.setScalar(horseSkin.scale);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const coat = horseSkin.coat;
  const hwMat = horseSkin.hardwareMetal === 'steel' ? shared.steel : shared.brass;
  const pauldronMat = riderSkin.pauldronMetal === 'steel' ? shared.steel : shared.brass;

  const coatTex = createHorseCoatTexture(coat);
  const coatMat = new THREE.MeshPhysicalMaterial({
    map: coatTex,
    roughness: horseSkin.coatRoughness,
    metalness: horseSkin.coatMetalness,
    clearcoat: horseSkin.coatClearcoat,
    clearcoatRoughness: 0.28,
  });
  const pointMat = new THREE.MeshPhysicalMaterial({ color: coat.point, roughness: 0.48, clearcoat: 0.16 });
  const sockMat = new THREE.MeshStandardMaterial({ color: coat.sockColor, roughness: 0.72 });
  const maneMat = new THREE.MeshStandardMaterial({ color: coat.mane, roughness: 0.68, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x090604, roughness: 0.04, clearcoat: 1.0 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xede6d6, roughness: 0.2 });
  const blazeMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.65 });
  const padMat = new THREE.MeshStandardMaterial({ color: horseSkin.padColor, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: horseSkin.trimColor, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide });
  const rollMat = new THREE.MeshStandardMaterial({ color: horseSkin.rollColor, roughness: 0.88 });
  const robeMat = new THREE.MeshStandardMaterial({ color: riderSkin.robeColor, roughness: 0.88 });
  const vestMat = new THREE.MeshStandardMaterial({ color: riderSkin.vestColor, roughness: 0.72, metalness: riderSkin.hasCrownBand ? 0.22 : 0.06 });
  const capeMat = new THREE.MeshStandardMaterial({ color: riderSkin.capeColor, roughness: 0.78, side: THREE.DoubleSide });
  const sashMat = new THREE.MeshStandardMaterial({ color: riderSkin.sashColor, roughness: 0.48, metalness: 0.42, side: THREE.DoubleSide });
  const turbanMat = new THREE.MeshStandardMaterial({ color: riderSkin.turbanColor, roughness: 0.86 });
  const agalMat = new THREE.MeshStandardMaterial({ color: riderSkin.agalColor, roughness: riderSkin.hasCrownBand ? 0.26 : 0.8, metalness: riderSkin.hasCrownBand ? 0.88 : 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: riderSkin.skinColor, roughness: 0.76 });
  const beardMat = new THREE.MeshStandardMaterial({ color: riderSkin.beardColor, roughness: 0.9 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: riderSkin.gloveColor, roughness: 0.52, metalness: riderSkin.hasPauldrons ? 0.55 : 0.08 });

  ownedMats.push(
    coatMat,
    pointMat,
    sockMat,
    maneMat,
    eyeMat,
    scleraMat,
    blazeMat,
    padMat,
    trimMat,
    rollMat,
    robeMat,
    vestMat,
    capeMat,
    sashMat,
    turbanMat,
    agalMat,
    skinMat,
    beardMat,
    gloveMat
  );

  // Ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(5.0, 9.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(shadowGeo, shared.shadowMat);
  shadowDisc.position.y = 0.08;
  root.add(shadowDisc);
  ownedGeos.push(shadowGeo);

  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 3.18, 0);
  root.add(spineGroup);

  // --- TORSO: sleeker, muscular sculpted barrel ---
  const barrelPoints = [
    new THREE.Vector2(0.01, -2.72),
    new THREE.Vector2(0.58, -2.48),
    new THREE.Vector2(0.95, -1.92),
    new THREE.Vector2(1.01, -1.25),
    new THREE.Vector2(0.84, -0.5),
    new THREE.Vector2(0.94, 0.25),
    new THREE.Vector2(1.04, 1.0),
    new THREE.Vector2(0.96, 1.62),
    new THREE.Vector2(0.64, 2.1),
    new THREE.Vector2(0.01, 2.3),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPoints, 22);
  barrelGeo.rotateX(Math.PI / 2);
  barrelGeo.scale(0.86, 1.08, 1.0);
  const barrel = new THREE.Mesh(barrelGeo, coatMat);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  spineGroup.add(barrel);
  ownedGeos.push(barrelGeo);

  const frontBody = new THREE.Group();
  frontBody.position.set(0, 0.16, 1.0);
  spineGroup.add(frontBody);

  const withersGeo = new THREE.SphereGeometry(0.88, 14, 12);
  const withers = new THREE.Mesh(withersGeo, coatMat);
  withers.position.set(0, 0.44, 0.24);
  withers.scale.set(0.8, 0.94, 1.12);
  withers.castShadow = true;
  frontBody.add(withers);

  const pecGeo = new THREE.SphereGeometry(0.58, 12, 10);
  const pecL = new THREE.Mesh(pecGeo, coatMat);
  pecL.position.set(-0.35, -0.06, 0.98);
  pecL.scale.set(0.86, 1.14, 0.88);
  const pecR = pecL.clone();
  pecR.position.x = 0.35;
  frontBody.add(pecL, pecR);

  // Armored chest breastplate for upgraded horses
  if (horseSkin.hasBreastplate) {
    const chestBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.085, 8, 22, Math.PI * 1.15),
      hwMat
    );
    chestBand.position.set(0, -0.02, 0.56);
    chestBand.rotation.set(Math.PI / 2 - 0.16, 0, -Math.PI * 0.575);
    const chestMedallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.24, 0.08, 8).rotateX(Math.PI / 2),
      hwMat
    );
    chestMedallion.position.set(0, -0.08, 1.38);
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), padMat);
    chestGem.position.set(0, -0.08, 1.44);
    frontBody.add(chestBand, chestMedallion, chestGem);
  }

  const rearBody = new THREE.Group();
  rearBody.position.set(0, 0.16, -1.42);
  spineGroup.add(rearBody);

  const croupGeo = new THREE.SphereGeometry(0.94, 14, 12);
  const croup = new THREE.Mesh(croupGeo, coatMat);
  croup.position.set(0, 0.24, -0.15);
  croup.scale.set(0.9, 0.96, 1.22);
  croup.castShadow = true;
  rearBody.add(croup);
  ownedGeos.push(withersGeo, pecGeo, croupGeo);

  // --- ARCHED ARABIAN NECK + RICH DOUBLE-LAYER MANE ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.36, 0.74);
  frontBody.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, -0.14),
    new THREE.Vector3(0, 0.68, 0.42),
    new THREE.Vector3(0, 1.54, 0.92),
    new THREE.Vector3(0, 2.1, 1.22),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 16, 0.52, 12, false);
  const nPos = neckGeo.attributes.position as THREE.BufferAttribute;
  const tmpV = new THREE.Vector3();
  const cPt = new THREE.Vector3();
  for (let i = 0; i < nPos.count; i++) {
    const ringIdx = Math.floor(i / 13);
    const t = Math.min(1, ringIdx / 16);
    neckCurve.getPointAt(t, cPt);
    tmpV.fromBufferAttribute(nPos, i).sub(cPt);
    tmpV.set(
      tmpV.x * THREE.MathUtils.lerp(1.06, 0.52, t),
      tmpV.y * THREE.MathUtils.lerp(1.3, 0.72, t),
      tmpV.z * THREE.MathUtils.lerp(1.2, 0.74, t)
    );
    nPos.setXYZ(i, cPt.x + tmpV.x, cPt.y + tmpV.y, cPt.z + tmpV.z);
  }
  neckGeo.computeVertexNormals();
  const neckMesh = new THREE.Mesh(neckGeo, coatMat);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);
  ownedGeos.push(neckGeo);

  const maneStrands: THREE.Mesh[] = [];
  const strandGeo = new THREE.PlaneGeometry(0.48, 1.5, 1, 4);
  strandGeo.translate(0, -0.7, 0);
  ownedGeos.push(strandGeo);
  for (let i = 0; i < 12; i++) {
    const t = 0.06 + (i / 12) * 0.88;
    const pt = neckCurve.getPointAt(t);
    const strand = new THREE.Mesh(strandGeo, maneMat);
    strand.position.set(i % 2 === 0 ? 0.16 : -0.14, pt.y + 0.34, pt.z - 0.18);
    strand.rotation.set(0.38 + t * 0.2, Math.PI / 2, i % 2 === 0 ? 0.24 : -0.2);
    strand.scale.set(0.95 + (i % 3) * 0.16, 0.78 + Math.sin(t * Math.PI) * 0.58, 1);
    neckPivot.add(strand);
    maneStrands.push(strand);
  }

  // --- SCULPTED ARABIAN HEAD WITH EYES, NOSTRILS, THROATLATCH & MEDALLION ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.08, 1.18);
  neckPivot.add(headPivot);

  const skullGeo = new THREE.SphereGeometry(0.44, 14, 12);
  const skull = new THREE.Mesh(skullGeo, coatMat);
  skull.position.set(0, 0.05, 0.08);
  skull.scale.set(0.84, 0.96, 1.15);
  skull.castShadow = true;
  headPivot.add(skull);

  const cheekGeo = new THREE.SphereGeometry(0.36, 10, 8);
  const cheekL = new THREE.Mesh(cheekGeo, coatMat);
  cheekL.position.set(-0.22, -0.2, -0.04);
  cheekL.scale.set(0.75, 0.94, 1.0);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.22;
  headPivot.add(cheekL, cheekR);

  const bridgeGeo = new THREE.CylinderGeometry(0.18, 0.31, 1.08, 10);
  bridgeGeo.rotateX(Math.PI / 2 + 0.65);
  bridgeGeo.scale(0.84, 1.0, 1.0);
  const bridge = new THREE.Mesh(bridgeGeo, coatMat);
  bridge.position.set(0, -0.28, 0.6);
  bridge.castShadow = true;
  headPivot.add(bridge);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.98), blazeMat);
  blaze.position.set(0, -0.04, 0.64);
  blaze.rotation.x = 0.62;
  headPivot.add(blaze);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), pointMat);
  muzzle.position.set(0, -0.62, 0.98);
  muzzle.scale.set(0.92, 0.85, 1.18);
  headPivot.add(muzzle);

  // Subtle nostrils
  const nostrilGeo = new THREE.SphereGeometry(0.055, 6, 6);
  for (const sx of [-0.12, 0.12]) {
    const n = new THREE.Mesh(nostrilGeo, eyeMat);
    n.position.set(sx, -0.6, 1.16);
    headPivot.add(n);
  }

  // Expressive eyes with subtle white rim
  const scleraGeo = new THREE.SphereGeometry(0.098, 8, 8);
  const eyeGeo = new THREE.SphereGeometry(0.082, 8, 8);
  for (const sx of [-0.31, 0.31]) {
    const sc = new THREE.Mesh(scleraGeo, scleraMat);
    sc.position.set(sx, 0.07, 0.27);
    const ey = new THREE.Mesh(eyeGeo, eyeMat);
    ey.position.set(sx * 1.04, 0.07, 0.295);
    headPivot.add(sc, ey);
  }

  // Forehead medallion on bridle (or full armored chanfron plate on high-tier horses)
  const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10).rotateX(Math.PI / 2 - 0.6), hwMat);
  medal.position.set(0, 0.2, 0.45);
  headPivot.add(medal);
  if (horseSkin.hasChanfron) {
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.12, 1.06, 2, 0.04), hwMat);
    plate.position.set(0, -0.02, 0.62);
    plate.rotation.x = 0.64;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.96), hwMat);
    ridge.position.set(0, 0.04, 0.64);
    ridge.rotation.x = 0.64;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), hwMat);
    spike.position.set(0, 0.36, 0.42);
    spike.rotation.x = 0.65;
    headPivot.add(plate, ridge, spike);
  }

  const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 6).rotateX(Math.PI + 0.42), maneMat);
  forelock.position.set(0, 0.28, 0.38);
  headPivot.add(forelock);

  // Pricked ears with depth
  const earShapeGeo = new THREE.ConeGeometry(0.09, 0.46, 7);
  earShapeGeo.translate(0, 0.22, 0);
  const earL = new THREE.Group();
  earL.position.set(-0.21, 0.34, -0.05);
  earL.rotation.set(0.24, -0.2, 0.22);
  earL.add(new THREE.Mesh(earShapeGeo, coatMat));
  const earR = new THREE.Group();
  earR.position.set(0.21, 0.34, -0.05);
  earR.rotation.set(0.24, 0.2, -0.22);
  earR.add(new THREE.Mesh(earShapeGeo, coatMat));
  headPivot.add(earL, earR);

  // Leather bridle & cheek straps
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 6, 16), shared.leather);
  noseband.position.set(0, -0.45, 0.8);
  noseband.rotation.x = 0.68;
  const throat = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.026, 6, 16), shared.leather);
  throat.position.set(0, -0.1, -0.12);
  throat.rotation.x = 0.4;
  headPivot.add(noseband, throat);

  for (const sx of [-0.21, 0.21]) {
    const bit = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 10), hwMat);
    bit.position.set(sx, -0.6, 0.86);
    bit.rotation.y = Math.PI / 2;
    headPivot.add(bit);
  }
  ownedGeos.push(skullGeo, cheekGeo, bridgeGeo, nostrilGeo, scleraGeo, eyeGeo, earShapeGeo);

  // --- FULL MULTI-STRAND ARABIAN TAIL ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.6, -1.0);
  rearBody.add(tailPivot);

  const dock = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.56, 6, 8), coatMat);
  dock.position.set(0, 0.02, -0.25);
  dock.rotation.x = 1.05;
  tailPivot.add(dock);

  const tailStrands: THREE.Mesh[] = [];
  const tStrandGeo = new THREE.ConeGeometry(0.28, 2.55, 8);
  tStrandGeo.rotateX(Math.PI);
  tStrandGeo.translate(0, -1.25, 0);
  ownedGeos.push(tStrandGeo);
  for (let i = 0; i < 6; i++) {
    const ts = new THREE.Mesh(tStrandGeo, maneMat);
    ts.position.set((i - 2.5) * 0.075, -0.02, -0.46 - (i % 2) * 0.09);
    ts.rotation.x = 0.45 + (i % 3) * 0.06;
    ts.scale.set(0.8 + (i % 2) * 0.26, 0.92 + (i === 2 ? 0.2 : 0), 0.72);
    ts.castShadow = true;
    tailPivot.add(ts);
    tailStrands.push(ts);
  }

  // --- 3-SEGMENT ARTICULATED LEGS WITH WHITE SOCKS & GLOSSY HOOVES ---
  const legs: HorseRig['legs'] = [];
  const thighGeo = new THREE.CapsuleGeometry(0.32, 0.85, 7, 10).translate(0, -0.5, 0);
  const foreUpperGeo = new THREE.CapsuleGeometry(0.24, 0.9, 7, 10).translate(0, -0.5, 0);
  const jointGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const cannonGeo = new THREE.CylinderGeometry(0.115, 0.095, 1.15, 8).translate(0, -0.58, 0);
  const pasternGeo = new THREE.CylinderGeometry(0.09, 0.115, 0.38, 8).translate(0, -0.18, 0);
  const hoofGeo = new THREE.CylinderGeometry(0.125, 0.17, 0.24, 9).translate(0, -0.12, 0.03);
  ownedGeos.push(thighGeo, foreUpperGeo, jointGeo, cannonGeo, pasternGeo, hoofGeo);

  const legDefs = [
    { x: -0.52, y: -0.22, z: 0.44, front: true, side: -1, phaseOffset: 0 },
    { x: 0.52, y: -0.22, z: 0.44, front: true, side: 1, phaseOffset: 0.95 },
    { x: -0.54, y: -0.16, z: -0.26, front: false, side: -1, phaseOffset: Math.PI },
    { x: 0.54, y: -0.16, z: -0.26, front: false, side: 1, phaseOffset: Math.PI + 0.85 },
  ];

  for (const def of legDefs) {
    const hip = new THREE.Group();
    hip.position.set(def.x, def.y, def.z);
    const upperMesh = new THREE.Mesh(def.front ? foreUpperGeo : thighGeo, coatMat);
    upperMesh.scale.set(0.88, 1.0, def.front ? 1.0 : 1.24);
    upperMesh.castShadow = true;
    hip.add(upperMesh);

    const mid = new THREE.Group();
    mid.position.set(0, -1.08, def.front ? 0.04 : -0.1);
    mid.add(new THREE.Mesh(jointGeo, pointMat));
    const cannon = new THREE.Mesh(cannonGeo, def.front ? pointMat : sockMat);
    cannon.castShadow = true;
    mid.add(cannon);

    const fetlock = new THREE.Group();
    fetlock.position.set(0, -1.16, 0);
    const pastern = new THREE.Mesh(pasternGeo, sockMat);
    pastern.rotation.x = 0.25;
    const hoof = new THREE.Mesh(hoofGeo, shared.hoof);
    hoof.position.set(0, -0.34, 0.08);
    hoof.castShadow = true;
    fetlock.add(pastern, hoof);

    mid.add(fetlock);
    hip.add(mid);
    (def.front ? frontBody : rearBody).add(hip);
    legs.push({ hip, mid, fetlock, front: def.front, side: def.side, phaseOffset: def.phaseOffset });
  }

  // --- ORNATE ARABIAN SADDLE, BEDROLL & SADDLEBAGS ---
  const pad = new THREE.Mesh(
    new RoundedBoxGeometry(horseSkin.hasWingedPad ? 2.12 : 1.98, horseSkin.hasWingedPad ? 1.18 : 0.94, horseSkin.hasWingedPad ? 2.45 : 1.98, 2, 0.14),
    padMat
  );
  pad.position.set(0, horseSkin.hasWingedPad ? 0.38 : 0.44, horseSkin.hasWingedPad ? -0.35 : -0.12);
  pad.castShadow = true;
  const trim = new THREE.Mesh(
    new RoundedBoxGeometry(horseSkin.hasWingedPad ? 2.16 : 2.02, 0.18, horseSkin.hasWingedPad ? 2.5 : 2.02, 2, 0.06),
    trimMat
  );
  trim.position.set(0, horseSkin.hasWingedPad ? -0.1 : 0.02, horseSkin.hasWingedPad ? -0.35 : -0.12);
  if (horseSkin.hasWingedPad) {
    for (const sx of [-1.09, 1.09]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 1.45), hwMat);
      wing.position.set(sx, 0.32, -0.58);
      wing.rotation.x = 0.2;
      spineGroup.add(wing);
    }
  }
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.055, 6, 22), shared.leather);
  girth.position.set(0, -0.02, 0.26);
  girth.scale.set(0.92, 1.08, 1);
  const saddle = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.36, 1.54, 2, 0.16), shared.leather);
  saddle.position.set(0, 0.96, -0.14);
  const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 6, 12, Math.PI), horseSkin.hasWingedPad ? hwMat : shared.leather);
  cantle.position.set(0, 1.1, -0.82);
  cantle.rotation.x = -0.35;
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.44, 8), hwMat);
  pommel.position.set(0, 1.26, 0.52);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.48, 10).rotateZ(Math.PI / 2), rollMat);
  bedroll.position.set(0, 1.02, -1.16);
  for (const sx of [-0.98, 0.98]) {
    const bag = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.62, 0.72, 2, 0.08), shared.leather);
    bag.position.set(sx, 0.42, -0.92);
    spineGroup.add(bag);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 0.1), shared.leather);
    strap.position.set(sx * 0.76, 0.42, 0.02);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 10), hwMat);
    ring.position.set(sx * 0.76, -0.08, 0.02);
    ring.rotation.y = Math.PI / 2;
    spineGroup.add(strap, ring);
  }
  spineGroup.add(pad, trim, girth, saddle, cantle, pommel, bedroll);

  // Curved leather reins straight from horse bit to gloved rider hands
  const reinCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.95, 3.68),
    new THREE.Vector3(-0.48, 1.62, 1.95),
    new THREE.Vector3(-0.4, 2.08, 0.48),
  ]);
  const reinCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 1.95, 3.68),
    new THREE.Vector3(0.48, 1.62, 1.95),
    new THREE.Vector3(0.4, 2.08, 0.48),
  ]);
  spineGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(reinCurveL, 10, 0.026, 6, false), shared.leather),
    new THREE.Mesh(new THREE.TubeGeometry(reinCurveR, 10, 0.026, 6, false), shared.leather)
  );

  // --- DETAILED ARTICULATED DESERT RIDER (layered vest, bent elbows, gloves, beard, 2-segment cloak!) ---
  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 1.12, -0.14);
  spineGroup.add(riderPivot);

  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.72, 6, 8), robeMat);
    thigh.position.set(side * 0.68, -0.25, 0.25);
    thigh.rotation.set(0.68, 0, side * 0.26);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.68, 6, 8), shared.leather);
    boot.position.set(side * 0.78, -0.84, 0.2);
    boot.rotation.set(-0.22, 0, 0);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.14, 0.34, 2, 0.05), shared.leather);
    foot.position.set(side * 0.78, -1.16, 0.3);
    riderPivot.add(thigh, boot, foot);
  }

  const riderTorso = new THREE.Group();
  riderPivot.add(riderTorso);

  // Tapered athletic torso + flared robe skirt
  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.92, 12), robeMat);
  chestMesh.scale.set(1.1, 1.0, 0.74);
  chestMesh.position.y = 0.98;
  chestMesh.castShadow = true;
  const waistMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.56, 12), robeMat);
  waistMesh.scale.set(1.06, 1.0, 0.78);
  waistMesh.position.y = 0.34;
  // Open indigo desert vest/bisht with gold chest trim
  const vest = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.96, 0.62, 2, 0.16), vestMat);
  vest.position.set(0, 0.98, -0.04);
  vest.castShadow = true;
  const belt = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.2, 0.62, 2, 0.06), sashMat);
  belt.position.y = 0.54;
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(riderSkin.hasPauldrons ? 0.28 : 0.22, 10, 8), riderSkin.hasPauldrons ? pauldronMat : vestMat);
  shoulderL.position.set(-0.52, 1.32, 0.0);
  if (riderSkin.hasPauldrons) shoulderL.scale.set(1.22, 0.85, 1.15);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.52;
  riderTorso.add(chestMesh, waistMesh, vest, belt, shoulderL, shoulderR);
  if (riderSkin.hasPauldrons) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 7, 16).rotateX(Math.PI / 2), pauldronMat);
    collar.position.set(0, 1.44, 0.02);
    riderTorso.add(collar);
  }

  // Two-segment bent arms with leather riding gloves holding reins
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.48, 6, 8), robeMat);
    upperArm.position.set(side * 0.5, 1.08, 0.16);
    upperArm.rotation.set(0.65, 0, side * 0.16);
    const foreArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.48, 6, 8), robeMat);
    foreArm.position.set(side * 0.44, 0.95, 0.5);
    foreArm.rotation.set(Math.PI / 2 - 0.1, 0, -side * 0.14);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), gloveMat);
    glove.position.set(side * 0.39, 0.94, 0.66);
    riderTorso.add(upperArm, foreArm, glove);
  }

  // Two-segment articulated rippling cloak (upper + lower trailing flap!)
  const capeUpper = new THREE.Group();
  capeUpper.position.set(0, 1.42, -0.28);
  const uGeo = new THREE.PlaneGeometry(1.16, 1.15, 3, 3);
  uGeo.translate(0, -0.57, 0);
  const uMesh = new THREE.Mesh(uGeo, capeMat);
  uMesh.castShadow = true;
  capeUpper.add(uMesh);

  const capeLower = new THREE.Group();
  capeLower.position.set(0, -1.14, 0);
  const lGeo = new THREE.PlaneGeometry(1.26, 1.45, 3, 4);
  lGeo.translate(0, -0.72, 0);
  const lMesh = new THREE.Mesh(lGeo, capeMat);
  lMesh.castShadow = true;
  // Gold embroidered lower hem trim
  const hem = new THREE.Mesh(new THREE.PlaneGeometry(1.26, riderSkin.hasCrownBand ? 0.22 : 0.14), sashMat);
  hem.position.set(0, -1.36, 0.01);
  capeLower.add(lMesh, hem);
  capeUpper.add(capeLower);
  riderTorso.add(capeUpper);
  ownedGeos.push(uGeo, lGeo);

  // Expressive head + beard + wrapped keffiyeh turban + agal / royal crown + plume
  const riderHead = new THREE.Group();
  riderHead.position.set(0, 1.72, 0.08);
  riderTorso.add(riderHead);

  const rFace = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skinMat);
  rFace.scale.set(0.94, 1.06, 1.0);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), beardMat);
  beard.position.set(0, -0.14, 0.14);
  beard.scale.set(0.9, 0.85, 0.82);
  const rWrap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), turbanMat);
  rWrap.position.set(0, 0.1, -0.05);
  const turbanFold = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 16).rotateX(Math.PI / 2 - 0.12), turbanMat);
  turbanFold.position.set(0, 0.2, 0);
  const agal = new THREE.Mesh(new THREE.TorusGeometry(0.32, riderSkin.hasCrownBand ? 0.072 : 0.052, 7, 16).rotateX(Math.PI / 2), agalMat);
  agal.position.y = 0.29;
  riderHead.add(rFace, beard, rWrap, turbanFold, agal);

  if (riderSkin.hasCrownBand) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), shared.brass);
      point.position.set(Math.cos(a) * 0.31, 0.42, Math.sin(a) * 0.31);
      riderHead.add(point);
    }
  }
  if (riderSkin.hasCrestPlume) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sashMat);
    gem.position.set(0, 0.3, 0.34);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 6), capeMat);
    plume.position.set(0, 0.56, 0.26);
    plume.rotation.x = -0.4;
    riderHead.add(gem, plume);
  }

  const scarfTails = new THREE.Group();
  scarfTails.position.set(0, 0.08, -0.26);
  const sGeo = new THREE.PlaneGeometry(0.34, 1.25, 1, 3);
  sGeo.translate(0, -0.62, 0);
  const sL = new THREE.Mesh(sGeo, turbanMat);
  sL.position.x = -0.14;
  sL.rotation.z = -0.12;
  const sR = new THREE.Mesh(sGeo, sashMat);
  sR.position.x = 0.14;
  sR.rotation.z = 0.12;
  scarfTails.add(sL, sR);
  riderHead.add(scarfTails);
  ownedGeos.push(sGeo);

  return {
    root,
    spineGroup,
    frontBody,
    rearBody,
    neckPivot,
    headPivot,
    ears: [earL, earR],
    maneStrands,
    tailPivot,
    tailStrands,
    legs,
    riderPivot,
    riderTorso,
    riderHead,
    capeUpper,
    capeLower,
    scarfTails,
    shadowDisc,
    dispose: () => {
      coatTex.dispose();
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Towering 3D Volumetric Haboob Sandstorm Wall!
 * Built from 42 overlapping rounded billowing cloud lobes, 4 spinning dust-devil funnels,
 * internal amber lightning flash glow, and dense rolling sand front debris.
 */
export function createStormWall(dustTex: THREE.Texture, tintHex: number, isMobile = false): StormWallRig {
  const group = new THREE.Group();
  const lobes: StormWallRig['lobes'] = [];
  const funnels: THREE.Group[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const baseColor = new THREE.Color(tintHex);
  const darkBase = baseColor.clone().multiplyScalar(0.55);
  const midColor = baseColor.clone().lerp(new THREE.Color(0xc87f44), 0.5);
  const crestColor = baseColor.clone().lerp(new THREE.Color(0xf0bd7a), 0.55);

  const lobeGeo = new THREE.SphereGeometry(1, isMobile ? 10 : 14, isMobile ? 8 : 12);
  ownedGeos.push(lobeGeo);

  // Build 3 dramatic towering curved amphitheater rows of billowing cloud domes (shared material per row!)
  const rows = [
    { count: isMobile ? 11 : 15, yBase: 26, rMin: 38, rMax: 60, zOff: 0, col: darkBase, op: 0.94 },
    { count: isMobile ? 10 : 14, yBase: 86, rMin: 48, rMax: 74, zOff: 22, col: midColor, op: 0.86 },
    { count: isMobile ? 9 : 13, yBase: 152, rMin: 54, rMax: 86, zOff: 44, col: crestColor, op: 0.72 },
  ];

  rows.forEach((row, ri) => {
    const mat = new THREE.MeshStandardMaterial({
      color: row.col,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: row.op,
      depthWrite: ri === 0,
    });
    ownedMats.push(mat);

    for (let i = 0; i < row.count; i++) {
      const frac = i / (row.count - 1) - 0.5;
      const x = frac * 760;
      const curveZ = -Math.pow(frac * 2, 2) * 145 + row.zOff;
      const r = row.rMin + Math.random() * (row.rMax - row.rMin);

      const m = new THREE.Mesh(lobeGeo, mat);
      const bx = x + (Math.random() - 0.5) * 28;
      const by = row.yBase + (Math.random() - 0.5) * 26;
      m.position.set(bx, by, curveZ + (Math.random() - 0.5) * 18);
      m.scale.set(r * (1.15 + Math.random() * 0.3), r * (0.9 + Math.random() * 0.25), r * 0.88);
      group.add(m);
      lobes.push({
        mesh: m,
        baseX: bx,
        baseY: by,
        baseZ: m.position.z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.7,
      });
    }
  });

  // 4 Spinning sand-devil vortices along the leading edge of the wall
  const ringGeo = new THREE.TorusGeometry(1, 0.22, 6, isMobile ? 12 : 16).rotateX(Math.PI / 2);
  const fMat = new THREE.MeshBasicMaterial({
    color: midColor.clone().multiplyScalar(1.1),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  ownedGeos.push(ringGeo);
  ownedMats.push(fMat);

  [-145, -48, 52, 150].forEach((fx) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, 0, -28 - Math.abs(fx) * 0.16);
    for (let s = 0; s < 6; s++) {
      const r = 8 + s * 6.5;
      const ring = new THREE.Mesh(ringGeo, fMat);
      ring.position.set((s % 2 - 0.5) * 3, 6 + s * 14, 0);
      ring.scale.set(r, r, r * 0.5);
      fGroup.add(ring);
    }
    group.add(fGroup);
    funnels.push(fGroup);
  });

  // Internal amber lightning glow buried inside the storm wall
  const flashLight = new THREE.PointLight(0xffb85c, 0, 420, 1.4);
  flashLight.position.set(0, 110, -10);
  group.add(flashLight);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  ownedMats.push(flashMat);
  const flashGlow = new THREE.Mesh(lobeGeo, flashMat);
  flashGlow.position.set(0, 96, -16);
  flashGlow.scale.set(95, 75, 45);
  group.add(flashGlow);

  // Dense turbulent rolling dust debris along the leading wall base
  const count = isMobile ? 480 : 1100;
  const pPos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 460;
    pPos[i * 3 + 1] = Math.random() * 115;
    pPos[i * 3 + 2] = -Math.random() * 90;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    map: dustTex,
    color: midColor.clone().lerp(new THREE.Color(0xefd1a2), 0.3),
    size: 20,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  ownedGeos.push(pGeo);
  ownedMats.push(pMat);
  const frontParticles = new THREE.Points(pGeo, pMat);
  frontParticles.frustumCulled = false;
  group.add(frontParticles);

  return {
    group,
    lobes,
    funnels,
    flashLight,
    flashGlow,
    frontParticles,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}

export function createPalmTree(shared: SharedModelMaterials, heightScale = 1): THREE.Group {
  const g = new THREE.Group();
  const segs = 5;
  let cy = 0;
  let cx = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const h = 2.4 * heightScale;
    const rBot = (0.62 - t * 0.18) * heightScale;
    const rTop = (0.56 - t * 0.18) * heightScale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), shared.palmTrunk);
    seg.position.set(cx, cy + h / 2, 0);
    seg.rotation.z = -0.09 - t * 0.04;
    seg.castShadow = true;
    g.add(seg);
    cy += h - 0.15;
    cx += (0.24 + t * 0.12) * heightScale;
  }

  const crown = new THREE.Group();
  crown.name = 'crown';
  crown.position.set(cx, cy, 0);

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.8, 2.2, 0, 5.4);
  frondShape.quadraticCurveTo(-0.8, 2.2, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 6);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) fPos.setZ(i, -(fPos.getY(i) * fPos.getY(i)) * 0.085);
  frondGeo.computeVertexNormals();
  frondGeo.rotateX(Math.PI / 2 - 0.35);

  for (let i = 0; i < 9; i++) {
    const frond = new THREE.Mesh(frondGeo, shared.palmLeaf);
    frond.rotation.y = (i / 9) * Math.PI * 2 + (i % 2) * 0.14;
    frond.rotation.x = i % 2 === 0 ? 0.18 : -0.08;
    frond.scale.setScalar(heightScale * (0.85 + (i % 3) * 0.1));
    frond.castShadow = true;
    crown.add(frond);
  }
  g.add(crown);
  return g;
}

export function createMesa(c: CanyonData, shared: SharedModelMaterials): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const t = i / 3;
    const w = c.rx * 2 * (1 - t * 0.18);
    const d = c.rz * 2 * (1 - t * 0.18);
    const h = (c.height / 3) * (i === 0 ? 1.25 : 0.92);
    const geo = new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 10, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vz = pos.getZ(v);
      const ang = Math.atan2(vz, vx);
      const wob = 1 + Math.sin(ang * 3 + c.seed + i) * 0.08 + Math.cos(ang * 5 - c.seed) * 0.05;
      pos.setX(v, vx * wob);
      pos.setZ(v, vz * wob * (d / w));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, shared.rock);
    mesh.position.y = (c.height / 3) * i + h / 2 - 4;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

export function createTent(shared: SharedModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 5.2, 4).rotateY(Math.PI / 4), shared.tent);
  roof.position.y = 5.4;
  roof.scale.set(1.25, 1, 0.95);
  roof.castShadow = true;
  g.add(roof);
  const poleGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.8, 6);
  for (const [px, pz] of [[-5.8, -4.4], [5.8, -4.4], [-5.8, 4.4], [5.8, 4.4]]) {
    const p = new THREE.Mesh(poleGeo, shared.darkWood);
    p.position.set(px, 1.9, pz);
    g.add(p);
  }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.2), shared.rug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.08;
  rug.receiveShadow = true;
  g.add(rug);
  return g;
}

export function createBrazier(shared: SharedModelMaterials): { group: THREE.Group; flame: THREE.Mesh } {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.65, 0.75, 10), shared.darkWood);
  bowl.position.y = 2.6;
  g.add(bowl);
  const legGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.9, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, shared.darkWood);
    leg.position.set(Math.cos(a) * 0.55, 1.4, Math.sin(a) * 0.55);
    leg.rotation.z = -Math.cos(a) * 0.18;
    leg.rotation.x = Math.sin(a) * 0.18;
    g.add(leg);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 2.1, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.92 })
  );
  flame.position.y = 3.95;
  g.add(flame);
  return { group: g, flame };
}

export function createCheckpointGate(shared: SharedModelMaterials): {
  group: THREE.Group;
  pennants: THREE.Mesh[];
  flames: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const pennants: THREE.Mesh[] = [];
  const flames: THREE.Mesh[] = [];
  for (const sx of [-28, 28]) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(3.8, 17, 3.8, 2, 0.3), shared.stone);
    p.position.set(sx, 8.5, 0);
    p.castShadow = true;
    g.add(p);

    const br = createBrazier(shared);
    br.group.position.set(sx, 16.5, 0);
    g.add(br.group);
    flames.push(br.flame);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 10, 6), shared.darkWood);
    pole.position.set(sx * 1.16, 17, 0);
    g.add(pole);

    const pen = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.1, 3, 1), shared.banner);
    pen.geometry.translate(3.25, 0, 0);
    pen.position.set(sx * 1.16, 20.8, 0);
    g.add(pen);
    pennants.push(pen);
  }
  return { group: g, pennants, flames };
}

export function createHurdle(h: HurdleData, shared: SharedModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new RoundedBoxGeometry(h.w, 2.4, 2.6, 2, 0.35), shared.stone);
  beam.position.y = 1.2;
  beam.castShadow = true;
  g.add(beam);
  for (const sx of [-h.w * 0.48, h.w * 0.48]) {
    const cap = new THREE.Mesh(new RoundedBoxGeometry(3.2, 3.6, 3.2, 2, 0.3), shared.rock);
    cap.position.set(sx, 1.8, 0);
    g.add(cap);
  }
  return g;
}

export function createBoostRing(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.4, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.9 })
    ),
    new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.16, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.68 })
    )
  );
  return g;
}

export function createFinishSanctuary(shared: SharedModelMaterials): {
  group: THREE.Group;
  beacon: THREE.Mesh;
  glyphRing: THREE.Mesh;
  pennants: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const pennants: THREE.Mesh[] = [];
  const dais = new THREE.Mesh(new RoundedBoxGeometry(118, 2.2, 74, 2, 0.4), shared.stone);
  dais.position.y = 0.8;
  dais.receiveShadow = true;
  g.add(dais);

  for (const sx of [-28, 28]) {
    const pillar = new THREE.Mesh(new RoundedBoxGeometry(11, 44, 11, 2, 0.5), shared.stone);
    pillar.position.set(sx, 22, 0);
    pillar.castShadow = true;
    g.add(pillar);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.2, 3, 1), shared.banner);
    pen.geometry.translate(5.5, 0, 0);
    pen.position.set(sx + (sx > 0 ? 5.5 : -5.5), 39, 0);
    g.add(pen);
    pennants.push(pen);
  }
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(72, 8.5, 14, 2, 0.6), shared.stone);
  lintel.position.set(0, 44, 0);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(5, 9, 4), shared.brass);
  finial.position.set(0, 52.5, 0);
  finial.rotation.y = Math.PI / 4;
  g.add(lintel, finial);

  const glyphRing = new THREE.Mesh(
    new THREE.TorusGeometry(18, 0.6, 10, 42),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.78 })
  );
  glyphRing.position.set(0, 20, 0);
  g.add(glyphRing);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 7.5, 310, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffcf60,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beacon.position.set(0, 155, 0);
  g.add(beacon);

  return { group: g, beacon, glyphRing, pennants };
}
