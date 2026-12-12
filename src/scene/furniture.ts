import * as THREE from 'three';
import { BookData } from '../types/game';
import { ProceduralTextureSet } from './textures';

export interface InteractiveEntry {
  id: string;
  label: string;
  actionHint: string;
  category: 'book' | 'furniture' | 'fireplace' | 'music' | 'lamp' | 'seat';
  targetObjects: THREE.Object3D[];
  bookId?: string;
  onInteract?: () => void;
}

export interface RainSystemHandle {
  update: (dt: number, elapsed: number) => void;
  group: THREE.Group;
}

export interface FireplaceHandle {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (dt: number, elapsed: number) => void;
  stoke: () => void;
  toggleIntensity: () => string;
}

export interface AnimatedPropHandles {
  pendulum: THREE.Object3D;
  gramophoneDisc: THREE.Object3D;
  gramophoneArm: THREE.Object3D;
  globeSphere: THREE.Object3D;
  globeVelocity: { value: number };
  rollingLadder: THREE.Object3D;
  ladderTargetZ: { value: number };
  steamWisps: THREE.Mesh[];
  lampLights: Map<string, { light: THREE.PointLight; shadeMat: THREE.MeshStandardMaterial; on: boolean }>;
}

export function tagInteractive(
  obj: THREE.Object3D,
  entry: Omit<InteractiveEntry, 'targetObjects'>,
  registry: Map<string, InteractiveEntry>,
  pickMeshes: THREE.Object3D[],
): void {
  const fullEntry: InteractiveEntry = {
    ...entry,
    targetObjects: [obj],
  };
  registry.set(entry.id, fullEntry);

  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.interactiveId = entry.id;
      pickMeshes.push(child);
    }
  });
}

export function createContactShadow(
  tex: THREE.Texture,
  w: number,
  d: number,
  opacity = 0.42,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}

export function createReadableBookMesh(book: BookData): THREE.Group {
  const group = new THREE.Group();

  const coverMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(book.spineColor),
    roughness: 0.72,
    metalness: 0.05,
  });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf0e6d2,
    roughness: 0.9,
    metalness: 0.0,
  });
  const foilMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(book.accentColor),
    roughness: 0.28,
    metalness: 0.78,
  });

  // Bottom cover, page block, top cover, rounded spine, gold bands
  const w = 0.25;
  const d = 0.34;
  const h = 0.048;

  const pages = new THREE.Mesh(new THREE.BoxGeometry(w - 0.015, h - 0.014, d - 0.02), pageMat);
  pages.position.set(0.005, h * 0.5, 0);
  pages.castShadow = true;
  group.add(pages);

  const topCover = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), coverMat);
  topCover.position.set(0, h - 0.004, 0);
  topCover.castShadow = true;
  group.add(topCover);

  const botCover = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), coverMat);
  botCover.position.set(0, 0.004, 0);
  group.add(botCover);

  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(h * 0.5, h * 0.5, d, 12, 1, false, Math.PI * 0.5, Math.PI),
    coverMat,
  );
  spine.rotation.x = Math.PI / 2;
  spine.position.set(-w * 0.5, h * 0.5, 0);
  group.add(spine);

  const foilRect = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, 0.003, d * 0.58), foilMat);
  foilRect.position.set(0.01, h + 0.001, 0);
  group.add(foilRect);

  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.07), foilMat);
  ribbon.position.set(0.02, 0.01, d * 0.5 + 0.02);
  group.add(ribbon);

  return group;
}

