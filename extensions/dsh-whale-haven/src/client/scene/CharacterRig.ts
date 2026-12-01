import type * as Three from 'three';
import { deformCharacterVertex, restingFeet, type CharacterPose } from './CharacterMotion.js';
import type { GroundPoint } from './SceneTypes.js';
import { SceneLifetime } from './SceneLifecycle.js';

/** Original transparent art, articulated as one continuous 2.5D surface, never a replacement character. */
export class CharacterRig {
  readonly mesh: Three.Mesh<Three.PlaneGeometry, Three.MeshBasicMaterial>;
  private readonly geometry: Three.PlaneGeometry;
  private readonly base: Float32Array;
  private readonly notes: Three.Sprite[] = [];
  private readonly sleep: Three.Sprite[] = [];
  private readonly book: Three.Group;
  private readonly page: Three.Mesh;
  private readonly lying: Three.Quaternion;
  private readonly turn: Three.Quaternion;
  private readonly tilt: Three.Quaternion;
  private readonly axisZ: Three.Vector3;
  private readonly axisX: Three.Vector3;
  private readonly axisY: Three.Vector3;
  private readonly symbolRight: Three.Vector3;
  private readonly symbolUp: Three.Vector3;
  private readonly symbolFront: Three.Vector3;
  private readonly head: Three.Vector3;
  private readonly sleepHead: Three.Vector3;
  constructor(private readonly three: typeof Three, private readonly scene: Three.Scene, scope: SceneLifetime) {
    this.geometry = scope.own(new three.PlaneGeometry(3.2, 3.2, 18, 24));
    this.geometry.translate(0, 1.248, 0);
    this.base = new Float32Array(this.geometry.attributes.position!.array);
    const material = scope.own(new three.MeshBasicMaterial({ color: '#ffffff', transparent: true, alphaTest: 0.055, depthWrite: false, side: three.DoubleSide }));
    this.mesh = new three.Mesh(this.geometry, material); this.mesh.visible = false; this.mesh.userData.pick = { kind: 'character' }; scene.add(this.mesh);
    this.book = new three.Group(); this.book.name = 'life-reading-book'; this.book.position.set(0.25, 0.60, 0.06); this.mesh.add(this.book);
    const cover = scope.own(new three.MeshBasicMaterial({ color: '#668e99', side: three.DoubleSide }));
    const paper = scope.own(new three.MeshBasicMaterial({ color: '#fff6df', side: three.DoubleSide }));
    const coverMesh = new three.Mesh(scope.own(new three.PlaneGeometry(0.73, 0.46)), cover); this.book.add(coverMesh);
    const left = new three.Mesh(scope.own(new three.PlaneGeometry(0.32, 0.38)), paper); left.position.set(-0.17, 0, 0.01); left.rotation.y = -0.1; this.book.add(left);
    const right = new three.Mesh(scope.own(new three.PlaneGeometry(0.32, 0.38)), paper); right.position.set(0.17, 0, 0.01); right.rotation.y = 0.1; this.book.add(right);
    const pageGeometry = scope.own(new three.PlaneGeometry(0.3, 0.36)); pageGeometry.translate(0.15, 0, 0);
    this.page = new three.Mesh(pageGeometry, paper); this.page.position.z = 0.025; this.book.add(this.page); this.book.visible = false;
    this.lying = new three.Quaternion(); this.turn = new three.Quaternion(); this.tilt = new three.Quaternion(); this.axisZ = new three.Vector3(0, 0, 1); this.axisX = new three.Vector3(1, 0, 0); this.axisY = new three.Vector3(0, 1, 0);
    this.symbolRight = new three.Vector3(); this.symbolUp = new three.Vector3(); this.symbolFront = new three.Vector3(); this.head = new three.Vector3(); this.sleepHead = new three.Vector3();
    this.makeSymbols('♪', '#6495a9', this.notes, scope);
    this.makeSymbols('z', '#90a5b6', this.sleep, scope);
    scope.add(() => { scene.remove(this.mesh); for (const sprite of [...this.notes, ...this.sleep]) scene.remove(sprite); });
  }
  private makeSymbols(glyph: string, color: string, output: Three.Sprite[], scope: SceneLifetime) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 96;
    const context = canvas.getContext('2d'); if (!context) return;
    context.font = glyph === 'z' ? 'italic 64px Georgia, serif' : '70px Georgia, serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = color;
    context.lineWidth = 6; context.strokeStyle = '#fff9ee'; context.strokeText?.(glyph, 48, 48); context.fillText(glyph, 48, 48);
    const texture = scope.own(new this.three.CanvasTexture(canvas)); texture.colorSpace = this.three.SRGBColorSpace;
    // These are active-action indicators, like a small speech bubble. Only they
    // bypass depth testing; the character and physical room retain normal depth.
    for (let i = 0; i < 3; i++) { const material = scope.own(new this.three.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0 })); const sprite = new this.three.Sprite(material); sprite.scale.setScalar(0.42); sprite.renderOrder = 20; sprite.visible = false; output.push(sprite); this.scene.add(sprite); }
    scope.add(() => { canvas.width = canvas.height = 1; });
  }
  setTexture(texture?: Three.Texture) {
    if (this.mesh.material.map !== (texture ?? null)) { this.mesh.material.map = texture ?? null; this.mesh.material.needsUpdate = true; }
    this.mesh.visible = !!texture;
  }
  update(pose: CharacterPose, point: GroundPoint, camera: Three.Camera, facing: number, now: number) {
    this.book.visible = pose.mode === 'read'; this.page.rotation.y = pose.reducedMotion ? 0.1 : (Math.sin(now / 1800) + 1) * 1.3;
    const feet = pose.bed ? restingFeet(pose.bed) : undefined;
    const rest = feet ? pose.rest : 0;
    this.mesh.position.set(point.x + ((feet?.x ?? point.x) - point.x) * rest, 0.09 + pose.lift + ((feet?.y ?? 0.09) - 0.09) * rest, point.z + ((feet?.z ?? point.z) - point.z) * rest);
    this.mesh.quaternion.copy(camera.quaternion);
    if (feet && rest > 0) { this.lying.setFromAxisAngle(this.axisX, -Math.PI / 2); this.turn.setFromAxisAngle(this.axisY, feet.rotation); this.lying.premultiply(this.turn); this.mesh.quaternion.slerp(this.lying, rest); }
    this.tilt.setFromAxisAngle(this.axisZ, pose.tilt); this.mesh.quaternion.multiply(this.tilt);
    const shrink = 1 - rest * 0.08; this.mesh.scale.set(facing * pose.scaleX * shrink, pose.scaleY * shrink, 1);
    const position = this.geometry.attributes.position!, uv = this.geometry.attributes.uv!;
    for (let i = 0; i < position.count; i++) { const vertex = deformCharacterVertex(this.base[i * 3]!, this.base[i * 3 + 1]!, uv.getX(i), uv.getY(i), pose); position.setXY(i, vertex.x, vertex.y); }
    position.needsUpdate = true;
    const symbolTime = pose.reducedMotion ? 1800 : now;
    this.symbolRight.set(1, 0, 0).applyQuaternion(camera.quaternion); this.symbolUp.set(0, 1, 0).applyQuaternion(camera.quaternion); this.symbolFront.set(0, 0, 1).applyQuaternion(camera.quaternion);
    // Anchor to the transformed portrait head, rather than a low world-Y point
    // that can end up within its face/foreground when the camera is tilted.
    this.head.set(0.1 * this.mesh.scale.x, 2.12 * this.mesh.scale.y, 0).applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
    this.sleepHead.copy(this.head);
    if (feet) this.sleepHead.set(feet.x - Math.sin(feet.rotation) * 1.65, feet.y + 0.16, feet.z - Math.cos(feet.rotation) * 1.65);
    this.updateSymbols(this.notes, pose.notes, this.head, symbolTime, false);
    this.updateSymbols(this.sleep, rest * 0.85, this.sleepHead, symbolTime, true);
  }
  private updateSymbols(sprites: Three.Sprite[], strength: number, anchor: Three.Vector3, now: number, sleeping: boolean) {
    sprites.forEach((sprite, index) => { const phase = ((now / (sleeping ? 2600 : 2200) + index / 3) % 1); sprite.visible = this.mesh.visible && strength > 0.01;
      sprite.position.copy(anchor).addScaledVector(this.symbolRight, (sleeping ? 0.25 : 0.42) + Math.sin(phase * 3 + index) * 0.12).addScaledVector(this.symbolUp, (sleeping ? 0.22 : 0.30) + phase * (sleeping ? 0.42 : 0.55)).addScaledVector(this.symbolFront, 0.12);
      sprite.scale.setScalar((sleeping ? 0.32 : 0.48) + phase * 0.12);
      sprite.material.opacity = strength * Math.sin(phase * Math.PI) * 0.8; sprite.material.rotation = sleeping ? 0 : Math.sin(phase * 4) * 0.18;
    });
  }
}
