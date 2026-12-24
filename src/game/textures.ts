import * as THREE from 'three';

function setupTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 8,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  colonialBrick: THREE.CanvasTexture;
  colonialBump: THREE.CanvasTexture;
  zincRoof: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dominicanFlag: THREE.CanvasTexture;
  basketballCourt: THREE.CanvasTexture;
  signColmadon: THREE.CanvasTexture;
  signBanca: THREE.CanvasTexture;
  signTaller: THREE.CanvasTexture;
  signLa42: THREE.CanvasTexture;
  signRadio: THREE.CanvasTexture;
  signResort: THREE.CanvasTexture;
  signMonumento: THREE.CanvasTexture;
  pnDoor: THREE.CanvasTexture;
  conchoSign: THREE.CanvasTexture;
  marble: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  obeliskMural: THREE.CanvasTexture;
  monumentoShaft: THREE.CanvasTexture;
  plazaSunburst: THREE.CanvasTexture;
  roundaboutAsphalt: THREE.CanvasTexture;
  weatheredConcrete: THREE.CanvasTexture;
  vicicSign: THREE.CanvasTexture;
  toyotaWhite: THREE.CanvasTexture;
  daihatsuSign: THREE.CanvasTexture;
  decal115: THREE.CanvasTexture;
  decalSuzuki: THREE.CanvasTexture;
  decal90: THREE.CanvasTexture;
  pnHood: THREE.CanvasTexture;
  pnMotoSide: THREE.CanvasTexture;
  skinMap: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  eyeIris: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

// Converts a grayscale height canvas into a real OpenGL tangent-space normal map
function heightCanvasToNormal(heightCanvas: HTMLCanvasElement, strength = 2.6, repeatX = 1, repeatY = 1, aniso = 8): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const img = oCtx.createImageData(w, h);
  const dst = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  oCtx.putImageData(img, 0, 0);
  return setupTex(out, repeatX, repeatY, aniso, false);
}

function makeAsphaltSet(aniso: number) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hCan = document.createElement('canvas');
  hCan.width = size;
  hCan.height = size;
  const hCtx = hCan.getContext('2d')!;

  const rCan = document.createElement('canvas');
  rCan.width = size;
  rCan.height = size;
  const rCtx = rCan.getContext('2d')!;

  ctx.fillStyle = '#23262c';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4'; // matte tarmac
  rCtx.fillRect(0, 0, size, size);

  // Fine mineral aggregate
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 24 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
    const hv = 90 + Math.floor(Math.random() * 90);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // Polished darker tire wear tracks (slightly glossier roughness!)
  ctx.fillStyle = 'rgba(10,12,16,0.34)';
  ctx.fillRect(88, 0, 92, size);
  ctx.fillRect(332, 0, 92, size);
  rCtx.fillStyle = '#8a8a8a';
  rCtx.fillRect(88, 0, 92, size);
  rCtx.fillRect(332, 0, 92, size);

  // Organic tar cracks
  ctx.strokeStyle = 'rgba(8,9,12,0.85)';
  hCtx.strokeStyle = '#1a1a1a';
  for (let k = 0; k < 12; k++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.lineWidth = 1.2 + Math.random() * 1.4;
    hCtx.lineWidth = 2.4;
    ctx.beginPath();
    hCtx.beginPath();
    ctx.moveTo(cx, cy);
    hCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (Math.random() - 0.5) * 38;
      cy += (Math.random() - 0.5) * 44;
      ctx.lineTo(cx, cy);
      hCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    hCtx.stroke();
  }

  // Crisp weathered white lane edges & double yellow centerline
  ctx.fillStyle = 'rgba(235,238,242,0.92)';
  ctx.fillRect(14, 0, 12, size);
  ctx.fillRect(size - 26, 0, 12, size);
  ctx.fillStyle = 'rgba(250,204,21,0.96)';
  ctx.fillRect(243, 0, 9, size);
  ctx.fillRect(260, 0, 9, size);

  return {
    asphalt: setupTex(c, 1, 6, aniso, true),
    asphaltNormal: heightCanvasToNormal(hCan, 2.2, 1, 6, aniso),
    asphaltRoughness: setupTex(rCan, 1, 6, aniso, false),
  };
}

