import test from 'node:test';
import assert from 'node:assert/strict';
import * as Three from 'three';
import { clientModule } from './client-loader.mjs';

const { WeatherBackdrop, SceneLifetime } = await clientModule('export { WeatherBackdrop } from "./src/client/scene/WeatherBackdrop.ts"; export { SceneLifetime } from "./src/client/scene/SceneLifecycle.ts";');
function setup(options) {
  const scene = new Three.Scene(), scope = new SceneLifetime();
  return { scene, scope, view: new WeatherBackdrop(Three, scene, scope, options) };
}
function particles(scene) { return scene.children.flatMap(window => window.children.filter(item => item.isPoints || item.isLineSegments)); }

test('rain and snow remain within each glass pane through transitions and long visible sessions', () => {
  const { scene, scope, view } = setup();
  assert.equal(scene.children.length, 2);
  for (const preset of ['rain', 'snow', 'thunder', 'clear', 'snow']) {
    view.update(preset, 'day');
    for (let step = 0; step < 500; step++) view.frame(step * 100, 0.1);
    for (const window of scene.children) {
      const sky = window.children.find(item => item.geometry?.type === 'PlaneGeometry');
      const { width, height } = sky.geometry.parameters;
      for (const item of window.children.filter(child => child.isPoints || child.isLineSegments)) {
        const positions = item.geometry.getAttribute('position');
        for (let index = 0; index < positions.count; index++) {
          assert.ok(Math.abs(positions.getX(index)) < width / 2);
          assert.ok(Math.abs(positions.getY(index)) < height / 2);
          assert.equal(positions.getZ(index), 0);
        }
      }
      assert.equal(window.position.z, -5.932, 'scenery is a window insert ahead of the intact rear wall');
    }
  }
  scope.dispose();
});

test('reduced-motion scenery keeps precipitation and soft lightning fully static', () => {
  const { scene, scope, view } = setup({ reducedMotion: true });
  view.update('thunder', 'evening'); view.frame(0, 0.1);
  const before = particles(scene).map(item => Array.from(item.geometry.getAttribute('position').array));
  const opacity = scene.children.flatMap(window => window.children.filter(item => item.isLine && !item.isLineSegments).map(item => item.material.opacity));
  for (let step = 0; step < 1000; step++) view.frame(step * 100, 0.1);
  assert.deepEqual(particles(scene).map(item => Array.from(item.geometry.getAttribute('position').array)), before);
  assert.deepEqual(scene.children.flatMap(window => window.children.filter(item => item.isLine && !item.isLineSegments).map(item => item.material.opacity)), opacity);
  scope.dispose();
});

test('changing reduced motion while the room remains mounted stops and resumes existing weather particles', () => {
  const { scene, scope, view } = setup();
  const positions = () => particles(scene).map(item => Array.from(item.geometry.getAttribute('position').array));
  view.update('thunder', 'day');
  for (let step = 0; step < 40; step++) view.frame(step * 100, 0.1);
  const moving = positions(); view.frame(4100, 0.1); assert.notDeepEqual(positions(), moving);
  view.setReducedMotion(true);
  const still = positions();
  const bolts = scene.children.flatMap(window => window.children.filter(item => item.isLine && !item.isLineSegments));
  const staticOpacity = bolts.map(item => item.material.opacity);
  for (let step = 0; step < 180; step++) view.frame(4200 + step * 100, 0.1);
  assert.deepEqual(positions(), still); assert.deepEqual(bolts.map(item => item.material.opacity), staticOpacity);
  view.setReducedMotion(false); view.frame(23000, 0.1); assert.notDeepEqual(positions(), still);
  scope.dispose();
});

test('low-quality scenery uses fewer particles and draw objects; updates reuse resources and closing releases them once', () => {
  const normal = setup(), low = setup({ quality: 'low' });
  assert.ok(particles(low.scene)[0].geometry.getAttribute('position').count < particles(normal.scene)[0].geometry.getAttribute('position').count);
  assert.ok(low.scene.children[0].children.length < normal.scene.children[0].children.length);
  const resources = new Set(); let disposed = 0;
  normal.scene.traverse(item => {
    if (item.geometry) resources.add(item.geometry);
    for (const material of Array.isArray(item.material) ? item.material : item.material ? [item.material] : []) resources.add(material);
  });
  for (const resource of resources) resource.addEventListener('dispose', () => disposed++);
  const identities = [...resources];
  for (const preset of ['snow', 'clear', 'thunder', 'cloudy']) { normal.view.update(preset, 'day'); normal.view.frame(1000, 0.1); }
  const after = new Set(); normal.scene.traverse(item => { if (item.geometry) after.add(item.geometry); for (const material of Array.isArray(item.material) ? item.material : item.material ? [item.material] : []) after.add(material); });
  assert.deepEqual([...after], identities);
  normal.scope.dispose(); normal.view.dispose(); normal.scope.dispose();
  assert.equal(disposed, resources.size); assert.equal(normal.scene.children.length, 0);
  low.scope.dispose();
});
