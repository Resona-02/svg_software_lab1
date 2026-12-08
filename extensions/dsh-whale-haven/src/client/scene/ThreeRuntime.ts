import type * as Three from 'three';
import { ROOM_BOUNDS, ROOM_REGIONS, ROOM_WALLS, furniture3DCatalog, type Room3DFurnitureKind } from '../../domain/Room3D.js';
import { loadCharacterArt } from '../CharacterAssets.js';
import { CharacterPoseAtlas } from './CharacterPoseAtlas.js';
import { CharacterTexture } from './CharacterTexture.js';
import { CharacterMotion } from './CharacterMotion.js';
import { CharacterRig } from './CharacterRig.js';
import { WeatherBackdrop, weatherWindowFocus } from './WeatherBackdrop.js';
import { SceneLifetime, VisibleFrameLoop, browserFrameDriver } from './SceneLifecycle.js';
import { sampleMotion, type GroundPoint, type SceneFurniture, type SceneProps, type SceneRuntime, type SceneStatus } from './SceneTypes.js';

type ThreeModule = typeof Three;
type PickData = { kind: 'floor' | 'character' | 'furniture' | 'hotspot'; id?: string };
interface Gesture { id: number; x: number; y: number; previousX: number; previousY: number; kind: 'floor' | 'character' | 'furniture' | 'hotspot' | 'camera'; furnitureId?: string; moved: boolean; grabbed: boolean; lifted: boolean }

/** Load only when a room is mounted. The host build keeps this module in a lazy chunk. */
export async function createThreeRoom(container: HTMLElement, initial: SceneProps): Promise<SceneRuntime> {
  const three = await import('three'); return new ThreeRoom(three, container, initial);
}