function makeWaterNormal(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const hCan = document.createElement('canvas');
  hCan.width = size;
  hCan.height = size;
  const ctx = hCan.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  // Seamless periodic multi-octave wave heightfield
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const w1 = Math.sin(u * 3 + v * 2) * 0.35;
      const w2 = Math.cos(u * 5 - v * 4) * 0.25;
      const w3 = Math.sin(u * 8 + v * 7) * 0.18;
      const w4 = Math.cos(u * 13 - v * 11) * 0.12;
      const val = Math.max(0, Math.min(255, Math.round((0.5 + (w1 + w2 + w3 + w4) * 0.45) * 255)));
      const i = (y * size + x) * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return heightCanvasToNormal(hCan, 3.2, 22, 22, aniso);
}

function makeConcreteSet(aniso: number) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#d4cec2';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle architectural formwork panel seams
  ctx.strokeStyle = 'rgba(72,66,58,0.28)';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 4;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.stroke();
  }

  // Tie holes & plaster grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = 0.03 + Math.random() * 0.07;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(60,55,48,${a})` : `rgba(255,252,246,${a})`;
    ctx.fillRect(x, y, 3, 3);
    const hv = 110 + Math.floor(Math.random() * 40);
    bCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const grad = ctx.createLinearGradient(0, 340, 0, size);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(42,38,32,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 340, size, 172);

  return {
    concreteWall: setupTex(c, 1, 1, aniso, true),
    concreteBump: setupTex(b, 1, 1, aniso, false),
  };
}

function makeColonialBrickSet(aniso: number) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#c8beae'; // coral lime mortar
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#252525';
  bCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const shade = Math.random();
      ctx.fillStyle =
        shade < 0.33 ? '#b5674b' : shade < 0.66 ? '#c97a58' : '#a85d43';
      ctx.fillRect(k * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
      const bv = 175 + Math.floor(Math.random() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(k * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }
  return {
    colonialBrick: setupTex(c, 2, 2, aniso, true),
    colonialBump: heightCanvasToNormal(b, 2.4, 2, 2, aniso),
  };
}

function makeDominicanFlag(aniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // White cross background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const crossT = 56;
  const qw = (w - crossT) / 2;
  const qh = (h - crossT) / 2;

  // Top-left & Bottom-right: Ultramarine Blue (#002D62)
  ctx.fillStyle = '#002d62';
  ctx.fillRect(0, 0, qw, qh);
  ctx.fillRect(qw + crossT, qh + crossT, qw, qh);

  // Top-right & Bottom-left: Vermilion Red (#CE1126)
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(qw + crossT, 0, qw, qh);
  ctx.fillRect(0, qh + crossT, qw, qh);

  // Stylized Dominican Coat of Arms emblem in exact center of cross
  const cx = w / 2;
  const cy = h / 2;
  // Laurel & palm branches arc
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, Math.PI * 0.25, Math.PI * 0.78, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 26, Math.PI * 0.85, Math.PI * 1.38, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 26, -Math.PI * 0.38, Math.PI * 0.15, false);
  ctx.stroke();

  // Inner shield
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 12, cy - 14, 24, 24);
  ctx.fillStyle = '#002d62';
  ctx.fillRect(cx - 12, cy - 14, 10, 10);
  ctx.fillRect(cx + 2, cy, 10, 10);
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(cx + 2, cy - 14, 10, 10);
  ctx.fillRect(cx - 12, cy, 10, 10);
  // Gold Bible centerpiece
  ctx.fillStyle = '#eab308';
  ctx.fillRect(cx - 4, cy - 5, 8, 9);

  // Blue top ribbon & red bottom ribbon
  ctx.fillStyle = '#002d62';
  ctx.fillRect(cx - 18, cy - 26, 36, 7);
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(cx - 16, cy + 16, 32, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function makeMarbleSet(aniso: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#f2eee6';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle carved ashlar block joints & warm veins
  ctx.strokeStyle = 'rgba(130,122,110,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    bCtx.strokeStyle = '#404040';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }
  ctx.strokeStyle = 'rgba(165,156,142,0.22)';
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    const y0 = Math.random() * 512;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + 28, 340, y0 - 28, 512, y0 + 16);
    ctx.stroke();
  }
  return {
    marble: setupTex(c, 2, 4, aniso, true),
    marbleBump: setupTex(b, 2, 4, aniso, false),
  };
}