export function createFireplace(textures: ProceduralTextureSet): FireplaceHandle {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneHearth,
    roughness: 0.92,
    metalness: 0.04,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.48,
    metalness: 0.06,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b1a,
    roughness: 0.55,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a857,
    roughness: 0.25,
    metalness: 0.9,
  });

  // Raised stone hearth slab
  const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 2.7), stoneMat);
  hearthSlab.position.set(0.25, 0.07, 0);
  hearthSlab.receiveShadow = true;
  hearthSlab.castShadow = true;
  group.add(hearthSlab);

  // Left & Right stone piers + back wall + chimney breast
  const leftPier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.52), stoneMat);
  leftPier.position.set(0.02, 0.72, -1.0);
  leftPier.castShadow = true;
  leftPier.receiveShadow = true;
  group.add(leftPier);

  const rightPier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.52), stoneMat);
  rightPier.position.set(0.02, 0.72, 1.0);
  rightPier.castShadow = true;
  rightPier.receiveShadow = true;
  group.add(rightPier);

  const fireBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.35, 1.55), new THREE.MeshStandardMaterial({
    color: 0x1e1815,
    roughness: 0.96,
  }));
  fireBack.position.set(-0.22, 0.72, 0);
  group.add(fireBack);

  const chimneyBreast = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.45, 2.25), stoneMat);
  chimneyBreast.position.set(-0.02, 2.6, 0);
  chimneyBreast.castShadow = true;
  chimneyBreast.receiveShadow = true;
  group.add(chimneyBreast);

  // Carved oak mantelpiece + corbels
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 2.68), oakMat);
  mantel.position.set(0.14, 1.46, 0);
  mantel.castShadow = true;
  mantel.receiveShadow = true;
  group.add(mantel);

  for (const zSign of [-1, 1]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.14), oakMat);
    corbel.position.set(0.24, 1.31, zSign * 0.96);
    group.add(corbel);

    // Brass candlesticks on mantel
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.055, 0.22, 12), brassMat);
    stem.position.set(0.16, 1.63, zSign * 0.92);
    group.add(stem);

    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.7 }),
    );
    candle.position.set(0.16, 1.81, zSign * 0.92);
    group.add(candle);

    const wickGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb347 }),
    );
    wickGlow.position.set(0.16, 1.89, zSign * 0.92);
    group.add(wickGlow);
  }

  // Framed autumn painting above mantel
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.74), oakMat);
  frame.position.set(0.33, 2.26, 0);
  group.add(frame);
  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.8),
    new THREE.MeshStandardMaterial({ map: textures.paintingAutumn, roughness: 0.65 }),
  );
  canvasMesh.rotation.y = Math.PI / 2;
  canvasMesh.position.set(0.358, 2.26, 0);
  group.add(canvasMesh);

  // Iron grate & charred birch logs
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), ironMat);
    bar.position.set(0.06, 0.21, i * 0.19);
    group.add(bar);
  }

  const logMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.95 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x26140d,
    emissive: new THREE.Color(0xff5a1f),
    emissiveIntensity: 1.5,
    roughness: 0.85,
  });

  const logsData = [
    { pos: [0.08, 0.28, -0.18], rot: [0.22, 0.1, 0.1] },
    { pos: [0.06, 0.28, 0.18], rot: [-0.2, -0.12, 0.05] },
    { pos: [0.04, 0.37, 0.0], rot: [0.06, 0.25, -0.15] },
  ];
  logsData.forEach((l) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.64, 10), logMat);
    log.position.set(l.pos[0], l.pos[1], l.pos[2]);
    log.rotation.set(l.rot[0] + Math.PI / 2, l.rot[1], l.rot[2]);
    group.add(log);
  });

  // Glowing coal bed
  const coalBed = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), emberMat);
  coalBed.scale.set(0.9, 0.32, 1.45);
  coalBed.position.set(0.06, 0.22, 0);
  group.add(coalBed);

  // Multi-tongue animated flames
  const flames: { mesh: THREE.Mesh; baseScaleY: number; phase: number; baseX: number; baseZ: number }[] = [];
  const flameColors = [0xff5500, 0xff8c1a, 0xffc64d, 0xff6b1a, 0xffaa33];
  for (let i = 0; i < 7; i++) {
    const flameMat = new THREE.MeshBasicMaterial({
      color: flameColors[i % flameColors.length],
      transparent: true,
      opacity: 0.88,
    });
    const flameGeo = new THREE.ConeGeometry(0.065 + (i % 3) * 0.022, 0.32 + (i % 2) * 0.12, 7);
    flameGeo.translate(0, 0.15, 0);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    const fz = (i - 3) * 0.095;
    const fx = 0.04 + (i % 2) * 0.04;
    flame.position.set(fx, 0.28, fz);
    group.add(flame);
    flames.push({
      mesh: flame,
      baseScaleY: 0.85 + (i % 3) * 0.22,
      phase: i * 1.37,
      baseX: fx,
      baseZ: fz,
    });
  }

  // Rising glowing embers
  const emberCount = 24;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(emberCount * 3);
  const emberSpeeds = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 0.18 + 0.05;
    emberPos[i * 3 + 1] = 0.28 + Math.random() * 0.9;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 0.55;
    emberSpeeds[i] = 0.32 + Math.random() * 0.45;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xffaa44, size: 0.028, transparent: true, opacity: 0.85 }),
  );
  group.add(emberPoints);

  // Warm Hearth PointLight
  const light = new THREE.PointLight(0xff8e3c, 18, 12, 1.7);
  light.position.set(0.65, 0.72, 0);
  light.castShadow = true;
  light.shadow.bias = -0.002;
  group.add(light);

  let mode: 'roaring' | 'low' = 'roaring';
  let stokeTimer = 0;

  return {
    group,
    light,
    stoke: () => {
      stokeTimer = 3.2;
      mode = 'roaring';
    },
    toggleIntensity: () => {
      mode = mode === 'roaring' ? 'low' : 'roaring';
      return mode === 'roaring' ? 'Hearth stoked to a warm blaze' : 'Hearth settled to gentle embers';
    },
    update: (dt: number, elapsed: number) => {
      stokeTimer = Math.max(0, stokeTimer - dt);
      const baseMul = (mode === 'roaring' ? 1.0 : 0.48) + (stokeTimer > 0 ? 0.55 * (stokeTimer / 3.2) : 0);

      const flicker =
        Math.sin(elapsed * 7.2) * 0.08 +
        Math.sin(elapsed * 13.7) * 0.06 +
        Math.cos(elapsed * 4.3) * 0.05;
      light.intensity = (17.5 + flicker * 14) * baseMul;

      emberMat.emissiveIntensity = (1.3 + flicker * 1.2) * baseMul;

      flames.forEach((f) => {
        const wave = Math.sin(elapsed * 9.5 + f.phase) * 0.24 + Math.cos(elapsed * 15.1 + f.phase) * 0.14;
        f.mesh.scale.set(
          0.9 + wave * 0.2,
          Math.max(0.25, (f.baseScaleY + wave) * baseMul),
          0.9 - wave * 0.15,
        );
        f.mesh.rotation.z = Math.sin(elapsed * 6.2 + f.phase) * 0.12;
        f.mesh.position.x = f.baseX + Math.sin(elapsed * 5 + f.phase) * 0.015;
      });

      const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        let y = posAttr.getY(i) + emberSpeeds[i] * dt * (0.7 + baseMul * 0.7);
        const z = posAttr.getZ(i) + Math.sin(elapsed * 2.5 + i) * 0.08 * dt;
        if (y > 1.25) {
          y = 0.26;
          posAttr.setZ(i, (Math.random() - 0.5) * 0.5);
        } else {
          posAttr.setZ(i, z);
        }
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    },
  };
}

