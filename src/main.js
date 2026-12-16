import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { CATALOG } from './catalog.js';
import { City, HALF } from './city.js';
import { Atmosphere } from './atmosphere.js';
import { CityCamera } from './camera.js';
import { Life } from './life.js';
import { Tools } from './tools.js';
import { UI } from './ui.js';
import { Sfx } from './audio.js';
import { freshCity, demoCity } from './layout.js';
import { solidMat, glowMat, glowUniforms } from './materials.js';

const SAVE_KEY = 'hyderabad-christmas-v1';
const params = new URLSearchParams(location.search);

// Renderer ----------------------------------------------------------------------------------------
const stage = document.createElement('div');
stage.id = 'stage';
document.body.appendChild(stage);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: params.has('capture') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cam = new CityCamera(renderer.domElement, HALF);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, cam.camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const sfx = new Sfx();
const city = new City(scene);
const atmo = new Atmosphere(scene, bloom);
const life = new Life(scene, city);

// Thumbnails for the toolbar cards, rendered once from the same voxel models.
function renderThumbnails() {
  const size = 148;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xeef4ff, 0x7a6a5a, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(3, 5, 4);
  s.add(sun);
  const c = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const out = {};
  const saved = glowUniforms.intensity.value;
  glowUniforms.intensity.value = 1.3;
  for (const e of CATALOG) {
    const geo = city.geometryFor(e);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo.solid, solidMat));
    if (geo.glow) g.add(new THREE.Mesh(geo.glow, glowMat));
    s.add(g);
    const box = new THREE.Box3().setFromObject(g);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const d = sphere.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 0.95;
    c.position.copy(sphere.center).add(new THREE.Vector3(0.75, 0.55, 1).normalize().multiplyScalar(d));
    c.lookAt(sphere.center);
    r.render(s, c);
    out[e.id] = r.domElement.toDataURL();
    s.remove(g);
  }
  glowUniforms.intensity.value = saved;
  r.dispose();
  return out;
}

// Wiring -------------------------------------------------------------------------------------------
let ui;
const tools = new Tools({
  city, cam, dom: renderer.domElement, audio: sfx,
  onStatus: (t, bad) => ui?.status(t, bad),
});

let reel = params.has('reel');
function resize() {
  let w = innerWidth, h = innerHeight;
  if (reel) { w = Math.min(w, Math.round(h * 9 / 16)); h = Math.round(w * 16 / 9); }
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
  cam.resize(w, h);
  document.body.classList.toggle('reel', reel);
  if (ui) {
    const rc = renderer.domElement.getBoundingClientRect();
    Object.assign(ui.root.style, { left: `${rc.left}px`, top: `${rc.top}px`, width: `${rc.width}px`, height: `${rc.height}px`, right: 'auto', bottom: 'auto' });
  }
}
addEventListener('resize', resize);

let uiHidden = false;
const actions = {
  click: () => sfx.click(),
  toggleSnow() {
    const on = !city.snow;
    city.setSnow(on);
    atmo.setSnowing(on);
    if (tools.mode === 'place') tools.setMode('place', tools.entry);
    ui.toast(on ? '❄ It\'s snowing in Hyderabad!' : 'Back to a sunny Deccan winter');
    if (on) sfx.chime();
    ui.refresh();
    save();
  },
  toggleCinematic() { cam.cinematic = !cam.cinematic; ui.refresh(); },
  toggleUI() { uiHidden = !uiHidden; ui.setHidden(uiHidden); tools.marker.visible = false; tools.ghost.visible = false; },
  toggleReelFrame() { reel = !reel; resize(); },
  toggleSound() { sfx.muted = !sfx.muted; ui.toast(sfx.muted ? 'Sound off' : 'Sound on'); },
  demo() { demoCity(city); tools.undoStack.length = tools.redoStack.length = 0; cam.focus(4, 2, 70); ui.toast('Welcome to Hyderabad'); ui.refresh(); save(); },
  fresh() { freshCity(city); tools.undoStack.length = tools.redoStack.length = 0; cam.focus(0, 0, 58); ui.toast('A fresh start by Hussain Sagar'); ui.refresh(); save(); },
};

// Save --------------------------------------------------------------------------------------------
let saveTimer = 0;
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...city.toSave(), hours: atmo.hours })); } catch { /* storage full or blocked */ }
}
city.onChange(() => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 800); });
addEventListener('beforeunload', save);

let data = null;
try { data = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { data = null; }
if (params.has('demo')) demoCity(city);
else if (params.has('fresh') || !data) freshCity(city);
else city.load(data);
if (params.has('nosnow')) city.setSnow(false);
atmo.setSnowing(city.snow);
if (params.has('t')) atmo.hours = +params.get('t');
if (params.has('pause')) atmo.running = false;

ui = new UI({ tools, atmo, city, cam, thumbnails: renderThumbnails(), actions });
resize();

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyH') actions.toggleUI();
  if (e.code === 'KeyC') actions.toggleCinematic();
  if (e.code === 'KeyB') actions.toggleSnow();
  if (e.code === 'KeyT') atmo.hours = atmo.hours > 7 && atmo.hours < 17 ? 19.2 : 11;
});

// Loop --------------------------------------------------------------------------------------------
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  cam.update(dt);
  atmo.update(dt, cam.target);
  city.update();
  life.update(dt);
  tools.update(dt);
  composer.render();
  requestAnimationFrame(frame);
}
frame();

// For automated screenshots: window.__city lets a script frame a shot.
window.__game = { city, cam, atmo, tools, actions };