class ThreeRoom implements SceneRuntime {
  private readonly life = new SceneLifetime();
  private readonly scene: Three.Scene;
  private readonly camera: Three.OrthographicCamera;
  private readonly renderer: Three.WebGLRenderer;
  private readonly staticWorld: Three.Group;
  private readonly furniture: Three.Group;
  private readonly ground: Three.Mesh;
  private windowMesh?: Three.Mesh;
  private readonly actor: CharacterRig;
  private readonly characterMotion = new CharacterMotion();
  private readonly weather: WeatherBackdrop;
  private readonly reducedMotion: MediaQueryList;
  private actorFacing = 1;
  private readonly actorHit: Three.Mesh;
  private readonly actorShadow: Three.Mesh;
  private readonly actorMarker: Three.Mesh;
  private readonly destination: Three.Mesh;
  private readonly directional: Three.DirectionalLight;
  private readonly ambient: Three.HemisphereLight;
  private readonly pointLight: Three.PointLight;
  private readonly raycaster: Three.Raycaster;
  private readonly pointer: Three.Vector2;
  private readonly cube: Three.BoxGeometry;
  private readonly cylinder: Three.CylinderGeometry;
  private readonly sphere: Three.SphereGeometry;
  private readonly palette = new Map<string, Three.MeshStandardMaterial>();
  private readonly textures = new Map<string, CharacterTexture>();
  private readonly pendingTextures = new Set<string>();
  private readonly unavailableTextures = new Set<string>();
  private assetMode = '';
  private actionTexturesState: 'idle' | 'loading' | 'ready' | 'missing' = 'idle';
  private dragRecoverUntil = 0;
  private interactionsVisible = true;
  private renderedKey = '';
  private path?: Three.Line;
  private pathKey = '';
  private gesture?: Gesture;
  private pressTimer?: ReturnType<typeof setTimeout>;
  private dragPoint?: GroundPoint;
  private furniturePreview?: { id: string; point: GroundPoint };
  private actorPoint: GroundPoint;
  private target: GroundPoint = { x: 0, z: 0 };
  private angle = Math.PI / 4;
  private elevation = 0.9;
  private zoomFactor = 1;
  private lastRender = 0;
  private pendingFrameDelta = 0;
  private targetHeight = 0;
  private windowCamera?: { target: GroundPoint; angle: number; elevation: number; zoom: number; height: number };
  private statsAt = 0;
  private statsFrames = 0;
  private arrived = '';
  private status: SceneStatus = { renderer: 'webgl', assets: 'loading', message: '正在准备大肥鱼与房间。' };
  private size = { width: 1, height: 1 };
  constructor(private readonly three: ThreeModule, private readonly container: HTMLElement, private props: SceneProps) {
    try {
    this.actorPoint = { x: props.room.character.x, z: props.room.character.z };
    this.scene = new three.Scene(); this.scene.background = new three.Color('#e9e4d8');
    this.camera = new three.OrthographicCamera(-16, 16, 10, -10, 0.1, 100);
    try { this.renderer = new three.WebGLRenderer({ antialias: props.quality !== 'low', alpha: false, powerPreference: 'low-power' }); }
    catch (error) { this.life.dispose(); throw new Error(`当前环境无法建立 WebGL 2 画布：${(error as Error).message}`); }
    this.renderer.setPixelRatio(Math.min(props.quality === 'low' ? 1 : 1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = three.SRGBColorSpace; this.renderer.toneMapping = three.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = props.quality !== 'low'; this.renderer.shadowMap.type = three.PCFSoftShadowMap;
    const canvas = this.renderer.domElement; canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none;'; canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '大肥鱼的三维生活小屋，轻点角色摸摸，点击地面走动，拖动旋转镜头，长按角色后可抓起。');
    container.appendChild(canvas); this.life.add(() => { this.renderer.dispose(); this.renderer.forceContextLoss(); canvas.remove(); });
    this.cube = this.life.own(new three.BoxGeometry(1, 1, 1)); this.cylinder = this.life.own(new three.CylinderGeometry(1, 1, 1, props.quality === 'low' ? 18 : 32)); this.sphere = this.life.own(new three.SphereGeometry(1, 16, 10));
    this.staticWorld = new three.Group(); this.furniture = new three.Group(); this.scene.add(this.staticWorld, this.furniture);
    this.ambient = new three.HemisphereLight('#fff8e8', '#928e7a', 2.3); this.scene.add(this.ambient);
    this.directional = new three.DirectionalLight('#fff2d3', 2.7); this.directional.position.set(-5, 14, -7); this.directional.castShadow = props.quality !== 'low';
    this.directional.shadow.mapSize.set(1024, 1024); this.directional.shadow.camera.left = -14; this.directional.shadow.camera.right = 14; this.directional.shadow.camera.top = 11; this.directional.shadow.camera.bottom = -11; this.directional.shadow.normalBias = 0.04; this.scene.add(this.directional);
    this.life.add(() => this.directional.shadow.dispose());
    this.pointLight = new three.PointLight('#ffce80', 0, 10, 2); this.pointLight.position.set(-2.5, 1.4, -3.2); this.scene.add(this.pointLight);
    this.ground = this.box(this.staticWorld, '#dac6a7', 18.4, 0.25, 12.4, 0, -0.17, 0); this.ground.userData.pick = { kind: 'floor' } satisfies PickData;
    this.buildStatic();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.actor = new CharacterRig(three, this.scene, this.life);
    this.weather = new WeatherBackdrop(three, this.scene, this.life, { quality: props.quality, reducedMotion: props.reducedMotion ?? this.reducedMotion.matches });
    this.actorHit = new three.Mesh(this.cube, this.life.own(new three.MeshBasicMaterial({ visible: false }))); this.actorHit.scale.set(1.2, 2.2, 0.75); this.actorHit.userData.pick = { kind: 'character' } satisfies PickData; this.scene.add(this.actorHit);
    this.actorMarker = new three.Mesh(this.cylinder, this.material('#719daa')); this.actorMarker.scale.set(0.24, 0.75, 0.24); this.actorMarker.visible = false; this.scene.add(this.actorMarker);
    this.actorShadow = new three.Mesh(this.life.own(new three.CircleGeometry(0.62, 32)), this.life.own(new three.MeshBasicMaterial({ color: '#233f46', transparent: true, opacity: 0.16, depthWrite: false })));
    this.actorShadow.rotation.x = -Math.PI / 2; this.actorShadow.scale.set(1, 0.48, 1); this.scene.add(this.actorShadow);
    this.destination = new three.Mesh(this.life.own(new three.RingGeometry(0.24, 0.28, 32)), this.life.own(new three.MeshBasicMaterial({ color: '#5e9da7', transparent: true, opacity: 0.8, side: three.DoubleSide, depthWrite: false }))); this.destination.rotation.x = -Math.PI / 2; this.destination.visible = false; this.scene.add(this.destination);
    this.raycaster = new three.Raycaster(); this.pointer = new three.Vector2();
    this.life.listen(canvas, 'pointerdown', event => this.pointerDown(event as PointerEvent));
    this.life.listen(canvas, 'pointermove', event => this.pointerMove(event as PointerEvent));
    this.life.listen(canvas, 'pointerup', event => this.pointerUp(event as PointerEvent));
    this.life.listen(canvas, 'pointercancel', event => { if (this.gesture?.id === (event as PointerEvent).pointerId) this.cancelGesture(); });
    this.life.listen(canvas, 'lostpointercapture', event => { if (this.gesture?.id === (event as PointerEvent).pointerId) this.cancelGesture(); });
    this.life.listen(canvas, 'contextmenu', event => event.preventDefault());
    this.life.listen(canvas, 'wheel', event => { event.preventDefault(); this.zoom((event as WheelEvent).deltaY > 0 ? -1 : 1); }, { passive: false });
    this.life.listen(canvas, 'webglcontextlost', event => { event.preventDefault(); this.report({ renderer: 'fallback', message: '图形上下文已丢失，切换为可操作的二维房间。' }); });
    const resize = new ResizeObserver(() => this.resize()); resize.observe(container); this.life.add(() => resize.disconnect());
    this.life.add(() => this.cancelGesture()); this.life.add(() => { this.path?.geometry.dispose(); (this.path?.material as Three.Material | undefined)?.dispose(); this.path = undefined; });
    this.update(props); this.resize();
    const driver = browserFrameDriver(container); this.interactionsVisible = driver.visible();
    this.life.own(new VisibleFrameLoop((now, delta) => this.frame(now, delta), { ...driver, onVisibility: callback => driver.onVisibility(() => {
      this.interactionsVisible = driver.visible(); if (!this.interactionsVisible) this.cancelGesture(); callback();
    }) }));
    } catch(error) { this.life.dispose(); throw error; }
  }
  private material(color: string, roughness = 0.82) { const key = `${color}:${roughness}`; let material = this.palette.get(key); if (!material) { material = this.life.own(new this.three.MeshStandardMaterial({ color, roughness, metalness: 0 })); this.palette.set(key, material); } return material; }
  private box(parent: Three.Group | Three.Scene, color: string, width: number, height: number, depth: number, x: number, y: number, z: number) {
    const object = new this.three.Mesh(this.cube, this.material(color)); object.scale.set(width, height, depth); object.position.set(x, y, z); object.castShadow = this.props.quality !== 'low'; object.receiveShadow = true; parent.add(object); return object;
  }
  private round(parent: Three.Group, color: string, width: number, height: number, depth: number, x: number, y: number, z: number) { const object = new this.three.Mesh(this.cylinder, this.material(color)); object.scale.set(width / 2, height, depth / 2); object.position.set(x, y, z); object.castShadow = this.props.quality !== 'low'; object.receiveShadow = true; parent.add(object); return object; }
  private ball(parent: Three.Group, color: string, width: number, height: number, depth: number, x: number, y: number, z: number) { const object = new this.three.Mesh(this.sphere, this.material(color)); object.scale.set(width / 2, height / 2, depth / 2); object.position.set(x, y, z); object.castShadow = this.props.quality !== 'low'; parent.add(object); return object; }
  private buildStatic() {
    for (const region of ROOM_REGIONS) { const b = region.bounds; const floor = this.box(this.staticWorld, region.floorColor, b.maxX - b.minX, 0.06, b.maxZ - b.minZ, (b.maxX + b.minX) / 2, 0, (b.maxZ + b.minZ) / 2); floor.userData.pick = { kind: 'floor' }; }
    // A cutaway exterior keeps the real floor visible, while physical internal walls
    // use exactly the same boxes as the navigation domain.
    this.box(this.staticWorld, '#f2eadd', 18.3, 2.7, 0.18, 0, 1.3, -6.1);
    this.box(this.staticWorld, '#ded4c1', 0.18, 2.7, 12.2, -9.1, 1.3, 0);
    this.box(this.staticWorld, '#a8c2be', 0.1, 0.8, 5, 9.04, 0.4, 3.5);
    this.box(this.staticWorld, '#a8c2be', 8, 0.8, 0.1, 5, 0.4, 6.03);
    for (const wall of this.props.walls ?? ROOM_WALLS) this.box(this.staticWorld, wall instanceof Object && 'color' in wall ? String(wall.color) : '#e8dfd0', wall.maxX - wall.minX, wall.height ?? 2.5, wall.maxZ - wall.minZ, (wall.minX + wall.maxX) / 2, (wall.height ?? 2.5) / 2, (wall.minZ + wall.maxZ) / 2);
    for (let x = -8.8; x < 8.9; x += 0.8) this.box(this.staticWorld, '#ba9874', 0.015, 0.008, 11.8, x, 0.036, 0);
    // Windows and a few architectural details are original primitive geometry.
    this.windowMesh = this.box(this.staticWorld, '#b4cfd0', 3.8, 1.8, 0.07, -4.2, 1.55, -5.98); this.windowMesh.userData.pick = { kind: 'hotspot', id: 'hotspot-window' } satisfies PickData;
    this.box(this.staticWorld, '#f7f1e7', 0.08, 1.9, 0.12, -4.2, 1.55, -5.92);
    this.box(this.staticWorld, '#f7f1e7', 3.9, 0.08, 0.12, -4.2, 1.55, -5.92);
    this.box(this.staticWorld, '#e6d7bd', 4.2, 0.12, 0.42, -4.2, 0.6, -5.8);
    this.box(this.staticWorld, '#b7cdd3', 2.6, 1.5, 0.07, 5, 1.65, -5.98);
    this.box(this.staticWorld, '#f7f1e7', 0.08, 1.6, 0.12, 5, 1.65, -5.92);
    this.box(this.staticWorld, '#f7f1e7', 2.7, 0.08, 0.12, 5, 1.65, -5.92);
  }
  private buildFurniture(item: SceneFurniture) {
    const group = new this.three.Group(); const spec = furniture3DCatalog[item.kind as Room3DFurnitureKind];
    const w = spec?.width ?? 1, d = spec?.depth ?? 1, h = spec?.height ?? 0.6, color = spec?.color ?? '#bb9873'; group.position.set(item.x, 0.04, item.z); group.rotation.y = -item.rotation * Math.PI / 180; group.userData.pick = { kind: 'furniture', id: item.id } satisfies PickData;
    if (item.kind === 'desk' || item.kind === 'table') {
      this.box(group, color, w, 0.12, d, 0, h - 0.06, 0); for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) this.box(group, '#98724f', 0.1, h - 0.12, 0.1, x, (h - 0.12) / 2, z);
      if (item.kind === 'desk') { this.box(group, '#eadfc9', 0.52, 0.035, 0.36, -0.3, h + 0.02, 0); this.box(group, '#537783', 0.56, 0.42, 0.035, 0.4, h + 0.23, -0.2); this.round(group, '#e6c997', 0.17, 0.2, 0.17, -0.78, h + 0.1, -0.12); }
    } else if (item.kind === 'bookshelf') {
      this.box(group, '#937051', w, h, 0.09, 0, h / 2, -d / 2 + 0.04);
      for (const x of [-w / 2 + 0.045, w / 2 - 0.045]) this.box(group, color, 0.09, h, d, x, h / 2, 0);
      for (let shelf = 0; shelf < 4; shelf++) { const y = 0.12 + shelf * 0.5; this.box(group, color, w, 0.08, d, 0, y, 0); for (let book = 0; book < 5; book++) this.box(group, ['#8ba5a2','#bd9275','#d5bf8c','#9da8b8','#d4b5a4'][book]!, 0.12, 0.24 + (book % 2) * 0.1, 0.29, -0.39 + book * 0.18, y + 0.18, 0.05); }
    } else if (item.kind === 'board') {
      this.box(group, '#947453', w, h, d, 0, h / 2, 0); this.box(group, '#d9c5a0', w + 0.015, h * 0.77, d * 0.84, 0, h * 0.58, 0); for (let i = 0; i < 3; i++) this.box(group, ['#fcf2d6','#c5d8cf','#f1d0ba'][i]!, 0.025, 0.28, 0.28, w / 2 + 0.03, 0.8 + (i % 2) * 0.42, -0.34 + i * 0.3);
    } else if (item.kind === 'bed') {
      this.box(group, '#a58263', w, 0.28, d, 0, 0.18, 0); this.box(group, '#eadfcf', w - 0.1, 0.22, d - 0.1, 0, 0.42, 0); this.box(group, '#9bb8c5', w - 0.06, 0.16, d * 0.72, 0, 0.6, 0.35); this.box(group, '#f8f1df', w * 0.7, 0.17, 0.55, 0, 0.62, -d / 2 + 0.48); this.box(group, '#ae8b6e', w, 0.9, 0.12, 0, 0.6, -d / 2 + 0.04);
    } else if (item.kind === 'lamp') {
      this.round(group, '#a17d51', w, 0.09, d, 0, 0.055, 0); this.round(group, '#ad885b', 0.07, h - 0.3, 0.07, 0, h / 2 - 0.06, 0); this.round(group, color, w, 0.28, d, 0, h - 0.14, 0);
    } else if (item.kind === 'plant') {
      this.round(group, '#c49d7c', w * 0.66, h * 0.38, d * 0.66, 0, h * 0.19, 0); this.round(group, '#6c856e', 0.05, h * 0.65, 0.05, 0, h * 0.58, 0);
      for (let i = 0; i < (this.props.quality === 'low' ? 3 : 6); i++) this.ball(group, i % 2 ? '#789583' : '#8ba48a', w * 0.58, h * 0.42, d * 0.32, Math.sin(i * 2.1) * 0.2, h * 0.63 + i * 0.045, Math.cos(i * 2.1) * 0.2);
    } else if (item.kind === 'rug') { this.round(group, color, w, h, d, 0, 0.015, 0); this.round(group, '#d9ded2', w - 0.18, 0.006, d - 0.18, 0, h / 2 + 0.006, 0); this.round(group, color, w - 0.25, 0.006, d - 0.25, 0, h / 2 + 0.01, 0); }
    else if (item.kind === 'books') { for (let i = 0; i < 3; i++) this.box(group, ['#bb8973','#a6b6a4','#d8bc8c'][i]!, w - i * 0.06, h / 3 - 0.015, d, i % 2 ? 0.03 : -0.03, h / 6 + i * h / 3, 0); }
    else if (item.kind === 'shell') { this.ball(group, color, w, h, d, 0, h / 2, 0); }
    else if (item.kind === 'sofa') { this.box(group, color, w, h * 0.65, d, 0, h * 0.4, 0); this.box(group, '#a7baa9', w, h * 0.75, 0.2, 0, h * 0.65, -d / 2 + 0.1); }
    else if (item.kind === 'tv') { this.box(group, '#344d57', w, h * 0.72, d * 0.38, 0, h * 0.64, 0); this.box(group, '#9cb2b2', w * 0.9, h * 0.6, 0.015, 0, h * 0.64, d * 0.2); this.box(group, '#8c775f', w * 0.72, 0.11, d, 0, 0.09, 0); }
    else this.box(group, color, w, h, d, 0, h / 2, 0);
    if (item.id === this.props.selectedId && this.props.editing) { const mesh = new this.three.Mesh(this.cube, this.material('#7bb1b7')); mesh.scale.set(w + 0.12, 0.018, d + 0.12); mesh.position.y = 0.04; group.add(mesh); }
    return group;
  }
  update(props: SceneProps) {
    this.props = props;
    if (props.editing && this.windowCamera) this.setWindowView(false);
    if (props.editing && this.gesture?.kind === 'character') this.cancelGesture();
    const key = JSON.stringify([props.room.furniture, props.selectedId, props.editing, props.quality]);
    if (key !== this.renderedKey) { this.renderedKey = key; this.furniture.clear(); for (const item of props.room.furniture) this.furniture.add(this.buildFurniture(item)); }
    const evening = props.room.lighting === 'evening'; this.scene.background = new this.three.Color(evening ? '#777e84' : '#e9e4d8'); this.ambient.intensity = evening ? 1.35 : 2.3; this.directional.intensity = evening ? 0.55 : 2.7; this.pointLight.intensity = evening ? 28 : 0;
    const lamp = props.room.furniture.find(item => item.kind === 'lamp'); if (lamp) this.pointLight.position.set(lamp.x, 1.3, lamp.z);
    this.renderer.shadowMap.enabled = props.quality !== 'low'; const pixelRatio = Math.min(props.quality === 'low' ? 1 : 1.5, window.devicePixelRatio || 1); if (this.renderer.getPixelRatio() !== pixelRatio) this.renderer.setPixelRatio(pixelRatio);
    this.weather.update(props.weather?.preset ?? 'clear', props.room.lighting);
    this.rebuildPath(); this.resize();
  }
  private rebuildPath() {
    const key = JSON.stringify([this.props.motion?.id, this.props.motion?.path, this.props.motion?.status, this.props.room.revision]); if (key === this.pathKey) return; this.pathKey = key;
    if (this.path) { this.scene.remove(this.path); this.path.geometry.dispose(); (this.path.material as Three.Material).dispose(); this.path = undefined; }
    const motion = this.props.motion;
    if (!motion || motion.status !== 'moving' || motion.path.length < 2 || (motion.roomRevision !== undefined && motion.roomRevision !== this.props.room.revision)) return;
    const geometry = new this.three.BufferGeometry().setFromPoints(motion.path.map(p => new this.three.Vector3(p.x, 0.085, p.z)));
    this.path = new this.three.Line(geometry, new this.three.LineBasicMaterial({ color: '#76a7af', transparent: true, opacity: 0.6 })); this.scene.add(this.path);
  }
  private async ensureTexture(mode: 'idle' | 'run' | 'still') {
    if (this.textures.has(mode) || this.pendingTextures.has(mode) || this.unavailableTextures.has(mode) || this.life.disposed) return;
    this.pendingTextures.add(mode);
    try { const source = await loadCharacterArt(mode); if (this.life.disposed) return;
      if (!source) { this.unavailableTextures.add(mode); this.report({ assets: 'missing', message: '大肥鱼素材未安装；位置标记仍可移动，聊天与存档可继续使用。' }); return; }
      const asset = new CharacterTexture(this.three, this.life); const result = await asset.load(source, mode !== 'still'); if (!this.life.disposed) { this.textures.set(mode, asset); this.report({ assets: result === 'animated' ? 'ready' : 'static', message: result === 'animated' ? '大肥鱼动作与房间已就绪。' : '房间已就绪；静帧纹理也支持本地跳跃、躺下、唱歌与尾发动作。' }); } }
    catch (error) { this.unavailableTextures.add(mode); if (!this.life.disposed) this.report({ assets: 'failed', message: `角色素材读取失败：${(error as Error).message}。可继续使用位置标记。` }); }
    finally { this.pendingTextures.delete(mode); }
  }
  private async ensureActionTextures() {
    if (this.actionTexturesState !== 'idle' || this.life.disposed) return;
    this.actionTexturesState = 'loading';
    try {
      const source = await loadCharacterArt('actions'); if (this.life.disposed) return;
      if (!source) { this.actionTexturesState = 'missing'; return; }
      const atlas = new CharacterPoseAtlas(this.three, this.life), textures = await atlas.load(source);
      if (!this.life.disposed) { this.actor.setActionTextures(textures); this.actionTexturesState = 'ready'; }
    } catch (error) { this.actionTexturesState = 'missing'; if (!this.life.disposed) this.report({ message: `房间可继续使用，新增动作暂未载入：${(error as Error).message}` }); }
  }
  private frame(now: number, delta: number) {
    if (this.life.disposed) return;
    this.pendingFrameDelta += Math.max(0, Number.isFinite(delta) ? delta : 0);
    if (this.props.quality === 'low' && now - this.lastRender < 32) return;
    delta = Math.min(.2, this.pendingFrameDelta); this.pendingFrameDelta = 0; this.lastRender = now;
    this.weather.setReducedMotion(this.props.reducedMotion ?? this.reducedMotion.matches);
    const motion = this.props.motion?.roomRevision !== undefined && this.props.motion.roomRevision !== this.props.room.revision ? undefined : this.props.motion;
    const sampled = sampleMotion(motion, { x: this.props.room.character.x, z: this.props.room.character.z }, Date.now());
    const previous = this.actorPoint;
    const mode = sampled.moving && !this.dragPoint ? 'run' : 'idle';
    if (!this.textures.has('still')) void this.ensureTexture('still'); else void this.ensureTexture(mode);
    const texture = this.textures.get(mode) ?? this.textures.get('idle') ?? this.textures.get('still');
    if (this.assetMode !== (texture?.texture.uuid ?? 'missing')) { this.actor.setTexture(texture?.texture); this.assetMode = texture?.texture.uuid ?? 'missing'; }
    texture?.update(now);
    if (this.textures.has('still')) void this.ensureActionTextures();
    const pose = this.characterMotion.step({ activity: this.props.characterActivity, now: Date.now(), delta, moving: sampled.moving, grabbed: !!this.dragPoint, editing: !!this.props.editing, furniture: this.props.room.furniture, reducedMotion: this.props.reducedMotion ?? this.reducedMotion.matches });
    if (this.dragPoint) this.dragRecoverUntil = now + 300;
    const canFollowDrag = pose.rest < .03;
    // A long press can still be uncovering the bed. Only an observed pickup
    // may follow the pointer or commit its floor position when released.
    // grab, rather than lift, also works when reduced motion keeps lift at zero.
    if (this.gesture?.grabbed && canFollowDrag && pose.grab > .01) this.gesture.lifted = true;
    const target = this.dragPoint && this.gesture?.lifted && canFollowDrag ? this.dragPoint : sampled.point;
    const ease = canFollowDrag && (this.dragPoint || (now < this.dragRecoverUntil && !sampled.moving)) ? 1 - Math.exp(-delta * 18) : 1;
    this.actorPoint = { x: previous.x + (target.x - previous.x) * ease, z: previous.z + (target.z - previous.z) * ease };
    const direction = (this.actorPoint.x - previous.x) * Math.cos(this.angle) - (this.actorPoint.z - previous.z) * Math.sin(this.angle); if (Math.abs(direction) > 0.0001) this.actorFacing = Math.sign(direction);
    this.actor.update(pose, this.actorPoint, this.camera, this.actorFacing, now);
    this.actorHit.position.set(this.actorPoint.x, 1.05 + pose.lift, this.actorPoint.z);
    this.actorHit.scale.set(1.2, 2.2, 0.75); this.actorHit.rotation.y = 0;
    if (pose.bed && pose.rest > 0.5) { this.actorHit.position.set(pose.bed.x, 1.05, pose.bed.z); this.actorHit.scale.set(2.2, 0.9, 2.9); this.actorHit.rotation.y = -pose.bed.rotation * Math.PI / 180; }
    this.actorShadow.position.set(this.actorPoint.x, 0.078, this.actorPoint.z);
    const shadow = this.dragPoint ? 0.75 : Math.max(0.6, 1 - Math.max(0, pose.lift) * 0.25); this.actorShadow.scale.set(shadow, shadow * 0.48, 1); this.actorShadow.visible = pose.rest < 0.45;
    this.actorMarker.visible = !texture; this.actorMarker.position.set(this.actorPoint.x, 0.42 + pose.lift, this.actorPoint.z);
    this.weather.frame(now, delta);
    if (this.furniturePreview) { const group = this.furniture.children.find(child => child.userData.pick?.id === this.furniturePreview!.id); group?.position.set(this.furniturePreview.point.x, 0.05, this.furniturePreview.point.z); }
    this.destination.visible = !!motion && motion.status === 'moving' && motion.path.length > 0; if (this.destination.visible) { const end = motion!.path.at(-1)!; this.destination.position.set(end.x, 0.08, end.z); }
    if (sampled.ended && motion && this.arrived !== motion.id) { this.arrived = motion.id; this.props.onMotionEnd?.(motion.id); }
    this.renderer.render(this.scene, this.camera); this.statsFrames++;
    if (now - this.statsAt > 1500) { const fps = this.statsAt ? Math.round(this.statsFrames * 1000 / (now - this.statsAt)) : undefined; this.statsAt = now; this.statsFrames = 0; this.report({ fps, geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures, drawCalls: this.renderer.info.render.calls }); }
  }
  private report(patch: Partial<SceneStatus>) { this.status = { ...this.status, ...patch }; this.props.onStatus?.(this.status); }
  private resize() { if (this.life.disposed) return; const rect = this.container.getBoundingClientRect(); if (!rect.width || !rect.height || (this.size.width === rect.width && this.size.height === rect.height)) return; this.size = { width: rect.width, height: rect.height }; this.renderer.setSize(rect.width, rect.height, false); this.updateCamera(); }
  private updateCamera() { const aspect = this.size.width / this.size.height; const halfHeight = Math.max(8.8, 11 / aspect) / this.zoomFactor; this.camera.left = -halfHeight * aspect; this.camera.right = halfHeight * aspect; this.camera.top = halfHeight; this.camera.bottom = -halfHeight; this.camera.updateProjectionMatrix(); const distance = 28; this.camera.position.set(this.target.x + Math.sin(this.angle) * distance * Math.cos(this.elevation), this.targetHeight + Math.sin(this.elevation) * distance, this.target.z + Math.cos(this.angle) * distance * Math.cos(this.elevation)); this.camera.lookAt(this.target.x, this.targetHeight, this.target.z); this.camera.updateMatrixWorld(true); }
  rotate(direction: -1 | 1) { this.angle += direction * Math.PI / 12; this.updateCamera(); }
  zoom(direction: -1 | 1) { this.zoomFactor = Math.min(this.windowCamera ? 5 : 2.7, Math.max(0.65, this.zoomFactor * (direction === 1 ? 1.15 : 1 / 1.15))); this.updateCamera(); }
  focusCharacter() { this.windowCamera = undefined; this.targetHeight = 0; this.target = { ...this.actorPoint }; this.zoomFactor = 1.55; this.updateCamera(); }
  resetCamera() { this.windowCamera = undefined; this.targetHeight = 0; this.target = { x: 0, z: 0 }; this.angle = Math.PI / 4; this.elevation = 0.9; this.zoomFactor = 1; this.updateCamera(); }
  setWindowView(enabled: boolean) {
    if (this.life.disposed || (enabled && this.props.editing)) return;
    if (enabled) {
      if (this.windowCamera) return;
      this.windowCamera = { target: { ...this.target }, angle: this.angle, elevation: this.elevation, zoom: this.zoomFactor, height: this.targetHeight };
      this.target = { x: weatherWindowFocus.x, z: weatherWindowFocus.z }; this.targetHeight = weatherWindowFocus.y; this.angle = 0; this.elevation = .26; this.zoomFactor = 4.5;
    } else if (this.windowCamera) {
      const previous = this.windowCamera; this.windowCamera = undefined;
      this.target = previous.target; this.angle = previous.angle; this.elevation = previous.elevation; this.zoomFactor = previous.zoom; this.targetHeight = previous.height;
    }
    this.updateCamera();
  }
  private setRay(event: PointerEvent) { const r = this.renderer.domElement.getBoundingClientRect(); this.pointer.set((event.clientX - r.left) / r.width * 2 - 1, -(event.clientY - r.top) / r.height * 2 + 1); this.scene.updateMatrixWorld(true); this.raycaster.setFromCamera(this.pointer, this.camera); }
  private groundPoint(event: PointerEvent): GroundPoint | undefined { this.setRay(event); const plane = new this.three.Plane(new this.three.Vector3(0, 1, 0), 0); const point = this.raycaster.ray.intersectPlane(plane, new this.three.Vector3()); return point ? { x: Math.round(point.x * 100) / 100, z: Math.round(point.z * 100) / 100 } : undefined; }
  private pick(event: PointerEvent): PickData { this.setRay(event); const targets:Three.Object3D[]=[this.actorHit,this.furniture,this.ground];if(this.windowMesh)targets.push(this.windowMesh);const hits = this.raycaster.intersectObjects(targets, true); for (const hit of hits) { let item: Three.Object3D | null = hit.object; while (item) { if (item.userData.pick) return item.userData.pick; item = item.parent; } } return { kind: 'floor' }; }
  private pointerDown(event: PointerEvent) {
    if (this.life.disposed || !this.interactionsVisible || this.gesture) return; event.preventDefault(); const hit = this.pick(event); this.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, previousX: event.clientX, previousY: event.clientY, kind: event.button === 2 ? 'camera' : hit.kind, furnitureId: hit.id, moved: false, grabbed: false, lifted: false };
    this.renderer.domElement.setPointerCapture(event.pointerId);
    if (hit.kind === 'furniture' && this.props.editing && hit.id) this.props.onFurnitureSelect(hit.id);
    if (hit.kind === 'character' && event.button !== 2 && !this.props.editing) this.pressTimer = setTimeout(() => { if (this.gesture?.id === event.pointerId && !this.gesture.moved && !this.props.editing && !this.life.disposed) { this.props.onCharacterGrab?.(); this.gesture.grabbed = true; this.dragPoint = { x: this.actorPoint.x, z: this.actorPoint.z }; this.renderer.domElement.style.cursor = 'grabbing'; } }, 450);
  }
  private pointerMove(event: PointerEvent) {
    const g = this.gesture; if (!g || event.pointerId !== g.id) return; const dx = event.clientX - g.previousX, dy = event.clientY - g.previousY; g.previousX = event.clientX; g.previousY = event.clientY;
    if (Math.hypot(event.clientX - g.x, event.clientY - g.y) > 6) { g.moved = true; if (!g.grabbed && this.pressTimer) clearTimeout(this.pressTimer); }
    if (g.grabbed) { const point = this.groundPoint(event); if (point) this.dragPoint = point; return; }
    if (g.kind === 'furniture' && this.props.editing && g.furnitureId) { const point = this.groundPoint(event); if (point) this.furniturePreview = { id: g.furnitureId, point }; return; }
    if (g.moved) { this.angle -= dx * 0.006; this.elevation = Math.min(1.35, Math.max(0.45, this.elevation + dy * 0.003)); this.updateCamera(); }
  }
  private pointerUp(event: PointerEvent) {
    const g = this.gesture; if (!g || g.id !== event.pointerId) return; const point = this.groundPoint(event); const drop = this.dragPoint; const move = this.furniturePreview; this.cancelGesture();
    try { if (this.renderer.domElement.hasPointerCapture(event.pointerId)) this.renderer.domElement.releasePointerCapture(event.pointerId); } catch { /* Browser may release capture first. */ }
    if (g.grabbed) { if (g.lifted && drop && !this.props.editing && !this.life.disposed && this.interactionsVisible) this.props.onCharacterDrop(drop); return; }
    if (g.kind === 'furniture' && this.props.editing && g.furnitureId) { if (g.moved && move) this.props.onFurnitureMove(g.furnitureId, move.point); }
    else if (!g.moved && g.kind === 'character' && !this.props.editing) this.props.onCharacter();
    else if (!g.moved && g.kind === 'hotspot' && g.furnitureId && this.props.hotspots?.some(h=>h.id===g.furnitureId)) this.props.onHotspot(g.furnitureId);
    else if (!g.moved && g.kind === 'furniture' && g.furnitureId) { const hotspot = this.props.hotspots?.find(h => h.furnitureId === g.furnitureId); if (hotspot) this.props.onHotspot(hotspot.id); }
    else if (!g.moved && g.kind === 'floor' && point && point.x >= ROOM_BOUNDS.minX && point.x <= ROOM_BOUNDS.maxX && point.z >= ROOM_BOUNDS.minZ && point.z <= ROOM_BOUNDS.maxZ) this.props.onWalk(point);
  }
  private cancelGesture() { const pointerId = this.gesture?.id; if (this.pressTimer) clearTimeout(this.pressTimer); this.pressTimer = undefined; this.gesture = undefined; this.dragPoint = undefined; if (this.furniturePreview) { this.furniturePreview = undefined; this.renderedKey = ''; if(!this.life.disposed)this.update(this.props); } this.renderer.domElement.style.cursor = ''; try { if (pointerId !== undefined && this.renderer.domElement.hasPointerCapture(pointerId)) this.renderer.domElement.releasePointerCapture(pointerId); } catch { /* Cancellation can arrive after the browser releases capture. */ } }
  dispose() { this.life.dispose(); this.scene.clear(); this.textures.clear(); this.palette.clear(); }
}