export function createArmchairGroup(texShadow: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b3b2e,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.85,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xc97b63),
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2114,
    roughness: 0.45,
    metalness: 0.05,
  });

  group.add(createContactShadow(texShadow, 1.2, 1.2, 0.4));

  // 4 turned legs
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.18, 10), woodMat);
      leg.position.set(lx, 0.09, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Seat base & thick cushion
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.82), velvetMat);
  base.position.set(0, 0.26, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), velvetMat);
  cushion.position.set(0, 0.4, 0.03);
  cushion.castShadow = true;
  group.add(cushion);

  // Wingback & rolled armrests
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.18), velvetMat);
  backrest.position.set(0, 0.68, -0.34);
  backrest.rotation.x = -0.08;
  backrest.castShadow = true;
  group.add(backrest);

  for (const sx of [-0.39, 0.39]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.76), velvetMat);
    arm.position.set(sx, 0.49, 0.01);
    arm.castShadow = true;
    group.add(arm);

    const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.76, 12), velvetMat);
    armTop.rotation.x = Math.PI / 2;
    armTop.position.set(sx, 0.63, 0.01);
    group.add(armTop);
  }

  // Soft cream throw pillow
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.28, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xe4d5bc, roughness: 0.92 }),
  );
  pillow.position.set(-0.12, 0.56, -0.18);
  pillow.rotation.set(-0.22, 0.25, 0.08);
  group.add(pillow);

  return group;
}

