import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CozyAudioEngine } from '../audio/cozyAudio';
import { EngineCallbacks, GamePhase, LookMode, RoomName } from '../types/game';
import { buildCozyHouse, BuiltHouseScene, SeatPoint } from './houseBuilder';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

const PLAYER_EYE_HEIGHT = 1.65;
const PLAYER_RADIUS = 0.36;
const WALK_SPEED = 2.85;
const SPRINT_SPEED = 4.35;

// Pre-allocated math helpers (Zero GC in render loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _centerNdc = new THREE.Vector2(0, 0);
const _pointerNdc = new THREE.Vector2(0, 0);
const _targetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _lookMat = new THREE.Matrix4();
const _lookQuat = new THREE.Quaternion();

export class HouseEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private builtHouse: BuiltHouseScene;
  private audio: CozyAudioEngine;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Player & Camera State
  private phase: GamePhase = 'title';
  private lookMode: LookMode = 'pointerLock';
  private bookModalOpen = false;
  private pointerLocked = false;

  private playerPos = new THREE.Vector3(-0.6, PLAYER_EYE_HEIGHT, 0.2);
  private yaw = Math.PI * 0.52; // Facing toward fireplace & hearth room
  private pitch = -0.05;
  private targetYaw = Math.PI * 0.52;
  private targetPitch = -0.05;

  private activeSeat: SeatPoint | null = null;
  private currentRoom: RoomName = 'Hearth Room';
  private hoveredId: string | null = null;
  private stepDistAccum = 0;
  private walkBobPhase = 0;

  // Input State
  private keys = new Set<string>();
  private isGrabDragging = false;
  private grabStartX = 0;
  private grabStartY = 0;
  private grabLastX = 0;
  private grabLastY = 0;
  private grabMovedDist = 0;
  private lastHoverRaycast = 0;

  // Bound event listeners for clean removal
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerLockChangeBound: () => void;
  private onPointerLockErrorBound: () => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onTouchStartBound: (e: TouchEvent) => void;
  private onTouchMoveBound: (e: TouchEvent) => void;
  private onTouchEndBound: () => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, audio: CozyAudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131924);
    this.scene.fog = new THREE.FogExp2(0x131924, 0.022);

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 60);
    this.camera.rotation.order = 'YXZ';

    // Mandatory studio environment reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Warm/cool contrast lighting rig
    const hemiLight = new THREE.HemisphereLight(0x7c97b8, 0x3b2618, 0.65);
    this.scene.add(hemiLight);

    const moonRim = new THREE.DirectionalLight(0x88a8d8, 0.72);
    moonRim.position.set(10, 8, 12);
    this.scene.add(moonRim);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.builtHouse = buildCozyHouse(this.textures, this.audio, {
      onOpenBook: (bookId) => {
        this.exitPointerLockIfActive();
        this.callbacks.onOpenBook(bookId);
      },
      onToast: (msg) => this.callbacks.onToast(msg),
      onSitRequest: (seatId) => this.toggleSeat(seatId),
      onSyncAudioState: () => this.callbacks.onAudioStateSync(this.audio.getSettings()),
    });
    this.scene.add(this.builtHouse.root);

    this.raycaster.far = 4.6;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = () => this.keys.clear();
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onPointerLockErrorBound = this.handlePointerLockError.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onTouchStartBound = this.handleTouchStart.bind(this);
    this.onTouchMoveBound = this.handleTouchMove.bind(this);
    this.onTouchEndBound = () => {
      this.isGrabDragging = false;
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };

    const canvas = this.renderer.domElement;
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('pointerlockerror', this.onPointerLockErrorBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    canvas.addEventListener('touchstart', this.onTouchStartBound, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMoveBound, { passive: true });
    window.addEventListener('touchend', this.onTouchEndBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);

    this.tick();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.keys.clear();
      this.isGrabDragging = false;
      this.exitPointerLockIfActive();
    }
  }

  public setBookModalOpen(open: boolean): void {
    this.bookModalOpen = open;
    if (open) {
      this.keys.clear();
      this.isGrabDragging = false;
      this.exitPointerLockIfActive();
    }
  }

  public setLookMode(mode: LookMode): void {
    this.lookMode = mode;
    if (mode === 'cursorGrab') {
      this.exitPointerLockIfActive();
    } else if (this.phase === 'playing' && !this.bookModalOpen) {
      this.requestPointerLock();
    }
  }

  public requestPointerLock(): void {
    if (this.lookMode !== 'pointerLock' || this.phase !== 'playing' || this.bookModalOpen) return;
    try {
      const req = this.renderer.domElement.requestPointerLock();
      if (req && typeof (req as Promise<void>).catch === 'function') {
        (req as Promise<void>).catch(() => {
          this.lookMode = 'cursorGrab';
          this.callbacks.onForceLookMode('cursorGrab');
          this.callbacks.onToast('Pointer Lock unavailable here — switched to Cursor Grab.');
        });
      }
    } catch {
      this.lookMode = 'cursorGrab';
      this.callbacks.onForceLookMode('cursorGrab');
    }
  }

  public exitPointerLockIfActive(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  public standUp(): void {
    if (!this.activeSeat) return;
    this.playerPos.copy(this.activeSeat.returnPos);
    this.activeSeat = null;
    this.callbacks.onSeatChange(null);
  }

  public teleportToRoom(room: RoomName): void {
    this.activeSeat = null;
    this.callbacks.onSeatChange(null);
    if (room === 'Hearth Room') {
      this.playerPos.set(-0.8, PLAYER_EYE_HEIGHT, 0.2);
      this.targetYaw = Math.PI * 0.5;
      this.targetPitch = -0.05;
    } else if (room === 'Grand Library') {
      this.playerPos.set(2.3, PLAYER_EYE_HEIGHT, -2.0);
      this.targetYaw = -Math.PI * 0.48;
      this.targetPitch = -0.04;
    } else {
      this.playerPos.set(4.5, PLAYER_EYE_HEIGHT, 3.6);
      this.targetYaw = Math.PI * 0.96;
      this.targetPitch = -0.06;
    }
    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
  }

  private toggleSeat(seatId: string): void {
    const seat = this.builtHouse.seats.get(seatId);
    if (!seat) return;
    if (this.activeSeat && this.activeSeat.id === seatId) {
      this.standUp();
      return;
    }
    this.activeSeat = seat;
    this.callbacks.onSeatChange(seat.label);
    _lookMat.lookAt(seat.sitPos, seat.lookAt, _up);
    _lookQuat.setFromRotationMatrix(_lookMat);
    _targetEuler.setFromQuaternion(_lookQuat, 'YXZ');
    this.targetYaw = _targetEuler.y;
    this.targetPitch = _targetEuler.x;
    this.callbacks.onToast(`Relaxing in ${seat.label} — press WASD or E to stand.`);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handlePointerLockChange(): void {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    this.callbacks.onPointerLockChange(locked);
  }

  private handlePointerLockError(): void {
    this.pointerLocked = false;
    this.callbacks.onPointerLockChange(false);
    if (this.lookMode === 'pointerLock') {
      this.lookMode = 'cursorGrab';
      this.callbacks.onForceLookMode('cursorGrab');
      this.callbacks.onToast('Pointer Lock unavailable — switched to Cursor Grab mode.');
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.phase !== 'playing' || this.bookModalOpen) return;

    this.keys.add(e.code);

    if (e.code === 'KeyE') {
      if (this.hoveredId) {
        this.triggerInteraction(this.hoveredId);
      } else if (this.activeSeat) {
        this.standUp();
      }
    } else if (e.code === 'KeyP' && !this.pointerLocked) {
      this.callbacks.onRequestPause();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing' || this.bookModalOpen) return;

    if (this.pointerLocked) {
      const sens = 0.0022;
      this.targetYaw -= e.movementX * sens;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - e.movementY * sens, -1.32, 1.32);
      return;
    }

    if (this.isGrabDragging) {
      const dx = e.clientX - this.grabLastX;
      const dy = e.clientY - this.grabLastY;
      this.grabLastX = e.clientX;
      this.grabLastY = e.clientY;
      this.grabMovedDist += Math.hypot(e.clientX - this.grabStartX, e.clientY - this.grabStartY);

      const sens = 0.0042;
      this.targetYaw -= dx * sens;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * sens, -1.32, 1.32);
    }

    // Update pointer NDC for cursor-hover raycast in Cursor Grab mode
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing' || this.bookModalOpen) return;
    if (e.button !== 0) return;

    this.audio.init();

    if (this.lookMode === 'pointerLock') {
      if (!this.pointerLocked) {
        this.requestPointerLock();
        // Also allow immediate click-interact if pointer lock didn't engage yet
        if (this.hoveredId) {
          this.triggerInteraction(this.hoveredId);
        }
      } else if (this.hoveredId) {
        this.triggerInteraction(this.hoveredId);
      }
      return;
    }

    // Cursor Grab mode: start drag; click-interact happens on mouseup if minimal movement
    this.isGrabDragging = true;
    this.grabStartX = e.clientX;
    this.grabStartY = e.clientY;
    this.grabLastX = e.clientX;
    this.grabLastY = e.clientY;
    this.grabMovedDist = 0;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handleMouseUp(e: MouseEvent): void {
    if (!this.isGrabDragging) return;
    this.isGrabDragging = false;
    if (this.phase !== 'playing' || this.bookModalOpen) return;

    const moved = Math.hypot(e.clientX - this.grabStartX, e.clientY - this.grabStartY);
    if (moved < 6) {
      this.performHoverRaycast(true);
      if (this.hoveredId) {
        this.triggerInteraction(this.hoveredId);
      }
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.phase !== 'playing' || this.bookModalOpen || e.touches.length !== 1) return;
    this.audio.init();
    const t = e.touches[0];
    this.isGrabDragging = true;
    this.grabStartX = t.clientX;
    this.grabStartY = t.clientY;
    this.grabLastX = t.clientX;
    this.grabLastY = t.clientY;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((t.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (!this.isGrabDragging || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - this.grabLastX;
    const dy = t.clientY - this.grabLastY;
    this.grabLastX = t.clientX;
    this.grabLastY = t.clientY;
    this.targetYaw -= dx * 0.0045;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * 0.0045, -1.32, 1.32);
  }

  private triggerInteraction(id: string): void {
    const entry = this.builtHouse.interactables.get(id);
    if (entry?.onInteract) {
      entry.onInteract();
    }
  }

  private performHoverRaycast(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    const coords = this.pointerLocked ? _centerNdc : _pointerNdc;
    this.raycaster.setFromCamera(coords, this.camera);
    const hits = this.raycaster.intersectObjects(this.builtHouse.pickMeshes, false);

    let nextId: string | null = null;
    if (hits.length > 0) {
      nextId = (hits[0].object.userData.interactiveId as string) || null;
    }

    if (nextId !== this.hoveredId) {
      this.hoveredId = nextId;
      if (nextId) {
        const entry = this.builtHouse.interactables.get(nextId);
        if (entry) {
          this.callbacks.onHoverChange({
            id: entry.id,
            label: entry.label,
            actionHint: entry.actionHint,
            category: entry.category,
          });
          this.renderer.domElement.style.cursor = this.pointerLocked ? 'none' : 'pointer';
          return;
        }
      }
      this.callbacks.onHoverChange(null);
      this.renderer.domElement.style.cursor = this.pointerLocked ? 'none' : 'grab';
    }
  }

  private resolveCollisions(pos: THREE.Vector3): void {
    // Keep inside house bounds
    pos.x = THREE.MathUtils.clamp(pos.x, -6.55, 7.85);
    pos.z = THREE.MathUtils.clamp(pos.z, -5.05, 5.85);

    for (const box of this.builtHouse.colliders) {
      const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = PLAYER_RADIUS - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Fallback push out along shallowest axis
          const penLeft = Math.abs(pos.x - box.minX);
          const penRight = Math.abs(box.maxX - pos.x);
          const penTop = Math.abs(pos.z - box.minZ);
          const penBot = Math.abs(box.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) pos.x = box.minX - PLAYER_RADIUS;
          else if (minPen === penRight) pos.x = box.maxX + PLAYER_RADIUS;
          else if (minPen === penTop) pos.z = box.minZ - PLAYER_RADIUS;
          else pos.z = box.maxZ + PLAYER_RADIUS;
        }
      }
    }
  }

  private updateRoomTracking(): void {
    let next: RoomName = 'Hearth Room';
    if (this.playerPos.x > 1.0) {
      next = this.playerPos.z > 1.75 ? 'Rainy Reading Nook' : 'Grand Library';
    }
    if (next !== this.currentRoom) {
      this.currentRoom = next;
      this.callbacks.onRoomChange(next);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    // 1. Update animated environment (fire, rain, pendulum, gramophone, globe, ladder, tea steam)
    this.builtHouse.fireplace.update(dt, elapsed);
    this.builtHouse.rainSystem.update(dt, elapsed);

    const props = this.builtHouse.props;
    props.pendulum.rotation.z = Math.sin(elapsed * 2.1) * 0.14;

    const audioState = this.audio.getSettings();
    if (audioState.musicEnabled && !audioState.muted) {
      props.gramophoneDisc.rotation.y += dt * 1.4;
      props.gramophoneArm.rotation.y = Math.sin(elapsed * 0.4) * 0.02;
    }

    if (Math.abs(props.globeVelocity.value) > 0.005) {
      props.globeSphere.rotation.y += props.globeVelocity.value * dt;
      props.globeVelocity.value = THREE.MathUtils.damp(props.globeVelocity.value, 0.08, 1.4, dt);
    } else {
      props.globeSphere.rotation.y += 0.05 * dt;
    }

    props.rollingLadder.position.z = THREE.MathUtils.damp(
      props.rollingLadder.position.z,
      props.ladderTargetZ.value,
      6.5,
      dt,
    );

    props.steamWisps.forEach((wisp) => {
      const phase = wisp.userData.phase as number;
      const t = ((elapsed * 0.45 + phase) % 1.0);
      wisp.position.y = 0.12 + t * 0.34;
      wisp.position.x = 0.09 + Math.sin(elapsed * 2.2 + phase) * 0.022;
      wisp.scale.setScalar(0.65 + t * 0.8);
      (wisp.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.24;
    });

    // 2. Camera & Movement
    if (this.phase === 'title') {
      // Gentle cinematic title-screen pan overlooking the hearth & library archway
      const orbitAngle = elapsed * 0.14;
      this.camera.position.set(
        -1.2 + Math.cos(orbitAngle) * 1.4,
        1.78 + Math.sin(elapsed * 0.4) * 0.08,
        0.5 + Math.sin(orbitAngle) * 1.1,
      );
      this.camera.lookAt(-5.4, 1.05, -0.1);
    } else {
      // Smooth exponential look damping
      this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 18, dt);
      this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 18, dt);

      if (this.phase === 'playing' && !this.bookModalOpen) {
        const fwdInput =
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
        const sideInput =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

        if ((fwdInput !== 0 || sideInput !== 0) && this.activeSeat) {
          this.standUp();
        }

        if (!this.activeSeat && (fwdInput !== 0 || sideInput !== 0)) {
          _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
          _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
          _move.set(0, 0, 0).addScaledVector(_forward, fwdInput).addScaledVector(_right, sideInput);
          if (_move.lengthSq() > 0) _move.normalize();

          const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? SPRINT_SPEED : WALK_SPEED;
          const stepVecX = _move.x * speed * dt;
          const stepVecZ = _move.z * speed * dt;

          this.playerPos.x += stepVecX;
          this.playerPos.z += stepVecZ;
          this.resolveCollisions(this.playerPos);

          const distMoved = Math.hypot(stepVecX, stepVecZ);
          this.stepDistAccum += distMoved;
          this.walkBobPhase += distMoved * 4.4;

          if (this.stepDistAccum >= 0.72) {
            this.stepDistAccum = 0;
            const onRug = this.builtHouse.rugBounds.some(
              (r) =>
                this.playerPos.x >= r.minX &&
                this.playerPos.x <= r.maxX &&
                this.playerPos.z >= r.minZ &&
                this.playerPos.z <= r.maxZ,
            );
            this.audio.playWoodFootstep(onRug);
          }
        }

        this.performHoverRaycast();
      }

      if (this.activeSeat) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.activeSeat.sitPos.x, 6.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.activeSeat.sitPos.y, 6.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.activeSeat.sitPos.z, 6.5, dt);
      } else {
        const bobOffset = Math.sin(this.walkBobPhase) * 0.022;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.playerPos.x, 12, dt);
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          PLAYER_EYE_HEIGHT + bobOffset,
          12,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.playerPos.z, 12, dt);
      }

      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      this.updateRoomTracking();
    }

    this.audio.updateSpatialProximity(this.camera.position.x, this.camera.position.z, dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('pointerlockerror', this.onPointerLockErrorBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    canvas.removeEventListener('touchstart', this.onTouchStartBound);
    canvas.removeEventListener('touchmove', this.onTouchMoveBound);
    window.removeEventListener('touchend', this.onTouchEndBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });

    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
