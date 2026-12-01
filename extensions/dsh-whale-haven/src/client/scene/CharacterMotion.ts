import type { GroundPoint, SceneFurniture } from './SceneTypes.js';

export interface CharacterActivity { id: string; kind: 'jump' | 'rest' | 'sing' | 'read' | 'view'; startedAt: number; furnitureId?: string }
export interface CharacterPose {
  mode: 'idle' | 'walk' | 'grab' | 'jump' | 'rest' | 'sing' | 'read' | 'view';
  lift: number; scaleX: number; scaleY: number; tilt: number;
  rest: number; notes: number; breath: number; wave: number;
  reducedMotion: boolean;
  bed?: SceneFurniture;
}
export interface CharacterMotionInput {
  activity?: CharacterActivity;
  now: number; delta: number;
  moving: boolean; grabbed: boolean; editing: boolean;
  furniture: readonly SceneFurniture[];
  reducedMotion?: boolean;
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const smoothPose = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** A local visual state machine. It never completes a host action or changes a saved position. */
export class CharacterMotion {
  private readonly seen = new Set<string>();
  private active?: CharacterActivity;
  private bed?: SceneFurniture;
  private rest = 0;
  private tilt = 0;
  private previousAt?: number;
  private jumpDelay = 0;
  private lift = 0;
  private scaleX = 1;
  private scaleY = 1;