export function createMahoganyBookcase(
  width: number,
  height: number,
  depth: number,
  shelves: number,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.46,
    metalness: 0.05,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x26140c,
    roughness: 0.78,
  });

  // Back panel
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.03), backMat);
  back.position.set(0, height / 2, -depth / 2 + 0.015);
  back.receiveShadow = true;
  group.add(back);

  // Side uprights + center stile if wide
  for (const sx of [-width / 2 + 0.025, width / 2 - 0.025]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, height, depth), woodMat);
    side.position.set(sx, height / 2, 0);
    side.castShadow = true;
    side.receiveShadow = true;
    group.add(side);
  }

  if (width > 1.8) {
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.04, height - 0.18, depth - 0.02), woodMat);
    mid.position.set(0, height / 2, 0);
    mid.castShadow = true;
    group.add(mid);
  }

  // Base plinth & crown molding
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.14, depth + 0.04), woodMat);
  plinth.position.set(0, 0.07, 0.01);
  group.add(plinth);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.1, depth + 0.08), woodMat);
  crown.position.set(0, height - 0.05, 0.02);
  crown.castShadow = true;
  group.add(crown);

  // Horizontal shelves
  const shelfYList: number[] = [];
  const usableH = height - 0.28;
  for (let s = 0; s <= shelves; s++) {
    const sy = 0.14 + (s / shelves) * usableH;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.034, depth - 0.02), woodMat);
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);
    if (s < shelves) {
      shelfYList.push(sy + 0.017);
    }
  }

  // Populate shelves with InstancedMesh decorative books!
  const slotsPerShelf = Math.floor((width - 0.24) / 0.052);
  const totalBooks = slotsPerShelf * shelfYList.length;
  const bookGeo = new THREE.BoxGeometry(0.042, 0.25, 0.2);
  bookGeo.translate(0, 0.125, 0);
  const bookMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.06,
  });
  const instancedBooks = new THREE.InstancedMesh(bookGeo, bookMat, totalBooks);
  instancedBooks.castShadow = true;
  instancedBooks.receiveShadow = true;

  const palette = [
    0x6e2721, 0x2b4238, 0x23344d, 0x7c5a2b, 0x4b3123, 0x5c2b3b, 0x3b4d34, 0x87623a, 0x322b3e,
  ];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let idx = 0;

  shelfYList.forEach((sy, sIdx) => {
    for (let i = 0; i < slotsPerShelf; i++) {
      const bx = -width / 2 + 0.12 + i * 0.052;
      // Leave small intentional gaps near center divider or ends
      const isDivider = width > 1.8 && Math.abs(bx) < 0.05;
      const isGap = !isDivider && ((i + sIdx * 3) % 13 === 0);

      if (isDivider || isGap) {
        dummy.scale.set(0, 0, 0);
        dummy.position.set(0, -10, 0);
      } else {
        const hScale = 0.85 + ((i * 17 + sIdx * 7) % 10) * 0.03;
        const tScale = 0.84 + ((i * 11 + sIdx * 5) % 8) * 0.04;
        const dScale = 0.88 + ((i * 13 + sIdx) % 6) * 0.03;
        dummy.position.set(bx, sy, 0.02 + ((i % 3) - 1) * 0.01);
        dummy.rotation.set(0, 0, ((i + sIdx) % 19 === 0) ? 0.09 : 0);
        dummy.scale.set(tScale, hScale, dScale);
      }
      dummy.updateMatrix();
      instancedBooks.setMatrixAt(idx, dummy.matrix);
      col.setHex(palette[(i * 5 + sIdx * 3) % palette.length]);
      instancedBooks.setColorAt(idx, col);
      idx++;
    }
  });

  instancedBooks.instanceMatrix.needsUpdate = true;
  if (instancedBooks.instanceColor) instancedBooks.instanceColor.needsUpdate = true;
  instancedBooks.computeBoundingSphere();
  group.add(instancedBooks);

  return group;
}

