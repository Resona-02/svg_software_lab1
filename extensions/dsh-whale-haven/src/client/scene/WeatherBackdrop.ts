import type * as Three from 'three';
import { SceneLifetime } from './SceneLifecycle.js';

export type WeatherScenery = 'clear' | 'cloudy' | 'rain' | 'snow' | 'thunder';
type Lighting = 'day' | 'evening';
interface WeatherColors { top: string; bottom: string; distant: string; near: string; cloud: string }
interface WindowScenery {
  group: Three.Group;
  sky: Three.BufferGeometry;
  hills: Three.MeshBasicMaterial[];
  clouds: Three.InstancedMesh;
  cloudMaterial: Three.MeshBasicMaterial;
  sunMaterial: Three.MeshBasicMaterial;
  rain: Three.LineSegments;
  rainPositions: Three.BufferAttribute;
  rainMaterial: Three.LineBasicMaterial;
  snow: Three.Points;
  snowPositions: Three.BufferAttribute;
  snowMaterial: Three.PointsMaterial;
  bolt: Three.Line;
  boltMaterial: Three.LineBasicMaterial;
  width: number;
  height: number;
  particleSeeds: readonly number[];
}

const palette: Record<WeatherScenery, WeatherColors> = {
  clear: { top: '#99c9d3', bottom: '#f4e8c6', distant: '#b3c7b9', near: '#8aa99c', cloud: '#fff8e8' },
  cloudy: { top: '#a6bbc4', bottom: '#e5e2d4', distant: '#adbfba', near: '#91aaa2', cloud: '#e9eae4' },
  rain: { top: '#8fa9b7', bottom: '#c8d5d1', distant: '#9bb1ad', near: '#7d9f97', cloud: '#bdcdd1' },
  snow: { top: '#b7ccd5', bottom: '#edf0e8', distant: '#e1e9e5', near: '#ceddd7', cloud: '#f2f4ed' },
  thunder: { top: '#7b91a6', bottom: '#b1c1c7', distant: '#93a7a9', near: '#7b9793', cloud: '#99adb9' },
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const seed = (index: number) => { const n = Math.sin(index * 127.1 + 31.7) * 43758.5453; return n - Math.floor(n); };
const addWeightedColor = (target: Three.Color, source: Three.Color, weight: number) => { target.r += source.r * weight; target.g += source.g * weight; target.b += source.b * weight; };

/**
 * Two small painted-geometry views live inside the existing window frames.
 * They deliberately do not alter room geometry, lighting truth or walkability.
 * All drops and flakes remain within the glass rectangle, even while blending.
 */
export class WeatherBackdrop {
  private readonly lifetime = new SceneLifetime();
  private readonly windows: WindowScenery[] = [];
  private readonly weights: Record<WeatherScenery, number> = { clear: 1, cloudy: 0, rain: 0, snow: 0, thunder: 0 };
  private preset: WeatherScenery = 'clear';
  private lighting: Lighting = 'day';
  private evening = 0;
  private elapsed = 0;
  private readonly count: number;
  private reducedMotion: boolean;
  private readonly top: Three.Color;
  private readonly bottom: Three.Color;
  private readonly distant: Three.Color;
  private readonly near: Three.Color;
  private readonly cloud: Three.Color;
  private readonly colors: Record<WeatherScenery, { [K in keyof WeatherColors]: Three.Color }>;
  private readonly eveningTop: Three.Color;
  private readonly eveningBottom: Three.Color;
  private readonly moonColor: Three.Color;
  private readonly sunlight: Three.Color;
  constructor(private readonly three: typeof Three, scene: Three.Scene, owner: SceneLifetime, options: { quality?: 'normal' | 'low'; reducedMotion?: boolean } = {}) {
    this.count = options.quality === 'low' ? 22 : 52;
    this.reducedMotion = options.reducedMotion ?? false;
    this.top = new three.Color(); this.bottom = new three.Color(); this.distant = new three.Color(); this.near = new three.Color(); this.cloud = new three.Color();
    this.colors = Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, Object.fromEntries(Object.entries(value).map(([name, color]) => [name, new three.Color(color)]))])) as typeof this.colors;
    this.eveningTop = new three.Color('#687e96'); this.eveningBottom = new three.Color('#b2bdc4'); this.moonColor = new three.Color('#f0e8cc'); this.sunlight = new three.Color('#ffe9ab');
    owner.add(() => this.dispose());
    try {
      this.windows.push(this.createWindow(scene, -4.2, 1.55, 3.72, 1.72, 1));
      this.windows.push(this.createWindow(scene, 5, 1.65, 2.52, 1.42, 101));
      this.frame(0, 0);
    } catch (error) { this.dispose(); throw error; }
  }
  private createWindow(scene: Three.Scene, x: number, y: number, width: number, height: number, offset: number): WindowScenery {
    const t = this.three, own = <T extends { dispose(): void }>(resource: T) => this.lifetime.own(resource);
    const group = new t.Group(); group.name = 'whale-weather-window'; group.position.set(x, y, -5.932); scene.add(group); this.lifetime.add(() => group.removeFromParent());
    const sky = own(new t.PlaneGeometry(width, height)); sky.setAttribute('color', new t.BufferAttribute(new Float32Array(12), 3));
    const skyMaterial = own(new t.MeshBasicMaterial({ vertexColors: true, side: t.DoubleSide, toneMapped: false }));
    const skyMesh = new t.Mesh(sky, skyMaterial); group.add(skyMesh);
    const hills: Three.MeshBasicMaterial[] = [];
    for (const [index, baseline] of (this.count < 30 ? [-0.21] : [-0.13, -0.27]).entries()) {
      const hill = new t.Shape(); hill.moveTo(-width / 2, -height / 2); hill.lineTo(-width / 2, height * baseline);
      hill.quadraticCurveTo(-width * 0.3, height * (baseline + 0.16), -width * 0.12, height * (baseline + 0.025));
      hill.quadraticCurveTo(width * 0.12, height * (baseline - 0.09), width * 0.25, height * (baseline + 0.07));
      hill.quadraticCurveTo(width * 0.4, height * (baseline + 0.14), width / 2, height * baseline);
      hill.lineTo(width / 2, -height / 2); hill.closePath();
      const material = own(new t.MeshBasicMaterial({ side: t.DoubleSide, toneMapped: false })); hills.push(material);
      const mesh = new t.Mesh(own(new t.ShapeGeometry(hill)), material); mesh.position.z = 0.004 + index * 0.003; group.add(mesh);
    }
    const sunMaterial = own(new t.MeshBasicMaterial({ color: '#ffe9ab', transparent: true, toneMapped: false, depthWrite: false }));
    const sun = new t.Mesh(own(new t.CircleGeometry(height * 0.105, 24)), sunMaterial); sun.position.set(-width * 0.29, height * 0.23, 0.009); group.add(sun);
    const cloudMaterial = own(new t.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    const clouds = own(new t.InstancedMesh(own(new t.CircleGeometry(1, 16)), cloudMaterial, 9)); clouds.position.z = 0.012;
    const transform = new t.Object3D();
    for (let i = 0; i < 9; i++) {
      const cluster = Math.floor(i / 3), lobe = i % 3;
      transform.position.set(width * (-0.25 + cluster * 0.25 + (lobe - 1) * 0.065), height * (0.25 - (cluster % 2) * 0.15 + (lobe % 2) * 0.035), 0);
      transform.scale.set(width * (lobe === 1 ? 0.095 : 0.08), height * (lobe === 1 ? 0.082 : 0.065), 1); transform.updateMatrix(); clouds.setMatrixAt(i, transform.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true; group.add(clouds);
    const particleSeeds = Array.from({ length: this.count }, (_, i) => seed(i + offset));
    const rainGeometry = own(new t.BufferGeometry()), rainPositions = new t.BufferAttribute(new Float32Array(this.count * 6), 3); rainGeometry.setAttribute('position', rainPositions);
    const rainMaterial = own(new t.LineBasicMaterial({ color: '#d3e8eb', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    const rain = new t.LineSegments(rainGeometry, rainMaterial); rain.position.z = 0.018; rain.frustumCulled = false; group.add(rain);
    const snowGeometry = own(new t.BufferGeometry()), snowPositions = new t.BufferAttribute(new Float32Array(this.count * 3), 3); snowGeometry.setAttribute('position', snowPositions);
    const snowMaterial = own(new t.PointsMaterial({ color: '#fffaf0', size: 3.1, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    const snow = new t.Points(snowGeometry, snowMaterial); snow.position.z = 0.022; snow.frustumCulled = false; group.add(snow);
    const boltGeometry = own(new t.BufferGeometry().setFromPoints([[0.2,0.28],[0.13,0.1],[0.23,0.1],[0.15,-0.07]].map(([bx,by]) => new t.Vector3(bx! * width, by! * height, 0))));
    const boltMaterial = own(new t.LineBasicMaterial({ color: '#f5e6b5', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    const bolt = new t.Line(boltGeometry, boltMaterial); bolt.position.z = 0.016; group.add(bolt);
    return { group, sky, hills, clouds, cloudMaterial, sunMaterial, rain, rainPositions, rainMaterial, snow, snowPositions, snowMaterial, bolt, boltMaterial, width, height, particleSeeds };
  }
  update(preset: WeatherScenery, lighting: Lighting): void {
    if (this.lifetime.disposed) return;
    this.preset = Object.prototype.hasOwnProperty.call(palette, preset) ? preset : 'clear';
    this.lighting = lighting;
    if (this.reducedMotion) { for (const key of Object.keys(this.weights) as WeatherScenery[]) this.weights[key] = key === this.preset ? 1 : 0; this.evening = lighting === 'evening' ? 1 : 0; this.paint(); }
  }
  /** System accessibility changes also apply to an already mounted room. */
  setReducedMotion(reducedMotion: boolean): void {
    if (this.lifetime.disposed || this.reducedMotion === reducedMotion) return;
    this.reducedMotion = reducedMotion;
    if (reducedMotion) this.update(this.preset, this.lighting);
  }
  frame(_now: number, delta: number): void {
    if (this.lifetime.disposed) return;
    const seconds = Number.isFinite(delta) ? clamp(delta, 0, 0.1) : 0;
    if (!this.reducedMotion) this.elapsed += seconds;
    const blend = 1 - Math.exp(-seconds * 2.2);
    for (const key of Object.keys(this.weights) as WeatherScenery[]) this.weights[key] += ((key === this.preset ? 1 : 0) - this.weights[key]) * blend;
    this.evening += ((this.lighting === 'evening' ? 1 : 0) - this.evening) * blend;
    this.paint();
  }
  private paint(): void {
    this.top.setRGB(0, 0, 0); this.bottom.setRGB(0, 0, 0); this.distant.setRGB(0, 0, 0); this.near.setRGB(0, 0, 0); this.cloud.setRGB(0, 0, 0);
    for (const key of Object.keys(this.weights) as WeatherScenery[]) {
      const colors = this.colors[key], weight = this.weights[key];
      addWeightedColor(this.top, colors.top, weight); addWeightedColor(this.bottom, colors.bottom, weight); addWeightedColor(this.distant, colors.distant, weight); addWeightedColor(this.near, colors.near, weight); addWeightedColor(this.cloud, colors.cloud, weight);
    }
    this.top.lerp(this.eveningTop, this.evening * 0.75); this.bottom.lerp(this.eveningBottom, this.evening * 0.64);
    // One broad, dim pulse every 17 seconds. No rapid flashes, audio or global room flash.
    const phase = this.elapsed % 17, pulse = this.reducedMotion ? 0 : phase > 11 && phase < 13 ? Math.sin((phase - 11) * Math.PI / 2) ** 2 : 0;
    const lightning = this.weights.thunder * pulse;
    this.top.lerp(this.bottom, lightning * 0.10);
    const rain = this.weights.rain + this.weights.thunder;
    for (const window of this.windows) {
      const colors = window.sky.getAttribute('color') as Three.BufferAttribute;
      colors.setXYZ(0, this.top.r, this.top.g, this.top.b); colors.setXYZ(1, this.top.r, this.top.g, this.top.b);
      colors.setXYZ(2, this.bottom.r, this.bottom.g, this.bottom.b); colors.setXYZ(3, this.bottom.r, this.bottom.g, this.bottom.b); colors.needsUpdate = true;
      window.hills.forEach((material, index) => material.color.copy(index === 0 && window.hills.length > 1 ? this.distant : this.near));
      window.cloudMaterial.color.copy(this.cloud); window.cloudMaterial.opacity = 0.45 + (1 - this.weights.clear) * 0.45;
      window.clouds.position.x = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.045) * window.width * 0.025;
      window.sunMaterial.color.copy(this.sunlight).lerp(this.moonColor, this.evening);
      window.sunMaterial.opacity = clamp(this.weights.clear * 0.95 + this.weights.cloudy * 0.2, 0, 1);
      window.rainMaterial.opacity = rain * 0.58; window.rain.visible = rain > 0.008;
      window.snowMaterial.opacity = this.weights.snow * 0.95; window.snow.visible = this.weights.snow > 0.008;
      window.boltMaterial.opacity = this.weights.thunder * (this.reducedMotion ? 0.35 : 0.12 + pulse * 0.42); window.bolt.visible = this.weights.thunder > 0.008;
      if (window.rain.visible || window.snow.visible) this.particles(window);
    }
  }
  private particles(window: WindowScenery): void {
    const { width, height, particleSeeds } = window;
    for (let i = 0; i < this.count; i++) {
      const n = particleSeeds[i]!, progress = (n + this.elapsed * (0.34 + seed(i + 5) * 0.2)) % 1;
      const x = (seed(i + 31) - 0.5) * width * 0.94, y = height * (0.47 - progress * 0.94);
      // Clamp both vertices, not just the head: no line segment exits its window.
      const rainX = clamp(x + progress * width * 0.045, -width * 0.48, width * 0.48);
      window.rainPositions.setXYZ(i * 2, rainX, y, 0);
      window.rainPositions.setXYZ(i * 2 + 1, clamp(rainX - 0.025, -width * 0.48, width * 0.48), clamp(y + height * 0.07, -height * 0.48, height * 0.48), 0);
      const snowProgress = (n + this.elapsed * (0.055 + seed(i + 9) * 0.045)) % 1;
      const drift = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.65 + i) * width * 0.035;
      window.snowPositions.setXYZ(i, clamp(x + drift, -width * 0.47, width * 0.47), height * (0.47 - snowProgress * 0.94), 0);
    }
    window.rainPositions.needsUpdate = true; window.snowPositions.needsUpdate = true;
  }
  dispose(): void { this.lifetime.dispose(); this.windows.length = 0; }
}
