import * as THREE from 'three';
import {
  BoostData,
  CanyonData,
  CheckpointData,
  HurdleData,
  OasisData,
  StageConfig,
  WORLD_HALF_X,
  WORLD_WIDTH,
} from './types';
import { ProceduralTextureSet } from './textures';

export interface ActiveCourse {
  stage: StageConfig;
  startZ: number;
  finishZ: number;
  worldLength: number;
  finishR: number;
  oases: OasisData[];
  canyons: CanyonData[];
  checkpoints: CheckpointData[];
  hurdles: HurdleData[];
  boosts: BoostData[];
  heightAt: (x: number, z: number) => number;
  slopeAt: (x: number, z: number, angle: number) => number;
  centerX: (z: number) => number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a full repeating-hills desert stage course (هضاب متتالية).
 * Every hill climbs smoothly into a sweeping plateau crest and plunges into a valley
 * leading directly into the next hill all the way to the Sanctuary finish!
 */
export function buildStageCourse(stage: StageConfig): ActiveCourse {
  const finishZ = 320;
  const startZ = finishZ + stage.length;
  const worldLength = startZ + 480;
  const finishR = 62;

  // Deterministic pseudo-random per stage
  let seed = (stage.id + 1) * 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Gentle sweeping desert road centerline
  const centerX = (z: number): number => {
    const t = Math.max(0, Math.min(1, (startZ - z) / stage.length));
    return (
      WORLD_HALF_X +
      Math.sin(t * Math.PI * (2 + stage.id * 0.5)) * (115 + stage.id * 22) * Math.sin(t * Math.PI)
    );
  };

  // Repeating broad desert hills / plateaus (هضاب) every hillPeriod units!
  const hillBaseAt = (z: number): number => {
    const startDist = startZ - z;
    if (startDist < 0) return 0;
    const endDist = z - finishZ;
    const fadeStart = smoothstep(30, 140, startDist);
    const fadeEnd = smoothstep(45, 160, endDist);
    const env = fadeStart * fadeEnd;

    // Asymmetric plateau-like wave: smooth sweeping rise + flat-ish broad crest + thrilling descent!
    const phase = (startDist / stage.hillPeriod) * Math.PI * 2;
    const mainWave = Math.sin(phase) * 0.5 + 0.5;
    // Slight plateau flattening at the peak of every hill (classic desert هضبة silhouette!)
    const plateau = Math.pow(mainWave, 0.72) * (1 - Math.pow(mainWave, 4) * 0.14);
    const secondary = (Math.sin(phase * 0.5 + 0.7) * 0.5 + 0.5) * 0.25;

    return (plateau + secondary) * stage.hillAmp * env;
  };

  // Oases nestled naturally in the valleys BETWEEN repeating hills!
  const oases: OasisData[] = [];
  const valleyCount = Math.max(2, Math.floor(stage.length / (stage.hillPeriod * 2.1)));
  for (let i = 0; i < valleyCount; i++) {
    const oz = startZ - (i + 0.72) * stage.hillPeriod * 2.05;
    if (oz < finishZ + 170) break;
    const side = i % 2 === 0 ? -1 : 1;
    oases.push({ x: centerX(oz) + side * 62, z: oz, r: 40 + (i % 2) * 6 });
  }

  // Heightfield function combining repeating hills + flanking ridges + smooth valley oasis dips
  const heightAt = (x: number, z: number): number => {
    const cx = centerX(z);
    const distTrack = Math.abs(x - cx);

    let h = hillBaseAt(z);

    // Subtle organic cross-dune ripples along the track
    h += Math.sin(x * 0.011 + z * 0.007) * 1.6 + Math.cos(x * 0.017 - z * 0.013) * 0.8;

    // Repeating side plateau cliffs framing the corridor
    const sideRise = smoothstep(130, 390, distTrack);
    h += sideRise * (28 + Math.sin(z * 0.012 + stage.id) * 14);

    // Broad sculpted shoulder mounds on alternating sides of every hill crest
    const shoulderWave = Math.sin(((startZ - z) / stage.hillPeriod) * Math.PI * 2);
    if (shoulderWave > 0.2 && distTrack > 58 && distTrack < 180) {
      const sideBlend = 1 - smoothstep(58, 180, distTrack);
      h += sideBlend * shoulderWave * 6;
    }

    // Flatten start camp pad
    const startD = Math.hypot(x - WORLD_HALF_X, z - startZ);
    h *= smoothstep(55, 130, startD);

    // Raised majestic Finish Sanctuary terrace
    const finishD = Math.hypot(x - WORLD_HALF_X, z - finishZ);
    if (finishD < 140) {
      const fBlend = 1 - smoothstep(62, 140, finishD);
      h = h * (1 - fBlend) + 6.5 * fBlend;
    }

    // Valley oasis shallow pools
    for (const o of oases) {
      const od = Math.hypot(x - o.x, z - o.z);
      if (od < o.r + 45) {
        const baseY = Math.max(0, hillBaseAt(o.z) - 1.2);
        const shore = 1 - smoothstep(o.r * 0.82, o.r + 45, od);
        h = h * (1 - shore) + baseY * shore;
        if (od < o.r + 3) {
          const dip = 1 - smoothstep(o.r * 0.5, o.r + 3, od);
          h -= dip * 2.0;
        }
      }
    }

    return h;
  };

  const slopeAt = (x: number, z: number, angle: number): number => {
    const fx = Math.cos(angle) * 4.5;
    const fz = Math.sin(angle) * 4.5;
    const hF = heightAt(x + fx, z + fz);
    const hB = heightAt(x - fx, z - fz);
    return Math.atan2(hF - hB, 9.0);
  };

  // Checkpoints positioned right on dramatic hilltops so you crest a hill right through a glowing gate!
  const checkpoints: CheckpointData[] = [];
  for (let i = 0; i < stage.checkpointCount; i++) {
    const frac = (i + 1) / (stage.checkpointCount + 1);
    const cz = startZ - frac * stage.length;
    const cx = centerX(cz);
    const nx = centerX(cz - 25);
    checkpoints.push({
      x: cx,
      z: cz,
      rot: -Math.atan2(nx - cx, -25),
      index: i,
    });
  }

  // Flanking repeating sandstone mesas matching the hill rhythm
  const canyons: CanyonData[] = [];
  const stepZ = stage.hillPeriod * 0.85;
  for (let z = startZ - 140; z > finishZ + 90; z -= stepZ) {
    const cx = centerX(z);
    canyons.push({
      x: cx - 185 - rand() * 35,
      z: z + (rand() - 0.5) * 40,
      rx: 78 + rand() * 30,
      rz: 52 + rand() * 22,
      rot: (rand() - 0.5) * 0.7,
      height: 56 + stage.hillAmp + rand() * 28,
      seed: rand() * 20,
    });
    canyons.push({
      x: cx + 185 + rand() * 35,
      z: z + (rand() - 0.5) * 40,
      rx: 78 + rand() * 30,
      rz: 52 + rand() * 22,
      rot: (rand() - 0.5) * 0.7,
      height: 56 + stage.hillAmp + rand() * 28,
      seed: rand() * 20,
    });
  }
  // Dramatic twin cliffs framing finish sanctuary
  canyons.push(
    { x: WORLD_HALF_X - 185, z: finishZ - 70, rx: 108, rz: 66, rot: 0.2, height: 92, seed: 101 },
    { x: WORLD_HALF_X + 185, z: finishZ - 70, rx: 108, rz: 66, rot: -0.2, height: 92, seed: 202 }
  );

  // Jumpable ruin beam hurdles spaced cleanly along hills/descents
  const hurdles: HurdleData[] = [];
  for (let i = 0; i < stage.hurdleCount; i++) {
    const frac = (i + 0.65) / (stage.hurdleCount + 0.9);
    const hz = startZ - frac * stage.length;
    const offset = (i % 3 - 1) * 16;
    hurdles.push({
      x: centerX(hz) + offset,
      z: hz,
      w: 36 + (i % 2) * 6,
      rot: (rand() - 0.5) * 0.14,
    });
  }

  // Golden wind-boost rings placed invitingly on hilltops & valley straights!
  const boosts: BoostData[] = [];
  for (let i = 0; i < stage.boostCount; i++) {
    const frac = (i + 0.5) / (stage.boostCount + 0.5);
    const bz = startZ - frac * stage.length;
    const offset = (i % 2 === 0 ? 1 : -1) * 14;
    boosts.push({
      id: i + 1,
      x: centerX(bz) + offset,
      z: bz,
      collected: false,
    });
  }

  return {
    stage,
    startZ,
    finishZ,
    worldLength,
    finishR,
    oases,
    canyons,
    checkpoints,
    hurdles,
    boosts,
    heightAt,
    slopeAt,
    centerX,
  };
}

export function isInsideOasisWater(course: ActiveCourse, x: number, z: number, margin = 0): boolean {
  for (const o of course.oases) {
    if (Math.hypot(x - o.x, z - o.z) < o.r - 3 + margin) return true;
  }
  return false;
}

export function resolveCourseCollision(
  course: ActiveCourse,
  x: number,
  z: number,
  entityRadius: number
): { x: number; z: number; hit: boolean } {
  let rx = x;
  let rz = z;
  let hit = false;

  const cx = course.centerX(rz);
  const maxOff = 205;
  if (rx < cx - maxOff) {
    rx = cx - maxOff;
    hit = true;
  } else if (rx > cx + maxOff) {
    rx = cx + maxOff;
    hit = true;
  }
  rz = Math.max(course.finishZ - 110, Math.min(course.startZ + 90, rz));

  for (const c of course.canyons) {
    const cos = Math.cos(-c.rot);
    const sin = Math.sin(-c.rot);
    const lx = (rx - c.x) * cos - (rz - c.z) * sin;
    const lz = (rx - c.x) * sin + (rz - c.z) * cos;
    const erx = c.rx * 0.9 + entityRadius;
    const erz = c.rz * 0.9 + entityRadius;
    const norm = Math.hypot(lx / erx, lz / erz);
    if (norm < 1.0) {
      const push = norm > 0.001 ? 1.0 / norm : 1.0;
      const plx = norm > 0.001 ? lx * push : erx;
      const plz = norm > 0.001 ? lz * push : 0;
      const cosW = Math.cos(c.rot);
      const sinW = Math.sin(c.rot);
      rx = c.x + plx * cosW - plz * sinW;
      rz = c.z + plx * sinW + plz * cosW;
      hit = true;
    }
  }
  return { x: rx, z: rz, hit };
}

export function checkHurdleHit(course: ActiveCourse, x: number, y: number, z: number): boolean {
  const gy = course.heightAt(x, z);
  if (y > gy + 2.5) return false;
  for (const h of course.hurdles) {
    const cos = Math.cos(-h.rot);
    const sin = Math.sin(-h.rot);
    const lx = (x - h.x) * cos - (z - h.z) * sin;
    const lz = (x - h.x) * sin + (z - h.z) * cos;
    if (Math.abs(lx) < h.w * 0.48 && Math.abs(lz) < 3.6) return true;
  }
  return false;
}

export function buildDesertTerrain(course: ActiveCourse, textures: ProceduralTextureSet): THREE.Mesh {
  const segX = 110;
  const segZ = 190;
  const geo = new THREE.PlaneGeometry(WORLD_WIDTH, course.worldLength, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(WORLD_HALF_X, 0, course.worldLength / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cSand = new THREE.Color(course.stage.id === 1 ? 0xd99f68 : course.stage.id === 2 ? 0xc2ab8d : 0xe6be84);
  const cTrack = new THREE.Color(course.stage.id === 1 ? 0xbd7d48 : course.stage.id === 2 ? 0x9b8a74 : 0xd19f64);
  const cCrest = new THREE.Color(course.stage.id === 1 ? 0xf2c286 : course.stage.id === 2 ? 0xdfd3bf : 0xf6dca8);
  const cWet = new THREE.Color(0x8e724d);
  const cGrass = new THREE.Color(0x5f8241);
  const cRim = new THREE.Color(course.stage.id === 1 ? 0x94482b : 0xb26d42);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = course.heightAt(x, z);
    pos.setY(i, y);

    const dTrack = Math.abs(x - course.centerX(z));
    tmp.copy(cSand);

    if (dTrack < 28 && z > course.finishZ - 20 && z < course.startZ + 60) {
      tmp.lerp(cTrack, (1 - smoothstep(9, 28, dTrack)) * 0.5);
    }
    if (y > 4) {
      tmp.lerp(cCrest, Math.min(1, (y - 4) / (course.stage.hillAmp + 8)));
    }
    if (dTrack > 165) {
      tmp.lerp(cRim, smoothstep(165, 380, dTrack));
    }

    for (const o of course.oases) {
      const od = Math.hypot(x - o.x, z - o.z);
      if (od < o.r + 32) {
        const lush = 1 - smoothstep(o.r - 2, o.r + 32, od);
        tmp.lerp(od < o.r + 5 ? cWet : cGrass, lush * 0.72);
      }
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.sandColor,
    bumpMap: textures.sandBump,
    bumpScale: 0.52,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildOasisWater(course: ActiveCourse, o: OasisData): {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
} {
  const geo = new THREE.CircleGeometry(o.r, 38);
  geo.rotateX(-Math.PI / 2);

  const waterUniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x1e8f9c,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.85,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec2 vRipplePos;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vRipplePos = position.xz;
         float w = sin(position.x * 0.28 + uTime * 2.1) * 0.08 + cos(position.z * 0.24 - uTime * 1.6) * 0.07;
         transformed.y += w;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec2 vRipplePos;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float ring = sin(length(vRipplePos) * 0.42 - uTime * 2.2) * 0.5 + 0.5;
         float spec = pow(ring, 5.0) * 0.18;
         float edge = smoothstep(${(o.r * 0.65).toFixed(1)}, ${o.r.toFixed(1)}, length(vRipplePos));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.88, 0.9), spec);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.72, 0.64), edge * 0.45);`
      );
  };
  mat.userData.uniforms = waterUniforms;

  const mesh = new THREE.Mesh(geo, mat);
  const waterY = course.heightAt(o.x, o.z) + 1.05;
  mesh.position.set(o.x, waterY, o.z);
  mesh.receiveShadow = true;
  return { mesh, material: mat };
}