export function createRollingLadder(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.42,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a857,
    roughness: 0.25,
    metalness: 0.88,
  });

  // Tilted rails (top rests against shelf at x = 0, bottom extends +0.55 into room)
  const height = 2.75;
  const tiltAngle = 0.19;
  const railHolder = new THREE.Group();
  railHolder.rotation.z = -tiltAngle;

  for (const sz of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, height, 0.06), woodMat);
    rail.position.set(0, height / 2, sz);
    rail.castShadow = true;
    railHolder.add(rail);

    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 8, 16), brassMat);
    hook.position.set(-0.02, height - 0.05, sz);
    railHolder.add(hook);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12), brassMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0.01, 0.035, sz);
    railHolder.add(wheel);
  }

  for (let r = 0; r < 8; r++) {
    const ry = 0.28 + r * 0.3;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.42), woodMat);
    step.position.set(0, ry, 0);
    step.castShadow = true;
    railHolder.add(step);
  }

  group.add(railHolder);
  return group;
}

export function createScholarsDesk(
  textures: ProceduralTextureSet,
  lampRegistry: AnimatedPropHandles['lampLights'],
): { group: THREE.Group; lampHead: THREE.Group } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.42,
    metalness: 0.08,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x20382c,
    roughness: 0.65,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a857,
    roughness: 0.22,
    metalness: 0.9,
  });

  group.add(createContactShadow(textures.radialShadow, 2.1, 1.3, 0.42));

  // Desktop + emerald leather blotter
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.92), woodMat);
  top.position.set(0, 0.76, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const blotter = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.008, 0.56), leatherMat);
  blotter.position.set(0, 0.794, 0.04);
  blotter.receiveShadow = true;
  group.add(blotter);

  // Two drawer pedestals
  for (const sx of [-0.62, 0.62]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.78), woodMat);
    ped.position.set(sx, 0.37, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    group.add(ped);

    for (let d = 0; d < 3; d++) {
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.025), brassMat);
      pull.position.set(sx, 0.2 + d * 0.2, 0.4);
      group.add(pull);
    }
  }

  // Green Banker's Lamp (interactive!)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.56, 0.79, -0.22);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.035, 16), brassMat);
  lampBase.position.y = 0.017;
  lampGroup.add(lampBase);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.32, 10), brassMat);
  lampStem.position.y = 0.18;
  lampGroup.add(lampStem);

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0x216b46,
    emissive: new THREE.Color(0x52c47c),
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.1,
  });
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.22, 12, 1, false, 0, Math.PI),
    shadeMat,
  );
  shade.rotation.z = Math.PI / 2;
  shade.rotation.y = Math.PI / 2;
  shade.position.set(0, 0.34, 0.04);
  lampGroup.add(shade);

  const bankerLight = new THREE.PointLight(0xffd28a, 4.8, 5.5, 1.8);
  bankerLight.position.set(0, 0.28, 0.06);
  lampGroup.add(bankerLight);

  lampRegistry.set('lamp-banker', { light: bankerLight, shadeMat, on: true });
  group.add(lampGroup);

  // Brass inkwell + quill
  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 10), brassMat);
  inkwell.position.set(0.46, 0.815, -0.15);
  group.add(inkwell);

  const quill = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.22, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.6 }),
  );
  quill.position.set(0.48, 0.9, -0.15);
  quill.rotation.z = -0.35;
  group.add(quill);

  return { group, lampHead: lampGroup };
}

export function createGlobeStand(textures: ProceduralTextureSet): {
  group: THREE.Group;
  sphere: THREE.Mesh;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.45,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a857,
    roughness: 0.22,
    metalness: 0.9,
  });

  group.add(createContactShadow(textures.radialShadow, 0.72, 0.72, 0.38));

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.08, 16), woodMat);
  base.position.y = 0.04;
  group.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 0.68, 12), woodMat);
  pillar.position.y = 0.4;
  pillar.castShadow = true;
  group.add(pillar);

  const cradle = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.014, 8, 28, Math.PI * 1.15),
    brassMat,
  );
  cradle.position.y = 0.98;
  cradle.rotation.z = -Math.PI * 0.58;
  group.add(cradle);

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 18),
    new THREE.MeshStandardMaterial({
      map: textures.celestialGlobe,
      roughness: 0.38,
      metalness: 0.08,
    }),
  );
  sphere.position.y = 0.98;
  sphere.rotation.z = 0.35;
  sphere.castShadow = true;
  group.add(sphere);

  return { group, sphere };
}

