import * as THREE from 'three';
import { CozyAudioEngine, MUSIC_TRACK_LIST } from '../audio/cozyAudio';
import { BOOKS_BY_ID } from '../data/books';
import {
  AnimatedPropHandles,
  createArmchairGroup,
  createCoffeeTableWithTea,
  createFireplace,
  createFloorLamp,
  createGlobeStand,
  createGramophone,
  createGrandfatherClock,
  createMahoganyBookcase,
  createRainExteriorScene,
  createReadableBookMesh,
  createReadingNookSeat,
  createRollingLadder,
  createScholarsDesk,
  FireplaceHandle,
  InteractiveEntry,
  RainSystemHandle,
  tagInteractive,
} from './furniture';
import { ProceduralTextureSet } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SeatPoint {
  id: string;
  label: string;
  sitPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  returnPos: THREE.Vector3;
}

export interface BuiltHouseScene {
  root: THREE.Group;
  colliders: ColliderBox[];
  interactables: Map<string, InteractiveEntry>;
  pickMeshes: THREE.Object3D[];
  seats: Map<string, SeatPoint>;
  fireplace: FireplaceHandle;
  rainSystem: RainSystemHandle;
  props: AnimatedPropHandles;
  rugBounds: { minX: number; maxX: number; minZ: number; maxZ: number }[];
}