function makeCobblestone(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a4338';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    const off = (y % 2) * 16;
    for (let x = -1; x < 9; x++) {
      const shade = 122 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${shade},${shade - 6},${shade - 14})`;
      ctx.fillRect(x * 32 + off + 2, y * 32 + 2, 28, 28);
    }
  }
  return setupTex(c, 6, 6, aniso, true);
}

function makeGrass(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3c6832';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8500; i++) {
    const g = 86 + Math.floor(Math.random() * 54);
    const r = 42 + Math.floor(Math.random() * 38);
    const b = 28 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${r},${g},${b},0.65)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
  }
  return setupTex(c, 18, 18, aniso, true);
}

function makeSand(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2e4c6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 222 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v - 16},${v - 44},0.55)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return setupTex(c, 6, 10, aniso, true);
}

function makeZincRoof(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = '#8b95a2';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = '#55606e';
    ctx.fillRect(x + 4, 0, 4, 256);
  }
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = 'rgba(138,76,42,0.22)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 14, 10);
  }
  return setupTex(c, 2, 2, aniso, true);
}

function makeBasketballCourt(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(28, 22, 456, 212);
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(42, 34, 428, 188);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 34, 428, 188);
  ctx.beginPath();
  ctx.moveTo(256, 34);
  ctx.lineTo(256, 222);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 128, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(42, 90, 74, 76);
  ctx.strokeRect(42, 90, 74, 76);
  ctx.fillRect(396, 90, 74, 76);
  ctx.strokeRect(396, 90, 74, 76);
  ctx.beginPath();
  ctx.arc(64, 128, 72, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(448, 128, 72, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  return setupTex(c, 1, 1, aniso, true);
}

function makeSign(
  bg: string,
  border: string,
  title: string,
  subtitle: string,
  textColor: string,
  accentColor: string,
  aniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = accentColor;
  ctx.fillRect(16, 134, 480, 40);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 78);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(subtitle, 256, 154);
  return setupTex(c, 1, 1, aniso, true);
}

function makePnDoor(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 82, 256, 46);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 74, 256, 8);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POLICÍA', 128, 40);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#dc2626';
  ctx.fillText('NACIONAL · RD', 128, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('P.N. · 911', 128, 113);
  return setupTex(c, 1, 1, aniso, true);
}

function makeConchoSign(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RUTA 12', 128, 40);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('HAINA · STO. DGO.', 128, 70);
  return setupTex(c, 1, 1, aniso, true);
}

// Vibrant Mirabal Sisters / Las Mariposas mural faithful to real Obelisco Macho photos
function makeObeliskMural(aniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Vertical painterly gradient (terracotta base -> fiery amber/crimson -> luminous sky blue top)
  const bg = ctx.createLinearGradient(0, h, 0, 0);
  bg.addColorStop(0, '#7c2d12');
  bg.addColorStop(0.14, '#c2410c');
  bg.addColorStop(0.32, '#f59e0b');
  bg.addColorStop(0.5, '#dc2626');
  bg.addColorStop(0.68, '#facc15');
  bg.addColorStop(0.84, '#38bdf8');
  bg.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle white marble top collar band
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, 72);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 72, w, 8);

  // Tiny square ventilation window near top peak (real architectural detail!)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(w / 2 - 11, 34, 22, 22);

  // Stylized patriotic white/blue clouds near top
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(45 + i * 38, 130 + (i % 2) * 44, 52, 22, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dramatic Dominican tricolor sash sweeping diagonally behind figures
  ctx.fillStyle = '#002d62';
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(w, 240);
  ctx.lineTo(w, 340);
  ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 460);
  ctx.lineTo(w, 280);
  ctx.lineTo(w, 305);
  ctx.lineTo(0, 485);
  ctx.closePath();
  ctx.fill();

  // Iconic colorful butterflies ("Las Mariposas") soaring up the shaft
  const drawButterfly = (bx: number, by: number, scale: number, wingColor: string, accent: string) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(scale, scale);
    ctx.fillStyle = wingColor;
    ctx.beginPath();
    ctx.ellipse(-28, -12, 30, 18, -0.4, 0, Math.PI * 2);
    ctx.ellipse(28, -12, 30, 18, 0.4, 0, Math.PI * 2);
    ctx.ellipse(-22, 16, 22, 15, 0.3, 0, Math.PI * 2);
    ctx.ellipse(22, 16, 22, 15, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-28, -14, 8, 0, Math.PI * 2);
    ctx.arc(28, -14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(-3, -24, 6, 48);
    ctx.restore();
  };

  drawButterfly(128, 178, 1.05, '#0ea5e9', '#f8fafc');
  drawButterfly(108, 308, 1.12, '#facc15', '#dc2626');
  drawButterfly(152, 412, 0.96, '#ef4444', '#facc15');
  drawButterfly(96, 512, 0.88, '#2563eb', '#38bdf8');

  // Towering heroic robed figures at base (white, blue & crimson cloaks matching photos #5-#8)
  // Left figure (blue & crimson robe)
  ctx.fillStyle = '#002d62';
  ctx.beginPath();
  ctx.moveTo(42, 955);
  ctx.lineTo(54, 650);
  ctx.lineTo(106, 650);
  ctx.lineTo(118, 955);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(78, 955);
  ctx.lineTo(86, 690);
  ctx.lineTo(132, 690);
  ctx.lineTo(140, 955);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ce1126';
  ctx.beginPath();
  ctx.moveTo(134, 955);
  ctx.lineTo(144, 665);
  ctx.lineTo(192, 665);
  ctx.lineTo(208, 955);
  ctx.closePath();
  ctx.fill();

  // Golden flagpole held aloft
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(68, 490, 6, 470);

  // Stylized warm brown portraits/heads
  const drawHead = (hx: number, hy: number) => {
    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx, hy - 8, 16, Math.PI, 0, false);
    ctx.fill();
  };
  drawHead(82, 622);
  drawHead(168, 636);

  // Base pedestal terracotta banding
  ctx.fillStyle = '#451a03';
  ctx.fillRect(0, 955, w, 69);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 948, w, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

// White/ivory marble cylindrical tower shaft with iconic diagonal spiral fluting (Monumento de Santiago)
function makeMonumentoShaft(aniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#ebe5d8';
  ctx.fillRect(0, 0, w, h);

  // Subtle carved ashlar vertical/horizontal joints
  ctx.strokeStyle = 'rgba(130,120,104,0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Iconic crisscrossing diagonal relief ribs wrapping upward!
  ctx.strokeStyle = 'rgba(110,100,85,0.42)';
  ctx.lineWidth = 5;
  for (let offset = -h; offset < w + h; offset += 64) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + h * 0.5, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset, h);
    ctx.lineTo(offset + h * 0.5, 0);
    ctx.stroke();
  }

  // Tiny recessed vertical window slits visible in photos #10/#12
  ctx.fillStyle = '#44403c';
  for (let y = 64; y < h - 40; y += 96) {
    for (let x = 48; x < w; x += 128) {
      ctx.fillRect(x - 4, y - 10, 8, 20);
    }
  }

  return setupTex(c, 2, 3, aniso, true);
}

// Sunburst radial paving texture for Plaza de la Bandera center circle (photos #1 & #3)
function makePlazaSunburst(aniso: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  ctx.fillStyle = '#ece6da';
  ctx.fillRect(0, 0, s, s);

  // Radial travertine sun rays
  ctx.strokeStyle = '#a8a29e';
  ctx.lineWidth = 4;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    ctx.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250);
    ctx.stroke();
  }

  // Concentric marble accent rings
  [78, 128, 184, 240].forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? '#78716c' : '#d6d3d1';
    ctx.lineWidth = idx === 3 ? 10 : 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

// Multi-lane asphalt roundabout ring with crisp white dashed lane dividers
function makeRoundaboutAsphalt(aniso: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 12000; i++) {
    const v = 32 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  const cx = s / 2;
  const cy = s / 2;
  // Inner and outer solid white edge lines
  [162, 248].forEach((r) => {
    ctx.strokeStyle = 'rgba(248,250,252,0.88)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Dashed lane dividers (2 middle lanes -> 3-lane boulevard roundabout!)
  [191, 219].forEach((r) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(248,250,252,0.85)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

// Weathered mossy concrete matching real Río Haina highway bridge photos
function makeWeatheredConcrete(aniso: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a3a097';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    const shade = 110 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 8},0.38)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
  }
  // Vertical tropical rain streaks & mild algae tint near base
  for (let x = 0; x < s; x += 14) {
    ctx.fillStyle = `rgba(62,68,52,${0.08 + Math.random() * 0.14})`;
    ctx.fillRect(x, 0, 5 + Math.random() * 6, s);
  }
  const grad = ctx.createLinearGradient(0, s * 0.55, 0, s);
  grad.addColorStop(0, 'rgba(65,78,52,0)');
  grad.addColorStop(1, 'rgba(48,62,38,0.48)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, s * 0.55, s, s * 0.45);
  return setupTex(c, 2, 1, aniso, true);
}

// Procedural PBR skin base tone variation & micro-pore texture (white base tinted by mat.color!)
function makeSkinTextures(aniso: number) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2ece8';
  ctx.fillRect(0, 0, s, s);

  // Subtle subsurface warmth & organic tone patches
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 18 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = Math.random() > 0.45;
    g.addColorStop(0, warm ? 'rgba(218,162,138,0.14)' : 'rgba(255,244,234,0.12)');
    g.addColorStop(1, 'rgba(242,236,232,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine skin pore micro-grain
  const rCan = document.createElement('canvas');
  rCan.width = s;
  rCan.height = s;
  const rCtx = rCan.getContext('2d')!;
  rCtx.fillStyle = '#929292'; // natural semi-matte skin (~0.57 roughness)
  rCtx.fillRect(0, 0, s, s);

  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const v = 225 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v},${v - 8},${v - 14},0.16)`;
    ctx.fillRect(x, y, 1.5, 1.5);
    const rv = 115 + Math.floor(Math.random() * 55);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  return {
    skinMap: setupTex(c, 1, 1, aniso, true),
    skinRoughness: setupTex(rCan, 1, 1, aniso, false),
  };
}