export function createGramophone(textures: ProceduralTextureSet): {
  group: THREE.Group;
  disc: THREE.Mesh;
  arm: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.42,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdfb462,
    roughness: 0.2,
    metalness: 0.92,
  });

  // Pedestal side table
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 20), woodMat);
  tableTop.position.y = 0.72;
  tableTop.castShadow = true;
  group.add(tableTop);

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.68, 12), woodMat);
  leg.position.y = 0.36;
  leg.castShadow = true;
  group.add(leg);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.06, 16), woodMat);
  foot.position.y = 0.03;
  group.add(foot);

  // Gramophone cabinet & spinning vinyl
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.38), woodMat);
  plinth.position.y = 0.81;
  plinth.castShadow = true;
  group.add(plinth);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.01, 24),
    new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.25, metalness: 0.25 }),
  );
  disc.position.y = 0.89;
  group.add(disc);

  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0x9b3a2b, roughness: 0.7 }),
  );
  disc.add(label);

  // Brass horn using LatheGeometry
  const arm = new THREE.Group();
  arm.position.set(-0.12, 0.92, -0.12);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10), brassMat);
  neck.position.y = 0.1;
  arm.add(neck);

  const hornPts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.04, 0.12),
    new THREE.Vector2(0.09, 0.24),
    new THREE.Vector2(0.17, 0.32),
  ];
  const horn = new THREE.Mesh(
    new THREE.LatheGeometry(hornPts, 20),
    new THREE.MeshStandardMaterial({
      color: 0xdfb462,
      roughness: 0.22,
      metalness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  horn.position.set(0.05, 0.22, 0.05);
  horn.rotation.z = -0.95;
  horn.rotation.y = 0.65;
  arm.add(horn);
  group.add(arm);

  return { group, disc, arm };
}

export function createGrandfatherClock(textures: ProceduralTextureSet): {
  group: THREE.Group;
  pendulum: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.44,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a857,
    roughness: 0.22,
    metalness: 0.9,
  });

  group.add(createContactShadow(textures.radialShadow, 0.78, 0.56, 0.4));

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.36), woodMat);
  base.position.y = 0.25;
  base.castShadow = true;
  group.add(base);

  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.25, 0.3), woodMat);
  waist.position.y = 1.12;
  waist.castShadow = true;
  group.add(waist);

  const glassWin = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.85),
    new THREE.MeshStandardMaterial({
      color: 0x201812,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
    }),
  );
  glassWin.position.set(0, 1.14, 0.155);
  group.add(glassWin);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.36), woodMat);
  hood.position.y = 2.0;
  hood.castShadow = true;
  group.add(hood);

  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4ead3, roughness: 0.6 }),
  );
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 2.0, 0.18);
  group.add(dial);

  const dialRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.014, 8, 24), brassMat);
  dialRim.position.set(0, 2.0, 0.185);
  group.add(dialRim);

  // Pendulum inside waist
  const pendulum = new THREE.Group();
  pendulum.position.set(0, 1.65, 0.13);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.72, 0.01), brassMat);
  rod.position.y = -0.36;
  pendulum.add(rod);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.022, 16), brassMat);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.74;
  pendulum.add(bob);
  group.add(pendulum);

  return { group, pendulum };
}

export function createCoffeeTableWithTea(textures: ProceduralTextureSet): {
  group: THREE.Group;
  steamWisps: THREE.Mesh[];
  teaTarget: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.44,
    metalness: 0.06,
  });
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: 0xeae1cf,
    roughness: 0.22,
    clearcoat: 0.85,
  });

  group.add(createContactShadow(textures.radialShadow, 1.4, 0.9, 0.36));

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.055, 0.72), woodMat);
  top.position.y = 0.44;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.42, 8), woodMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Tea tray + teapot + mug
  const teaTarget = new THREE.Group();
  teaTarget.position.set(-0.24, 0.47, 0.04);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.02, 18), woodMat);
  tray.position.y = 0.01;
  teaTarget.add(tray);

  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), ceramicMat);
  teapot.scale.set(1, 0.82, 1);
  teapot.position.set(-0.04, 0.08, 0);
  teapot.castShadow = true;
  teaTarget.add(teapot);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.085, 12), ceramicMat);
  mug.position.set(0.09, 0.06, 0.04);
  mug.castShadow = true;
  teaTarget.add(mug);

  const teaLiquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.036, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c2d14, roughness: 0.15 }),
  );
  teaLiquid.rotation.x = -Math.PI / 2;
  teaLiquid.position.set(0.09, 0.101, 0.04);
  teaTarget.add(teaLiquid);

  // Steaming wisps
  const steamWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf7efe4, transparent: true, opacity: 0.25 }),
    );
    wisp.position.set(0.09, 0.14 + i * 0.06, 0.04);
    wisp.userData.phase = i * 1.4;
    teaTarget.add(wisp);
    steamWisps.push(wisp);
  }

  group.add(teaTarget);
  return { group, steamWisps, teaTarget };
}

