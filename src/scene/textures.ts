import * as THREE from 'three';

export interface ProceduralTextureSet {
  oakFloor: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  mahoganyWood: THREE.CanvasTexture;
  stoneHearth: THREE.CanvasTexture;
  hearthRug: THREE.CanvasTexture;
  libraryRug: THREE.CanvasTexture;
  nookBlanket: THREE.CanvasTexture;
  celestialGlobe: THREE.CanvasTexture;
  paintingAutumn: THREE.CanvasTexture;
  paintingBotanical: THREE.CanvasTexture;
  rainGlassCanvas: HTMLCanvasElement;
  rainGlassTexture: THREE.CanvasTexture;
  radialShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createOakFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;

  for (let r = 0; r < plankRows; r++) {
    const y = r * plankH;
    const offset = (r % 2) * 180 + ((r * 73) % 90);
    const cols = 3;
    const plankW = 512 / cols;

    for (let col = -1; col <= cols; col++) {
      const x = col * plankW + (offset % plankW);
      const tone = 0.86 + ((r * 13 + col * 7) % 10) * 0.024;
      const baseR = Math.round(98 * tone);
      const baseG = Math.round(64 * tone);
      const baseB = Math.round(39 * tone);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Wood grain streaks
      for (let g = 0; g < 14; g++) {
        const gy = y + 4 + ((g * 4.5 + col * 3) % (plankH - 8));
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(38,22,12,0.18)' : 'rgba(155,108,68,0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.bezierCurveTo(
          x + plankW * 0.35,
          gy + Math.sin(g + r) * 3,
          x + plankW * 0.7,
          gy - Math.cos(g) * 3,
          x + plankW - 2,
          gy,
        );
        ctx.stroke();
      }

      // Plank seams
      ctx.strokeStyle = '#2a180d';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
    }
  }

  return configureColorTex(c, maxAniso, 4, 4);
}

function createPlasterWallTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d9ccb8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(178,158,132,0.07)' : 'rgba(250,244,232,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTex(c, maxAniso, 3, 2);
}

function createMahoganyTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#472517';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 48; i++) {
    const y = (i / 48) * 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(26, 11, 6, 0.35)' : 'rgba(112, 61, 36, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 4, 170, y - Math.cos(i) * 4, 256, y);
    ctx.stroke();
  }

  return configureColorTex(c, maxAniso, 2, 2);
}

function createStoneHearthTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#47423d';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 7;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 40;
    while (x < 512) {
      const w = 68 + ((r * 37 + Math.floor(x)) % 46);
      const v = 88 + ((r * 19 + Math.floor(x) * 3) % 38);
      ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 6})`;
      ctx.beginPath();
      ctx.roundRect(x + 3, r * rowH + 3, w - 6, rowH - 6, 9);
      ctx.fill();

      // Subtle warm highlight
      ctx.fillStyle = 'rgba(255,235,205,0.08)';
      ctx.beginPath();
      ctx.roundRect(x + 6, r * rowH + 5, w - 14, rowH * 0.35, 6);
      ctx.fill();

      x += w;
    }
  }

  return configureColorTex(c, maxAniso, 2, 2);
}

function createWovenRugTexture(
  maxAniso: number,
  bg: string,
  border1: string,
  border2: string,
  medallion: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = border1;
  ctx.lineWidth = 22;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = border2;
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, 416, 416);
  ctx.strokeRect(64, 64, 384, 384);

  // Geometric corner ornaments
  const corners = [
    [96, 96],
    [416, 96],
    [96, 416],
    [416, 416],
  ];
  ctx.fillStyle = border2;
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx + 22, cy);
    ctx.lineTo(cx, cy + 22);
    ctx.lineTo(cx - 22, cy);
    ctx.closePath();
    ctx.fill();
  });

  // Central diamond medallion
  ctx.fillStyle = medallion;
  ctx.beginPath();
  ctx.moveTo(256, 130);
  ctx.lineTo(382, 256);
  ctx.lineTo(256, 382);
  ctx.lineTo(130, 256);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = border2;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = border1;
  ctx.beginPath();
  ctx.arc(256, 256, 34, 0, Math.PI * 2);
  ctx.fill();

  // Woven thread texture
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,240,210,0.04)';
    ctx.fillRect(0, y, 512, 1);
  }

  return configureColorTex(c, maxAniso, 1, 1);
}

function createPlaidBlanketTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b4331';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(229, 185, 114, 0.28)';
  for (let i = 0; i < 256; i += 32) {
    ctx.fillRect(i, 0, 8, 256);
    ctx.fillRect(0, i, 256, 8);
  }
  ctx.fillStyle = 'rgba(38, 49, 43, 0.42)';
  for (let i = 16; i < 256; i += 64) {
    ctx.fillRect(i, 0, 12, 256);
    ctx.fillRect(0, i, 256, 12);
  }

  return configureColorTex(c, maxAniso, 1, 1);
}

function createGlobeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  // Warm antique parchment ocean
  ctx.fillStyle = '#c8b388';
  ctx.fillRect(0, 0, 512, 256);

  // Stylized vintage landmasses
  ctx.fillStyle = '#8f966a';
  const blobs = [
    [95, 85, 48, 32],
    [130, 165, 28, 42],
    [255, 76, 52, 28],
    [275, 145, 34, 48],
    [350, 92, 64, 34],
    [405, 180, 32, 24],
  ];
  blobs.forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  });

  // Latitude / Longitude graticule lines
  ctx.strokeStyle = 'rgba(72, 52, 32, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // Equator highlight
  ctx.strokeStyle = 'rgba(130, 48, 32, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 128);
  ctx.stroke();

  return configureColorTex(c, maxAniso, 1, 1);
}

function createPaintingTexture(maxAniso: number, variant: 'autumn' | 'botanical'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);

  if (variant === 'autumn') {
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#4d5c6b');
    grad.addColorStop(0.55, '#d6a46c');
    grad.addColorStop(1, '#3f2e22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);

    // Distant hills
    ctx.fillStyle = '#4e4842';
    ctx.beginPath();
    ctx.moveTo(0, 210);
    ctx.quadraticCurveTo(95, 165, 256, 200);
    ctx.lineTo(256, 320);
    ctx.lineTo(0, 320);
    ctx.fill();

    // Amber moon
    ctx.fillStyle = '#f6dfb0';
    ctx.beginPath();
    ctx.arc(178, 92, 22, 0, Math.PI * 2);
    ctx.fill();

    // Pine silhouettes
    ctx.fillStyle = '#242b23';
    for (let i = 0; i < 6; i++) {
      const px = 28 + i * 42;
      const py = 250 + (i % 2) * 14;
      ctx.beginPath();
      ctx.moveTo(px, py - 95);
      ctx.lineTo(px + 24, py);
      ctx.lineTo(px - 24, py);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#ece2ce';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#9c8666';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 220, 284);

    // Botanical fern stem & fronds
    ctx.strokeStyle = '#3b5438';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 280);
    ctx.quadraticCurveTo(118, 160, 144, 52);
    ctx.stroke();

    ctx.fillStyle = '#4a6845';
    for (let i = 0; i < 11; i++) {
      const t = i / 11;
      const sy = 255 - t * 185;
      const sx = 128 + Math.sin(t * 2.2) * 8;
      const len = 46 * (1 - t * 0.55);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.45);
      ctx.beginPath();
      ctx.ellipse(-len * 0.5, 0, len * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(sx, sy - 6);
      ctx.rotate(0.45);
      ctx.beginPath();
      ctx.ellipse(len * 0.5, 0, len * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return configureColorTex(c, maxAniso, 1, 1);
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 7, 4, 0.62)');
  grad.addColorStop(0.55, 'rgba(12, 7, 4, 0.24)');
  grad.addColorStop(1, 'rgba(12, 7, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const oakFloor = createOakFloorTexture(maxAnisotropy);
  const plasterWall = createPlasterWallTexture(maxAnisotropy);
  const mahoganyWood = createMahoganyTexture(maxAnisotropy);
  const stoneHearth = createStoneHearthTexture(maxAnisotropy);
  const hearthRug = createWovenRugTexture(
    maxAnisotropy,
    '#6e2b24',
    '#2a3942',
    '#d8b068',
    '#4d1e19',
  );
  const libraryRug = createWovenRugTexture(
    maxAnisotropy,
    '#244034',
    '#5e2922',
    '#d7b46a',
    '#1b3027',
  );
  const nookBlanket = createPlaidBlanketTexture(maxAnisotropy);
  const celestialGlobe = createGlobeTexture(maxAnisotropy);
  const paintingAutumn = createPaintingTexture(maxAnisotropy, 'autumn');
  const paintingBotanical = createPaintingTexture(maxAnisotropy, 'botanical');

  const [rainGlassCanvas] = makeCanvas(256, 256);
  const rainGlassTexture = new THREE.CanvasTexture(rainGlassCanvas);
  rainGlassTexture.wrapS = THREE.RepeatWrapping;
  rainGlassTexture.wrapT = THREE.RepeatWrapping;

  const radialShadow = createRadialShadowTexture();

  return {
    oakFloor,
    plasterWall,
    mahoganyWood,
    stoneHearth,
    hearthRug,
    libraryRug,
    nookBlanket,
    celestialGlobe,
    paintingAutumn,
    paintingBotanical,
    rainGlassCanvas,
    rainGlassTexture,
    radialShadow,
    dispose: () => {
      oakFloor.dispose();
      plasterWall.dispose();
      mahoganyWood.dispose();
      stoneHearth.dispose();
      hearthRug.dispose();
      libraryRug.dispose();
      nookBlanket.dispose();
      celestialGlobe.dispose();
      paintingAutumn.dispose();
      paintingBotanical.dispose();
      rainGlassTexture.dispose();
      radialShadow.dispose();
    },
  };
}