// High-detail human iris & cornea texture (warm hazel-brown with limbal ring & pupil)
function makeEyeIris(aniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  ctx.fillStyle = '#f8f6f2';
  ctx.fillRect(0, 0, s, s);

  // Subtle sclera veining at edges
  ctx.strokeStyle = 'rgba(210,120,120,0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
    ctx.lineTo(cx + Math.cos(a + 0.08) * 86, cy + Math.sin(a + 0.08) * 86);
    ctx.stroke();
  }

  // Dark outer limbal ring
  ctx.fillStyle = '#24140d';
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fill();

  // Warm brown-amber radial iris base
  const irisGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 56);
  irisGrad.addColorStop(0, '#8a5229');
  irisGrad.addColorStop(0.55, '#593318');
  irisGrad.addColorStop(1, '#26140b');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  // Fine iris radial fibers
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(205,152,96,0.38)' : 'rgba(30,14,6,0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * 53, cy + Math.sin(a) * 53);
    ctx.stroke();
  }

  // Crisp deep pupil
  ctx.fillStyle = '#050507';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  // Tiny cornea specular catchlight dot
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx + 15, cy - 16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

// Soft radial ambient-occlusion contact shadow disc beneath feet
function makeContactShadow(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2 - 2);
  g.addColorStop(0, 'rgba(8,10,16,0.68)');
  g.addColorStop(0.55, 'rgba(8,10,16,0.34)');
  g.addColorStop(1, 'rgba(8,10,16,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Crisp flat vehicle signage/decal canvas generator
function makeVehicleTextDecal(
  bg: string,
  text: string,
  fg: string,
  subtext?: string,
  borderColor?: string,
  aniso = 8
): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${subtext ? 76 : 96}px "Arial Black", "Oswald", sans-serif`;
  ctx.fillText(text, w / 2, subtext ? h * 0.42 : h * 0.52);
  if (subtext) {
    ctx.font = '800 32px "Arial", sans-serif';
    ctx.fillText(subtext, w / 2, h * 0.78);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

export function createProceduralTextures(maxAniso = 8): ProceduralTextures {
  const asphaltSet = makeAsphaltSet(maxAniso);
  const concreteSet = makeConcreteSet(maxAniso);
  const brickSet = makeColonialBrickSet(maxAniso);
  const marbleSet = makeMarbleSet(maxAniso);
  const skinSet = makeSkinTextures(maxAniso);

  const textures: ProceduralTextures = {
    ...asphaltSet,
    ...concreteSet,
    ...brickSet,
    ...marbleSet,
    ...skinSet,
    cobblestone: makeCobblestone(maxAniso),
    grass: makeGrass(maxAniso),
    sand: makeSand(maxAniso),
    zincRoof: makeZincRoof(maxAniso),
    waterNormal: makeWaterNormal(maxAniso),
    dominicanFlag: makeDominicanFlag(maxAniso),
    basketballCourt: makeBasketballCourt(maxAniso),
    signColmadon: makeSign('#0f172a', '#22c55e', 'COLMADÓN EL FLOW', 'FRÍA · DOMINÓ · HAINA', '#facc15', '#15803d', maxAniso),
    signBanca: makeSign('#fefce8', '#dc2626', 'BANCA LA SUERTE', 'LOTERÍA · PALE · TRIPLETA', '#1d4ed8', '#dc2626', maxAniso),
    signTaller: makeSign('#18181b', '#f59e0b', 'TALLER LOS MELLOS', 'CG-150 · BUJÍA · CORTE', '#fef08a', '#b91c1c', maxAniso),
    signLa42: makeSign('#09090b', '#f59e0b', 'LA 42 EN VIVO', 'DEMBOW · TARIMA · RD', '#facc15', '#dc2626', maxAniso),
    signRadio: makeSign('#0b1120', '#3b82f6', 'LA CABINA 104.5', 'AL AIRE · PODCAST #1', '#ffffff', '#dc2626', maxAniso),
    signResort: makeSign('#ffffff', '#0284c7', 'PUNTA CANA BAY', 'RESORT & PLAYA · EL ESTE', '#0369a1', '#0d9488', maxAniso),
    signMonumento: makeSign('#1c1917', '#d4af37', 'SANTIAGO · CIBAO', 'MONUMENTO DE LA RESTAURACIÓN', '#fef3c7', '#991b1b', maxAniso),
    pnDoor: makePnDoor(maxAniso),
    conchoSign: makeConchoSign(maxAniso),
    obeliskMural: makeObeliskMural(maxAniso),
    monumentoShaft: makeMonumentoShaft(maxAniso),
    plazaSunburst: makePlazaSunburst(maxAniso),
    roundaboutAsphalt: makeRoundaboutAsphalt(maxAniso),
    weatheredConcrete: makeWeatheredConcrete(maxAniso),
    vicicSign: makeVehicleTextDecal('#dc2626', 'VICIC', '#ffffff', undefined, '#dc2626', maxAniso),
    toyotaWhite: makeVehicleTextDecal('#111827', 'TOYOTA', '#f8fafc', undefined, '#111827', maxAniso),
    daihatsuSign: makeVehicleTextDecal('#dc2626', 'DAIHATSU', '#f8fafc', undefined, undefined, maxAniso),
    decal115: makeVehicleTextDecal('#b91c1c', '115', '#fef08a', undefined, '#7f1d1d', maxAniso),
    decalSuzuki: makeVehicleTextDecal('#1d4ed8', 'SUZUKI', '#ffffff', undefined, '#1e3a8a', maxAniso),
    decal90: makeVehicleTextDecal('#0f1117', '90', '#f8fafc', undefined, '#334155', maxAniso),
    pnHood: makeVehicleTextDecal('#f8fafc', 'POLICÍA', '#1e3a8a', 'NACIONAL', '#2563eb', maxAniso),
    pnMotoSide: makeVehicleTextDecal('#f8fafc', 'POLICÍA', '#1e3a8a', 'NACIONAL · RD', '#2563eb', maxAniso),
    eyeIris: makeEyeIris(maxAniso),
    contactShadow: makeContactShadow(),
    dispose() {
      Object.values(this).forEach((v) => {
        if (v instanceof THREE.Texture) v.dispose();
      });
    },
  };
  return textures;
}