export function createFloorLamp(
  id: string,
  lampRegistry: AnimatedPropHandles['lampLights'],
): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4e,
    roughness: 0.28,
    metalness: 0.88,
  });
  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xf0dfc2,
    emissive: new THREE.Color(0xffb45c),
    emissiveIntensity: 0.85,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.04, 16), brassMat);
  base.position.y = 0.02;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.56, 10), brassMat);
  pole.position.y = 0.8;
  pole.castShadow = true;
  group.add(pole);

  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.34, 18, 1, true), shadeMat);
  shade.position.y = 1.62;
  group.add(shade);

  const light = new THREE.PointLight(0xffb869, 6.2, 8.5, 1.7);
  light.position.set(0, 1.54, 0);
  group.add(light);

  lampRegistry.set(id, { light, shadeMat, on: true });
  return group;
}

export function createReadingNookSeat(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.5,
    metalness: 0.05,
  });
  const cushionMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4d44,
    roughness: 0.88,
    sheen: 0.7,
    sheenColor: new THREE.Color(0x7ca38f),
  });

  // Built-in window bench box
  const benchBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.44, 1.15), woodMat);
  benchBase.position.set(0, 0.22, 0);
  benchBase.castShadow = true;
  benchBase.receiveShadow = true;
  group.add(benchBase);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.13, 1.08), cushionMat);
  mattress.position.set(0, 0.5, 0);
  mattress.receiveShadow = true;
  group.add(mattress);

  // Throw pillows at corners
  const pillowColors = [0xc9884e, 0xd8cdb8, 0x80362b, 0x4b6358];
  const pillowPositions = [
    [-1.35, 0.68, 0.12, 0.25, 0.4],
    [-1.08, 0.65, 0.25, 0.18, 0.12],
    [1.35, 0.68, 0.12, -0.25, -0.4],
    [1.06, 0.65, 0.24, -0.18, -0.15],
  ];
  pillowPositions.forEach(([x, y, z, rz, ry], idx) => {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.34, 0.14),
      new THREE.MeshStandardMaterial({ color: pillowColors[idx], roughness: 0.92 }),
    );
    p.position.set(x, y, z);
    p.rotation.set(-0.2, ry, rz);
    p.castShadow = true;
    group.add(p);
  });

  // Folded plaid wool blanket draped over bench
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.055, 0.92),
    new THREE.MeshStandardMaterial({ map: textures.nookBlanket, roughness: 0.94 }),
  );
  blanket.position.set(0.48, 0.585, -0.05);
  blanket.rotation.y = 0.08;
  group.add(blanket);

  return group;
}

