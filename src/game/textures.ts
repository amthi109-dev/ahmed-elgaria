import * as THREE from 'three';

export interface ProceduralTextureSet {
  sandColor: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  rockColor: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  tentPattern: THREE.CanvasTexture;
  rugPattern: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Wind-rippled desert sand albedo + bump
  const [sandC, sandCtx] = makeCanvas(512, 512);
  const [sandBC, sandBCtx] = makeCanvas(512, 512);
  const sImg = sandCtx.createImageData(512, 512);
  const bImg = sandBCtx.createImageData(512, 512);

  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const u = (x / 512) * Math.PI * 2;
      const v = (y / 512) * Math.PI * 2;
      // Seamless wind ripples
      const warp = Math.sin(u * 2 + Math.cos(v * 3) * 0.4) * 0.35;
      const ripple = Math.sin(v * 14 + warp * 4.5) * 0.5 + 0.5;
      const micro = Math.sin(u * 28 + v * 6) * 0.12;
      const grain = (Math.random() - 0.5) * 0.14;
      const h = Math.max(0, Math.min(1, ripple * 0.65 + 0.25 + micro + grain));

      // Warm golden-ochre desert sand
      sImg.data[idx] = Math.round(202 + h * 36);
      sImg.data[idx + 1] = Math.round(160 + h * 33);
      sImg.data[idx + 2] = Math.round(104 + h * 26);
      sImg.data[idx + 3] = 255;