  step(input: CharacterMotionInput): CharacterPose {
    const elapsedFrame = this.previousAt === undefined ? 0 : Math.max(0, (input.now - this.previousAt) / 1000);
    this.previousAt = input.now;
    // A backgrounded tab resumes at the correct visual age instead of replaying the jump.
    const delta = Math.min(0.2, Math.max(input.delta, Math.min(elapsedFrame, 0.2)));
    const blocked = input.moving || input.grabbed || input.editing;
    const event = input.activity;
    if (event && !this.seen.has(event.id)) {
      this.seen.add(event.id);
      if (this.seen.size > 128) this.seen.delete(this.seen.values().next().value!);
      const age = input.now - event.startedAt;
      const bed = event.kind === 'rest' ? input.furniture.find(item => item.id === event.furnitureId && item.kind === 'bed') : undefined;
      if (!blocked && Number.isFinite(event.startedAt) && age >= -1000 && (event.kind === 'rest' ? !!bed : event.kind !== 'jump' || age < 1250)) {
        this.active = { ...event };
        this.jumpDelay = event.kind === 'jump' && this.rest > 0.04 ? 400 : 0;
        if (bed) this.bed = { ...bed };
      }
    }
    if (blocked || !event || event.id !== this.active?.id) this.active = undefined;
    if (this.active?.kind === 'rest') {
      const current = input.furniture.find(item => item.id === this.bed?.id && item.kind === 'bed');
      if (!current || !this.bed || current.x !== this.bed.x || current.z !== this.bed.z || current.rotation !== this.bed.rotation) this.active = undefined;
    }
    let age = this.active ? Math.max(0, input.now - this.active.startedAt) : 0;
    if (this.active?.kind === 'jump' && age >= 1250 + this.jumpDelay) this.active = undefined;
    const restTarget = this.active?.kind === 'rest' && !blocked ? smoothPose(age / 1300) : 0;
    const blend = 1 - Math.exp(-delta * (restTarget < this.rest ? 8 : 11));
    this.rest = mix(this.rest, restTarget, blend);
    if (this.rest < 0.0005 && !restTarget && this.active?.kind !== 'rest') { this.rest = 0; this.bed = undefined; }
    const reduced = !!input.reducedMotion;
    let mode: CharacterPose['mode'] = input.grabbed ? 'grab' : input.moving ? 'walk' : this.active?.kind ?? (this.rest > 0.01 ? 'rest' : 'idle');
    let lift = input.grabbed ? 0.8 : input.moving && !reduced ? Math.sin(input.now / 90) * 0.025 : 0;
    let scaleX = 1, scaleY = 1, tilt = 0, notes = 0;
    if (mode === 'jump' && this.active) {
      // Recover from the bed before taking off; no abrupt sideways jump out of a lying pose.
      age = Math.max(0, age - this.jumpDelay);
      if (!reduced) {
        if (age < 160) { const crouch = Math.sin(age / 160 * Math.PI / 2); scaleX += 0.08 * crouch; scaleY -= 0.11 * crouch; lift -= 0.025 * crouch; }
        else if (age < 760) { const flight = (age - 160) / 600; lift = 0.9 * Math.sin(Math.PI * flight); scaleX = 0.96; scaleY = 1.04; tilt = Math.sin(flight * Math.PI * 2) * 0.055; }
        else if (age < 1080) { const landing = Math.sin((age - 760) / 320 * Math.PI); scaleX += 0.10 * landing; scaleY -= 0.12 * landing; }
      } else { scaleX = 1 + 0.015 * Math.sin(Math.min(age / 900, 1) * Math.PI); }
    }
    if (mode === 'sing') {
      const envelope = smoothPose(age / 500);
      notes = envelope;
      if (!reduced) { tilt = Math.sin(age / 430) * 0.065 * envelope; scaleY = 1 + Math.sin(age / 210) * 0.012 * envelope; lift = (1 - Math.cos(age / 430)) * 0.018 * envelope; }
    }
    if (mode === 'read') { tilt = reduced ? -0.04 : -0.04 + Math.sin(age / 2000) * 0.018; scaleY = 1 + (reduced ? 0 : Math.sin(age / 1200) * 0.005); }
    if (mode === 'view') tilt = reduced ? 0.025 : 0.025 + Math.sin(age / 2600) * 0.015;
    if (this.rest > 0 && !reduced) scaleY += Math.sin(input.now / 1150) * 0.009 * this.rest;
    this.tilt = mix(this.tilt, tilt, 1 - Math.exp(-delta * 14));
    const breath = reduced ? 0 : Math.sin(input.now / 1400) * 0.008;
    if (mode === 'idle') { scaleY += breath; lift += breath * 0.45; }
    const settle = 1 - Math.exp(-delta * 24);
    this.lift = reduced ? 0 : mix(this.lift, lift, settle);
    this.scaleX = mix(this.scaleX, scaleX, settle); this.scaleY = mix(this.scaleY, scaleY, settle);
    return { mode, lift: this.lift, scaleX: this.scaleX, scaleY: this.scaleY, tilt: this.tilt, rest: this.rest, notes, breath, wave: reduced ? 0 : Math.sin(input.now / (mode === 'sing' ? 300 : 850)) * (mode === 'sing' ? 0.085 : 0.035), reducedMotion: reduced, bed: this.bed };
  }
}

/** Feet anchor on the mattress, with the original portrait's head toward the pillow. */
export function restingFeet(bed: SceneFurniture): GroundPoint & { y: number; rotation: number } {
  const rotation = -bed.rotation * Math.PI / 180;
  return { x: bed.x + Math.sin(rotation) * 1.03, z: bed.z + Math.cos(rotation) * 1.03, y: 0.77, rotation };
}

/** Smooth weights keep face/torso readable while tail, hair and hem have separate motion. */
export function deformCharacterVertex(x: number, y: number, u: number, v: number, pose: Pick<CharacterPose, 'wave' | 'breath' | 'rest'>): { x: number; y: number } {
  const tail = Math.exp(-((u - 0.33) ** 2 / 0.022 + (v - 0.28) ** 2 / 0.018));
  const hair = Math.exp(-((u - 0.44) ** 2 / 0.022 + (v - 0.51) ** 2 / 0.045));
  const hem = Math.exp(-((u - 0.60) ** 2 / 0.05 + (v - 0.23) ** 2 / 0.006));
  return { x: x + pose.wave * (tail * 1.6 + hair * 0.5 - hem * 0.3) * (1 - pose.rest * 0.6), y: y + pose.wave * tail * 0.5 + pose.breath * smoothPose((v - 0.2) / 0.5) * 0.25 };
}