export function createRainExteriorScene(textures: ProceduralTextureSet): RainSystemHandle {
  const group = new THREE.Group();

  // Misty twilight ground outside the windows
  const yardMat = new THREE.MeshStandardMaterial({
    color: 0x162026,
    roughness: 0.95,
  });
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), yardMat);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(5, -0.1, 13.5);
  group.add(yard);

  // Pine trees silhouettes outside in the mist
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.95 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x172822, roughness: 0.9 });

  const treeCoords = [
    [1.2, 8.8, 1.1],
    [3.8, 10.6, 1.35],
    [6.6, 9.4, 1.15],
    [9.8, 7.6, 1.25],
    [10.8, 4.2, 1.05],
    [0.2, 11.2, 1.4],
    [8.6, 11.4, 1.3],
  ];

  treeCoords.forEach(([tx, tz, scale]) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 7), trunkMat);
    trunk.position.y = 1.1;
    tree.add(trunk);
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.15 - tier * 0.24, 2.1, 8),
        needleMat,
      );
      cone.position.y = 2.0 + tier * 1.15;
      tree.add(cone);
    }
    tree.position.set(tx, -0.1, tz);
    tree.scale.setScalar(scale);
    group.add(tree);
  });

  // Glowing garden lantern outside the bay window
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 1.85, 8),
    new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.6, metalness: 0.7 }),
  );
  post.position.set(5.8, 0.85, 8.2);
  group.add(post);

  const lanternGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.3, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xffc978 }),
  );
  lanternGlass.position.set(5.8, 1.9, 8.2);
  group.add(lanternGlass);

  const gardenGlow = new THREE.PointLight(0xffb868, 7, 10, 1.7);
  gardenGlow.position.set(5.8, 1.9, 8.2);
  group.add(gardenGlow);

  // Falling 3D rain streaks outside the South & East windows
  const dropCount = 460;
  const positions = new Float32Array(dropCount * 6);
  const speeds = new Float32Array(dropCount);

  const resetDrop = (i: number, randomY: boolean) => {
    // Cover South garden (x: 0..11, z: 6.7..12.5) and East garden (x: 8.3..12.5, z: 0..7)
    const inSouth = i % 3 !== 0;
    const x = inSouth ? 0.5 + Math.random() * 10.5 : 8.4 + Math.random() * 4.2;
    const z = inSouth ? 6.75 + Math.random() * 5.8 : 0.2 + Math.random() * 6.8;
    const y = randomY ? Math.random() * 5.2 : 4.6 + Math.random() * 1.2;
    const len = 0.26 + Math.random() * 0.24;

    positions[i * 6] = x;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z;
    positions[i * 6 + 3] = x - 0.04;
    positions[i * 6 + 4] = y - len;
    positions[i * 6 + 5] = z - 0.03;
    speeds[i] = 6.8 + Math.random() * 3.2;
  };

  for (let i = 0; i < dropCount; i++) {
    resetDrop(i, true);
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xaac4d9,
    transparent: true,
    opacity: 0.48,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // Pre-seed droplets on the window glass canvas
  const droplets: { x: number; y: number; speed: number; len: number; r: number }[] = [];
  for (let i = 0; i < 65; i++) {
    droplets.push({
      x: Math.random() * 256,
      y: Math.random() * 256,
      speed: 18 + Math.random() * 36,
      len: 8 + Math.random() * 18,
      r: 1.2 + Math.random() * 1.8,
    });
  }

  let glassTimer = 0;
  const ctx = textures.rainGlassCanvas.getContext('2d')!;

  return {
    group,
    update: (dt: number) => {
      const attr = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dropCount; i++) {
        const dy = speeds[i] * dt;
        const dx = -0.55 * dt;
        positions[i * 6] += dx;
        positions[i * 6 + 1] -= dy;
        positions[i * 6 + 3] += dx;
        positions[i * 6 + 4] -= dy;
        if (positions[i * 6 + 4] < -0.2) {
          resetDrop(i, false);
        }
      }
      attr.needsUpdate = true;

      // Update animated raindrop trails on window glass canvas at ~24fps
      glassTimer += dt;
      if (glassTimer >= 0.042) {
        const step = glassTimer;
        glassTimer = 0;
        ctx.clearRect(0, 0, 256, 256);
        ctx.fillStyle = 'rgba(130, 165, 195, 0.06)';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < droplets.length; i++) {
          const d = droplets[i];
          d.y += d.speed * step;
          d.x += Math.sin(d.y * 0.06 + i) * 0.35;
          if (d.y > 266) {
            d.y = -10;
            d.x = Math.random() * 256;
          }
          const grad = ctx.createLinearGradient(d.x, d.y - d.len, d.x, d.y);
          grad.addColorStop(0, 'rgba(205, 228, 248, 0.0)');
          grad.addColorStop(1, 'rgba(220, 238, 255, 0.55)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = d.r;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - d.len);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();

          ctx.fillStyle = 'rgba(235, 246, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
        textures.rainGlassTexture.needsUpdate = true;
      }
    },
  };
}