export function buildCozyHouse(
  textures: ProceduralTextureSet,
  audio: CozyAudioEngine,
  callbacks: {
    onOpenBook: (bookId: string) => void;
    onToast: (msg: string) => void;
    onSitRequest: (seatId: string) => void;
    onSyncAudioState: () => void;
  },
): BuiltHouseScene {
  const root = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const interactables = new Map<string, InteractiveEntry>();
  const pickMeshes: THREE.Object3D[] = [];
  const seats = new Map<string, SeatPoint>();
  const lampLights: AnimatedPropHandles['lampLights'] = new Map();

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    color: 0xd8c8b0,
    roughness: 0.9,
    metalness: 0.0,
  });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    map: textures.mahoganyWood,
    roughness: 0.5,
    metalness: 0.05,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x3b2619,
    roughness: 0.82,
  });

  // 1. Floor (x: -7..8.2 = 15.2m wide, z: -5.5..6.2 = 11.7m deep)
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.oakFloor,
    roughness: 0.56,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 11.7), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0.6, 0, 0.35);
  floor.receiveShadow = true;
  root.add(floor);

  // Ceiling + heavy exposed timber beams
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 11.7), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0.6, 3.65, 0.35);
  root.add(ceiling);

  for (let bx = -5.5; bx <= 7.0; bx += 2.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 11.7), woodTrimMat);
    beam.position.set(bx, 3.54, 0.35);
    beam.castShadow = true;
    root.add(beam);
  }

  // Helper to build wall with optional collider
  const addWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    addCol = true,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);

    // Baseboard trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.16, d + 0.02), woodTrimMat);
    trim.position.set(x, 0.08, z);
    root.add(trim);

    if (addCol) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
  };

  // Perimeter Walls
  // West Wall (x = -7.0)
  addWall(-7.1, 1.825, 0.35, 0.2, 3.65, 11.9);
  // North Wall (z = -5.5)
  addWall(0.6, 1.825, -5.6, 15.4, 3.65, 0.2);

  // South Wall: Living room solid (-7.1 to 2.2), Nook Bay Window (2.2 to 7.0), SE corner (7.0 to 8.3)
  addWall(-2.45, 1.825, 6.3, 9.3, 3.65, 0.2);
  // Under & above South Bay Window
  addWall(4.6, 0.28, 6.3, 4.8, 0.56, 0.2);
  addWall(4.6, 3.38, 6.3, 4.8, 0.54, 0.2, false);
  addWall(7.65, 1.825, 6.3, 1.3, 3.65, 0.2);

  // East Wall: Library solid (z = -5.6 to 2.2), East Rainy Window (z = 2.2 to 5.2), SE corner (5.2 to 6.4)
  addWall(8.3, 1.825, -1.7, 0.2, 3.65, 7.8);
  addWall(8.3, 0.35, 3.7, 0.2, 0.7, 3.0);
  addWall(8.3, 3.35, 3.7, 0.2, 0.6, 3.0, false);
  addWall(8.3, 1.825, 5.8, 0.2, 3.65, 1.2);

  // Interior Partition Wall (x = 1.0) with Grand Archway (open z: -3.2 to 1.4)
  addWall(1.0, 1.825, -4.4, 0.24, 3.65, 2.4);
  addWall(1.0, 1.825, 3.85, 0.24, 3.65, 4.9);
  // Archway header lintel above passage
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 4.6), woodTrimMat);
  lintel.position.set(1.0, 3.38, -0.9);
  root.add(lintel);

  // Half-pillars framing Reading Nook entrance at z = 1.8
  for (const px of [1.45, 7.95]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.65, 0.32), woodTrimMat);
    pillar.position.set(px, 1.825, 1.8);
    pillar.castShadow = true;
    root.add(pillar);
  }
  const nookBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 0.32), woodTrimMat);
  nookBeam.position.set(4.7, 3.45, 1.8);
  root.add(nookBeam);

  // Bay Window Mullions & Rain-Streaked Glass Panes (South & East Nook Windows)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb9d1e4,
    map: textures.rainGlassTexture,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });

  // South Bay Window Glass + Mullions
  const southGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.76, 2.58), glassMat);
  southGlass.position.set(4.6, 1.84, 6.26);
  southGlass.rotation.y = Math.PI;
  southGlass.renderOrder = 2;
  root.add(southGlass);

  for (let mx = 2.25; mx <= 6.95; mx += 1.175) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.6, 0.14), woodTrimMat);
    bar.position.set(mx, 1.84, 6.24);
    root.add(bar);
  }
  const southMidBar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, 0.14), woodTrimMat);
  southMidBar.position.set(4.6, 1.84, 6.24);
  root.add(southMidBar);

  // East Window Glass + Mullions
  const eastGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 2.4), glassMat);
  eastGlass.position.set(8.26, 1.88, 3.7);
  eastGlass.rotation.y = -Math.PI / 2;
  eastGlass.renderOrder = 2;
  root.add(eastGlass);

  for (const mz of [2.25, 3.7, 5.15]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.45, 0.07), woodTrimMat);
    bar.position.set(8.24, 1.88, mz);
    root.add(bar);
  }

  // Woven Rugs (offset >= 0.02 above floor to avoid Z-fighting)
  const hearthRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.02, 3.6),
    new THREE.MeshStandardMaterial({ map: textures.hearthRug, roughness: 0.92 }),
  );
  hearthRug.position.set(-3.6, 0.015, 0.1);
  hearthRug.receiveShadow = true;
  root.add(hearthRug);

  const libraryRug = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.02, 3.8),
    new THREE.MeshStandardMaterial({ map: textures.libraryRug, roughness: 0.92 }),
  );
  libraryRug.position.set(4.6, 0.015, -1.9);
  libraryRug.receiveShadow = true;
  root.add(libraryRug);

  const rugBounds = [
    { minX: -5.7, maxX: -1.5, minZ: -1.7, maxZ: 1.9 },
    { minX: 2.2, maxX: 7.0, minZ: -3.8, maxZ: 0.0 },
  ];

  // 2. Hearth Living Room Furniture
  const fireplace = createFireplace(textures);
  fireplace.group.position.set(-6.75, 0, 0);
  root.add(fireplace.group);
  colliders.push({ minX: -7.1, maxX: -5.9, minZ: -1.4, maxZ: 1.4 });
  tagInteractive(
    fireplace.group,
    {
      id: 'fireplace-hearth',
      label: 'Stone Hearth Fireplace',
      actionHint: 'Stoke the birch fire',
      category: 'fireplace',
      onInteract: () => {
        fireplace.stoke();
        audio.triggerStokeFire();
        callbacks.onToast('You stoke the birch logs; golden embers rise up the flue.');
      },
    },
    interactables,
    pickMeshes,
  );

  // Two Plush Armchairs facing the hearth
  const chair1 = createArmchairGroup(textures.radialShadow);
  chair1.position.set(-2.15, 0, -1.45);
  chair1.rotation.y = -Math.PI * 0.34;
  root.add(chair1);
  colliders.push({ minX: -2.65, maxX: -1.65, minZ: -1.95, maxZ: -0.95 });
  seats.set('seat-armchair-north', {
    id: 'seat-armchair-north',
    label: 'Fireside Velvet Armchair',
    sitPos: new THREE.Vector3(-2.15, 1.15, -1.45),
    lookAt: new THREE.Vector3(-6.4, 0.72, 0),
    returnPos: new THREE.Vector3(-1.3, 1.65, -1.45),
  });
  tagInteractive(
    chair1,
    {
      id: 'seat-armchair-north',
      label: 'Fireside Velvet Armchair',
      actionHint: 'Sit by the fire',
      category: 'seat',
      onInteract: () => callbacks.onSitRequest('seat-armchair-north'),
    },
    interactables,
    pickMeshes,
  );

  const chair2 = createArmchairGroup(textures.radialShadow);
  chair2.position.set(-2.25, 0, 1.75);
  chair2.rotation.y = -Math.PI * 0.68;
  root.add(chair2);
  colliders.push({ minX: -2.75, maxX: -1.75, minZ: 1.25, maxZ: 2.25 });
  seats.set('seat-armchair-south', {
    id: 'seat-armchair-south',
    label: 'Hearthside Armchair',
    sitPos: new THREE.Vector3(-2.25, 1.15, 1.75),
    lookAt: new THREE.Vector3(-6.4, 0.72, 0),
    returnPos: new THREE.Vector3(-1.35, 1.65, 1.75),
  });
  tagInteractive(
    chair2,
    {
      id: 'seat-armchair-south',
      label: 'Hearthside Armchair',
      actionHint: 'Sit by the fire',
      category: 'seat',
      onInteract: () => callbacks.onSitRequest('seat-armchair-south'),
    },
    interactables,
    pickMeshes,
  );

  // Oak Coffee Table with Steaming Tea Set & Book
  const coffee = createCoffeeTableWithTea(textures);
  coffee.group.position.set(-3.7, 0, 0.15);
  coffee.group.rotation.y = Math.PI / 2;
  root.add(coffee.group);
  colliders.push({ minX: -4.15, maxX: -3.25, minZ: -0.55, maxZ: 0.85 });

  tagInteractive(
    coffee.teaTarget,
    {
      id: 'tea-set',
      label: 'Steaming Oolong Tea',
      actionHint: 'Take a warm sip',
      category: 'furniture',
      onInteract: () => {
        audio.playTeacupClink();
        callbacks.onToast('Warm roasted oolong—calm and comforting.');
      },
    },
    interactables,
    pickMeshes,
  );

  // Book on Coffee Table: An Atlas of Imagined Hearths
  const hearthBookData = BOOKS_BY_ID['atlas-of-imagined-hearths'];
  const hearthBookMesh = createReadableBookMesh(hearthBookData);
  hearthBookMesh.position.set(-3.68, 0.47, 0.45);
  hearthBookMesh.rotation.y = 0.35;
  root.add(hearthBookMesh);
  tagInteractive(
    hearthBookMesh,
    {
      id: `book-${hearthBookData.id}`,
      label: hearthBookData.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: hearthBookData.id,
      onInteract: () => callbacks.onOpenBook(hearthBookData.id),
    },
    interactables,
    pickMeshes,
  );

  // Vintage Gramophone in Hearth Room NW corner
  const gramophone = createGramophone(textures);
  gramophone.group.position.set(-5.7, 0, -4.15);
  gramophone.group.rotation.y = 0.65;
  root.add(gramophone.group);
  colliders.push({ minX: -6.15, maxX: -5.25, minZ: -4.6, maxZ: -3.7 });
  tagInteractive(
    gramophone.group,
    {
      id: 'gramophone-music',
      label: 'Brass-Horn Gramophone',
      actionHint: 'Cycle gentle ambient music',
      category: 'music',
      onInteract: () => {
        const cur = audio.getSettings();
        const idx = MUSIC_TRACK_LIST.findIndex((t) => t.id === cur.trackId);
        if (!cur.musicEnabled) {
          audio.updateSettings({ musicEnabled: true });
          callbacks.onToast(`Playing "${MUSIC_TRACK_LIST[idx].label}"`);
        } else if (idx === MUSIC_TRACK_LIST.length - 1) {
          audio.updateSettings({ musicEnabled: false });
          callbacks.onToast('Gramophone needle lifted — quiet hearth & rain only.');
        } else {
          const next = MUSIC_TRACK_LIST[(idx + 1) % MUSIC_TRACK_LIST.length];
          audio.updateSettings({ trackId: next.id, musicEnabled: true });
          callbacks.onToast(`Now playing "${next.label}"`);
        }
        callbacks.onSyncAudioState();
      },
    },
    interactables,
    pickMeshes,
  );

  // Grandfather Clock on North Hearth Wall
  const clockObj = createGrandfatherClock(textures);
  clockObj.group.position.set(-2.6, 0, -5.22);
  root.add(clockObj.group);
  colliders.push({ minX: -2.95, maxX: -2.25, minZ: -5.48, maxZ: -4.96 });
  tagInteractive(
    clockObj.group,
    {
      id: 'grandfather-clock',
      label: 'Mahogany Grandfather Clock',
      actionHint: 'Ring Westminster chime',
      category: 'furniture',
      onInteract: () => {
        audio.playClockChime();
        callbacks.onToast('The tall mahogany clock tolls a gentle evening chime.');
      },
    },
    interactables,
    pickMeshes,
  );

  // Hearth Floor Lamp (SW Corner)
  const floorLamp1 = createFloorLamp('lamp-hearth', lampLights);
  floorLamp1.position.set(-5.85, 0, 4.3);
  root.add(floorLamp1);
  colliders.push({ minX: -6.1, maxX: -5.6, minZ: 4.05, maxZ: 4.55 });
  tagInteractive(
    floorLamp1,
    {
      id: 'lamp-hearth',
      label: 'Warm Brass Floor Lamp',
      actionHint: 'Toggle lamp light',
      category: 'lamp',
      onInteract: () => {
        const entry = lampLights.get('lamp-hearth')!;
        entry.on = !entry.on;
        entry.light.intensity = entry.on ? 6.2 : 0;
        entry.shadeMat.emissiveIntensity = entry.on ? 0.85 : 0.05;
        audio.playLampSwitch();
      },
    },
    interactables,
    pickMeshes,
  );

  // Botanical Framed Painting on South Hearth Wall
  const southArtFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.06, 0.05), woodTrimMat);
  southArtFrame.position.set(-3.2, 1.85, 6.17);
  root.add(southArtFrame);
  const southArtCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.9),
    new THREE.MeshStandardMaterial({ map: textures.paintingBotanical, roughness: 0.65 }),
  );
  southArtCanvas.rotation.y = Math.PI;
  southArtCanvas.position.set(-3.2, 1.85, 6.14);
  root.add(southArtCanvas);

  // 3. The Grand Library (North-East Wing)
  // North Floor-to-Ceiling Bookcase
  const northShelf = createMahoganyBookcase(5.8, 3.3, 0.48, 6, textures);
  northShelf.position.set(4.8, 0, -5.24);
  root.add(northShelf);
  colliders.push({ minX: 1.9, maxX: 7.7, minZ: -5.5, maxZ: -4.92 });

  // East Floor-to-Ceiling Bookcase + Brass Rail + Rolling Ladder
  const eastShelf = createMahoganyBookcase(5.8, 3.3, 0.48, 6, textures);
  eastShelf.position.set(7.92, 0, -1.75);
  eastShelf.rotation.y = -Math.PI / 2;
  root.add(eastShelf);
  colliders.push({ minX: 7.62, maxX: 8.2, minZ: -4.65, maxZ: 1.15 });

  // Brass ladder rail along East Bookcase
  const railRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 5.7, 10),
    new THREE.MeshStandardMaterial({ color: 0xd4a857, roughness: 0.25, metalness: 0.9 }),
  );
  railRod.rotation.x = Math.PI / 2;
  railRod.position.set(7.62, 2.66, -1.75);
  root.add(railRod);

  const rollingLadder = createRollingLadder(textures);
  rollingLadder.position.set(7.52, 0, -2.9);
  root.add(rollingLadder);
  const ladderTargetZ = { value: -2.9 };
  const ladderStops = [-3.6, -2.0, -0.35];
  let ladderStopIdx = 1;
  tagInteractive(
    rollingLadder,
    {
      id: 'library-ladder',
      label: 'Rolling Mahogany Ladder',
      actionHint: 'Slide ladder along shelves',
      category: 'furniture',
      onInteract: () => {
        ladderStopIdx = (ladderStopIdx + 1) % ladderStops.length;
        ladderTargetZ.value = ladderStops[ladderStopIdx];
        audio.playLadderSlide();
        callbacks.onToast('The oiled oak ladder glides smoothly along the brass rail.');
      },
    },
    interactables,
    pickMeshes,
  );

  // Partition-side Bookcase (facing East into Library)
  const westLibShelf = createMahoganyBookcase(1.75, 2.8, 0.44, 5, textures);
  westLibShelf.position.set(1.36, 0, -4.35);
  westLibShelf.rotation.y = Math.PI / 2;
  root.add(westLibShelf);
  colliders.push({ minX: 1.12, maxX: 1.62, minZ: -5.25, maxZ: -3.45 });

  // Scholar's Oak Writing Desk + Banker's Lamp + Botanical Folio Book
  const deskObj = createScholarsDesk(textures, lampLights);
  deskObj.group.position.set(4.55, 0, -1.9);
  deskObj.group.rotation.y = -Math.PI / 2;
  root.add(deskObj.group);
  colliders.push({ minX: 4.02, maxX: 5.08, minZ: -2.82, maxZ: -0.98 });

  tagInteractive(
    deskObj.lampHead,
    {
      id: 'lamp-banker',
      label: 'Emerald Banker’s Lamp',
      actionHint: 'Toggle desk lamp',
      category: 'lamp',
      onInteract: () => {
        const entry = lampLights.get('lamp-banker')!;
        entry.on = !entry.on;
        entry.light.intensity = entry.on ? 4.8 : 0;
        entry.shadeMat.emissiveIntensity = entry.on ? 0.75 : 0.05;
        audio.playLampSwitch();
      },
    },
    interactables,
    pickMeshes,
  );

  const folioBook = BOOKS_BY_ID['botanical-folio-amber-valley'];
  const folioMesh = createReadableBookMesh(folioBook);
  folioMesh.position.set(4.62, 0.805, -1.78);
  folioMesh.rotation.y = -1.3;
  root.add(folioMesh);
  tagInteractive(
    folioMesh,
    {
      id: `book-${folioBook.id}`,
      label: folioBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: folioBook.id,
      onInteract: () => callbacks.onOpenBook(folioBook.id),
    },
    interactables,
    pickMeshes,
  );

  // Brass-Meridian Celestial Globe on Stand
  const globeObj = createGlobeStand(textures);
  globeObj.group.position.set(6.45, 0, -4.05);
  root.add(globeObj.group);
  colliders.push({ minX: 6.1, maxX: 6.8, minZ: -4.4, maxZ: -3.7 });
  const globeVelocity = { value: 0.25 };
  tagInteractive(
    globeObj.group,
    {
      id: 'library-globe',
      label: 'Antique Celestial Globe',
      actionHint: 'Give the globe a spin',
      category: 'furniture',
      onInteract: () => {
        globeVelocity.value += 4.2;
        callbacks.onToast('The vintage parchment globe spins inside its brass meridian.');
      },
    },
    interactables,
    pickMeshes,
  );

  // Low Reading Stand in Library holding "The Clockmaker's Almanac"
  const standPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.44), woodTrimMat);
  standPedestal.position.set(2.85, 0.43, -4.4);
  standPedestal.castShadow = true;
  root.add(standPedestal);
  colliders.push({ minX: 2.52, maxX: 3.18, minZ: -4.68, maxZ: -4.12 });

  const clockBook = BOOKS_BY_ID['the-clockmakers-almanac'];
  const clockBookMesh = createReadableBookMesh(clockBook);
  clockBookMesh.position.set(2.85, 0.87, -4.4);
  clockBookMesh.rotation.y = 0.22;
  root.add(clockBookMesh);
  tagInteractive(
    clockBookMesh,
    {
      id: `book-${clockBook.id}`,
      label: clockBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: clockBook.id,
      onInteract: () => callbacks.onOpenBook(clockBook.id),
    },
    interactables,
    pickMeshes,
  );

  // Small Library Reading Table near East Shelf holding "Cartography of Quiet Stars" & "Steep & Stillness"
  const libSideTable = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.72, 16), woodTrimMat);
  libSideTable.position.set(6.55, 0.36, 0.25);
  libSideTable.castShadow = true;
  root.add(libSideTable);
  colliders.push({ minX: 6.12, maxX: 6.98, minZ: -0.18, maxZ: 0.68 });

  const starsBook = BOOKS_BY_ID['cartography-of-quiet-stars'];
  const starsBookMesh = createReadableBookMesh(starsBook);
  starsBookMesh.position.set(6.48, 0.725, 0.12);
  starsBookMesh.rotation.y = -0.45;
  root.add(starsBookMesh);
  tagInteractive(
    starsBookMesh,
    {
      id: `book-${starsBook.id}`,
      label: starsBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: starsBook.id,
      onInteract: () => callbacks.onOpenBook(starsBook.id),
    },
    interactables,
    pickMeshes,
  );

  const teaBook = BOOKS_BY_ID['steep-and-stillness'];
  const teaBookMesh = createReadableBookMesh(teaBook);
  teaBookMesh.position.set(6.62, 0.725, 0.42);
  teaBookMesh.rotation.y = 0.55;
  root.add(teaBookMesh);
  tagInteractive(
    teaBookMesh,
    {
      id: `book-${teaBook.id}`,
      label: teaBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: teaBook.id,
      onInteract: () => callbacks.onOpenBook(teaBook.id),
    },
    interactables,
    pickMeshes,
  );

  // Library Overhead Warm Brass Chandelier / Light
  const libOverhead = new THREE.PointLight(0xffcb80, 12, 11, 1.6);
  libOverhead.position.set(4.7, 3.15, -2.0);
  root.add(libOverhead);

  // 4. Rainy Reading Nook (South-East Bay)
  const nookBench = createReadingNookSeat(textures);
  nookBench.position.set(4.6, 0, 5.56);
  root.add(nookBench);
  colliders.push({ minX: 2.8, maxX: 6.4, minZ: 4.95, maxZ: 6.2 });

  seats.set('seat-reading-nook', {
    id: 'seat-reading-nook',
    label: 'Rainy Window Reading Nook',
    sitPos: new THREE.Vector3(4.5, 1.24, 5.42),
    lookAt: new THREE.Vector3(5.6, 1.45, 8.2),
    returnPos: new THREE.Vector3(4.5, 1.65, 4.4),
  });
  tagInteractive(
    nookBench,
    {
      id: 'seat-reading-nook',
      label: 'Rainy Window Seat',
      actionHint: 'Curl up by the rainy window',
      category: 'seat',
      onInteract: () => callbacks.onSitRequest('seat-reading-nook'),
    },
    interactables,
    pickMeshes,
  );

  // Nook Side Table with two Books ("The Quiet Geometry of Rain" & "Letters from Cedar House")
  const nookTable = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.62, 0.56), woodTrimMat);
  nookTable.position.set(2.15, 0.31, 5.2);
  nookTable.castShadow = true;
  root.add(nookTable);
  colliders.push({ minX: 1.72, maxX: 2.58, minZ: 4.86, maxZ: 5.54 });

  const rainBook = BOOKS_BY_ID['quiet-geometry-of-rain'];
  const rainBookMesh = createReadableBookMesh(rainBook);
  rainBookMesh.position.set(2.12, 0.625, 5.1);
  rainBookMesh.rotation.y = 0.28;
  root.add(rainBookMesh);
  tagInteractive(
    rainBookMesh,
    {
      id: `book-${rainBook.id}`,
      label: rainBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: rainBook.id,
      onInteract: () => callbacks.onOpenBook(rainBook.id),
    },
    interactables,
    pickMeshes,
  );

  const lettersBook = BOOKS_BY_ID['letters-from-cedar-house'];
  const lettersBookMesh = createReadableBookMesh(lettersBook);
  lettersBookMesh.position.set(2.2, 0.625, 5.34);
  lettersBookMesh.rotation.y = -0.35;
  root.add(lettersBookMesh);
  tagInteractive(
    lettersBookMesh,
    {
      id: `book-${lettersBook.id}`,
      label: lettersBook.title,
      actionHint: 'Open & read book',
      category: 'book',
      bookId: lettersBook.id,
      onInteract: () => callbacks.onOpenBook(lettersBook.id),
    },
    interactables,
    pickMeshes,
  );

  // Nook Hanging Warm Pendant Lantern (Interactive!)
  const pendantGroup = new THREE.Group();
  pendantGroup.position.set(4.6, 3.6, 4.9);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 1.05, 6),
    new THREE.MeshStandardMaterial({ color: 0x221b18 }),
  );
  cord.position.y = -0.525;
  pendantGroup.add(cord);

  const lanternShadeMat = new THREE.MeshStandardMaterial({
    color: 0xf4dfb9,
    emissive: new THREE.Color(0xffb458),
    emissiveIntensity: 0.9,
    roughness: 0.45,
  });
  const lanternBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), lanternShadeMat);
  lanternBody.position.y = -1.1;
  pendantGroup.add(lanternBody);

  const nookLight = new THREE.PointLight(0xffb868, 7.5, 8.5, 1.7);
  nookLight.position.set(0, -1.18, 0);
  pendantGroup.add(nookLight);
  lampLights.set('lamp-nook', { light: nookLight, shadeMat: lanternShadeMat, on: true });

  root.add(pendantGroup);
  tagInteractive(
    pendantGroup,
    {
      id: 'lamp-nook',
      label: 'Nook Amber Pendant',
      actionHint: 'Toggle nook lantern',
      category: 'lamp',
      onInteract: () => {
        const entry = lampLights.get('lamp-nook')!;
        entry.on = !entry.on;
        entry.light.intensity = entry.on ? 7.5 : 0;
        entry.shadeMat.emissiveIntensity = entry.on ? 0.9 : 0.05;
        audio.playLampSwitch();
      },
    },
    interactables,
    pickMeshes,
  );

  // 5. Exterior Rainy Twilight Pine Garden
  const rainSystem = createRainExteriorScene(textures);
  root.add(rainSystem.group);

  return {
    root,
    colliders,
    interactables,
    pickMeshes,
    seats,
    fireplace,
    rainSystem,
    props: {
      pendulum: clockObj.pendulum,
      gramophoneDisc: gramophone.disc,
      gramophoneArm: gramophone.arm,
      globeSphere: globeObj.sphere,
      globeVelocity,
      rollingLadder,
      ladderTargetZ,
      steamWisps: coffee.steamWisps,
      lampLights,
    },
    rugBounds,
  };
}