      const bv = Math.round(h * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  sandCtx.putImageData(sImg, 0, 0);
  sandBCtx.putImageData(bImg, 0, 0);
  const sandColor = configureTexture(new THREE.CanvasTexture(sandC), 72, 72, true, maxAniso);
  const sandBump = configureTexture(new THREE.CanvasTexture(sandBC), 72, 72, false, maxAniso);

  // 2. Stratified sandstone canyon albedo + bump
  const [rockC, rockCtx] = makeCanvas(512, 512);
  const [rockBC, rockBCtx] = makeCanvas(512, 512);
  const rImg = rockCtx.createImageData(512, 512);
  const rbImg = rockBCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const strata = Math.sin(y * 0.08) * 0.4 + Math.sin(y * 0.27) * 0.3 + Math.cos(y * 0.03) * 0.3;
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const crack = Math.sin(x * 0.09 + strata * 2.1) * 0.15;
      const grain = (Math.random() - 0.5) * 0.12;
      const t = Math.max(0, Math.min(1, 0.5 + strata * 0.38 + crack + grain));
      rImg.data[idx] = Math.round(126 + t * 72);
      rImg.data[idx + 1] = Math.round(78 + t * 48);
      rImg.data[idx + 2] = Math.round(49 + t * 30);
      rImg.data[idx + 3] = 255;

      const bv = Math.round(t * 255);
      rbImg.data[idx] = bv;
      rbImg.data[idx + 1] = bv;
      rbImg.data[idx + 2] = bv;
      rbImg.data[idx + 3] = 255;
    }
  }
  rockCtx.putImageData(rImg, 0, 0);
  rockBCtx.putImageData(rbImg, 0, 0);
  const rockColor = configureTexture(new THREE.CanvasTexture(rockC), 2, 2, true, maxAniso);
  const rockBump = configureTexture(new THREE.CanvasTexture(rockBC), 2, 2, false, maxAniso);

  // 3. Weathered carved ruin limestone blocks
  const [stC, stCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#c9b38c';
  stCtx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 512 / cols;
    const off = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 175 + Math.floor(Math.random() * 35);
      stCtx.fillStyle = `rgb(${shade + 12}, ${shade - 4}, ${shade - 34})`;
      stCtx.fillRect(c * colW + off + 3, r * rowH + 3, colW - 6, rowH - 6);
      // Subtle chipped highlight
      stCtx.fillStyle = 'rgba(255,244,218,0.18)';
      stCtx.fillRect(c * colW + off + 4, r * rowH + 4, colW - 8, 5);
    }
  }
  for (let i = 0; i < 6500; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    stCtx.fillStyle = Math.random() > 0.5 ? 'rgba(90,68,42,0.12)' : 'rgba(245,232,200,0.12)';
    stCtx.fillRect(px, py, 2, 2);
  }
  const stoneColor = configureTexture(new THREE.CanvasTexture(stC), 2, 2, true, maxAniso);

  // 4. Woven Bedouin tent fabric
  const [tC, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#8b2f23';
  tCtx.fillRect(0, 0, 256, 256);
  const stripes = [
    { y: 20, h: 18, color: '#e5d4b0' },
    { y: 44, h: 10, color: '#2b2019' },
    { y: 112, h: 28, color: '#d7a44b' },
    { y: 118, h: 16, color: '#2b2019' },
    { y: 188, h: 20, color: '#e5d4b0' },
    { y: 214, h: 10, color: '#5d2018' },
  ];
  for (const s of stripes) {
    tCtx.fillStyle = s.color;
    tCtx.fillRect(0, s.y, 256, s.h);
  }
  // Diamond motifs
  tCtx.fillStyle = '#e5d4b0';
  for (let x = 16; x < 256; x += 32) {
    tCtx.beginPath();
    tCtx.moveTo(x, 120);
    tCtx.lineTo(x + 8, 126);
    tCtx.lineTo(x, 132);
    tCtx.lineTo(x - 8, 126);
    tCtx.closePath();
    tCtx.fill();
  }
  const tentPattern = configureTexture(new THREE.CanvasTexture(tC), 1, 1, true, maxAniso);

  // 5. Woven Persian/Bedouin carpet
  const [rgC, rgCtx] = makeCanvas(256, 256);
  rgCtx.fillStyle = '#7e2620';
  rgCtx.fillRect(0, 0, 256, 256);
  rgCtx.strokeStyle = '#d4a24a';
  rgCtx.lineWidth = 10;
  rgCtx.strokeRect(18, 18, 220, 220);
  rgCtx.strokeStyle = '#204954';
  rgCtx.lineWidth = 6;
  rgCtx.strokeRect(36, 36, 184, 184);
  rgCtx.fillStyle = '#e6d3ad';
  rgCtx.beginPath();
  rgCtx.moveTo(128, 70);
  rgCtx.lineTo(176, 128);
  rgCtx.lineTo(128, 186);
  rgCtx.lineTo(80, 128);
  rgCtx.closePath();
  rgCtx.fill();
  rgCtx.fillStyle = '#204954';
  rgCtx.beginPath();
  rgCtx.moveTo(128, 96);
  rgCtx.lineTo(154, 128);
  rgCtx.lineTo(128, 160);
  rgCtx.lineTo(102, 128);
  rgCtx.closePath();
  rgCtx.fill();
  const rugPattern = configureTexture(new THREE.CanvasTexture(rgC), 1, 1, true, maxAniso);

  // 6. Soft radial contact shadow decal
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(28, 16, 6, 0.55)');
  csGrad.addColorStop(0.55, 'rgba(28, 16, 6, 0.24)');
  csGrad.addColorStop(1, 'rgba(28, 16, 6, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 7. Soft dust puff sprite
  const [dC, dCtx] = makeCanvas(64, 64);
  const dGrad = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(242, 214, 165, 0.9)');
  dGrad.addColorStop(0.45, 'rgba(220, 180, 120, 0.45)');
  dGrad.addColorStop(1, 'rgba(200, 155, 96, 0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustSprite = new THREE.CanvasTexture(dC);
  dustSprite.colorSpace = THREE.SRGBColorSpace;
  dustSprite.needsUpdate = true;

  const list = [
    sandColor,
    sandBump,
    rockColor,
    rockBump,
    stoneColor,
    tentPattern,
    rugPattern,
    contactShadow,
    dustSprite,
  ];

  return {
    sandColor,
    sandBump,
    rockColor,
    rockBump,
    stoneColor,
    tentPattern,
    rugPattern,
    contactShadow,
    dustSprite,
    dispose: () => list.forEach((t) => t.dispose()),
  };
}
