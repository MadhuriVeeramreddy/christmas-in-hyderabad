import * as THREE from 'three';
import { glowUniforms, flood } from './materials.js';

// Lighting through the day. Hours wrap at 24.
const KEYS = [
  { t: 0, sky: 0x0b1634, top: 0x050a1c, sun: 0x9fb4ff, si: 0.45, hs: 0x2b3d70, hg: 0x15151f, hi: 0.55, glow: 1.6, bloom: 0.55 },
  { t: 5.5, sky: 0x1d2550, top: 0x0b1030, sun: 0xb0b8ff, si: 0.45, hs: 0x3a4a80, hg: 0x1d1d28, hi: 0.6, glow: 1.5, bloom: 0.5 },
  { t: 7, sky: 0xf2a77e, top: 0x6f86c4, sun: 0xffb27a, si: 1.6, hs: 0xa9b6d6, hg: 0x6a5a4a, hi: 1.2, glow: 0.9, bloom: 0.3 },
  { t: 9.5, sky: 0xb5d2ec, top: 0x6f9fd6, sun: 0xfff2dd, si: 2.6, hs: 0xd5e6ff, hg: 0x9a8a72, hi: 1.4, glow: 0.55, bloom: 0.08 },
  { t: 15.5, sky: 0xbfd6ec, top: 0x79a6d9, sun: 0xfff0d6, si: 2.4, hs: 0xd5e6ff, hg: 0x9a8a72, hi: 1.4, glow: 0.55, bloom: 0.08 },
  { t: 17.6, sky: 0xf0956b, top: 0x5f6fb8, sun: 0xff9a5c, si: 1.4, hs: 0xb4a6c8, hg: 0x5a4a44, hi: 1.0, glow: 1.1, bloom: 0.35 },
  { t: 18.8, sky: 0x4a3d7a, top: 0x1a1f52, sun: 0xa89cff, si: 0.6, hs: 0x5a5a96, hg: 0x221e2c, hi: 0.7, glow: 1.45, bloom: 0.5 },
  { t: 20, sky: 0x13214a, top: 0x070d26, sun: 0x9fb4ff, si: 0.45, hs: 0x2b3d70, hg: 0x15151f, hi: 0.55, glow: 1.6, bloom: 0.55 },
  { t: 24, sky: 0x0b1634, top: 0x050a1c, sun: 0x9fb4ff, si: 0.45, hs: 0x2b3d70, hg: 0x15151f, hi: 0.55, glow: 1.6, bloom: 0.55 },
];

const ca = new THREE.Color(), cb = new THREE.Color();
const mix = (a, b, f) => ca.setHex(a).lerp(cb.setHex(b), f).clone();

function flakeTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}

export class Atmosphere {
  constructor(scene, bloom) {
    this.scene = scene;
    this.bloom = bloom;
    this.hours = 18.4;
    this.running = true;
    this.dayLength = 300;   // seconds for a full day
    this.snowing = true;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sun.target);

    // Gradient sky dome.
    this.skyUniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float t = smoothstep(-0.05, 0.6, vP.y); gl_FragColor = vec4(mix(horizon, top, t), 1.0); }',
      }),
    );
    sky.renderOrder = -1;
    this.skyMesh = sky;
    scene.add(sky);

    // Stars, faded in at night.
    const sp = [];
    for (let k = 0; k < 900; k++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.9 + 0.08;
      const r = 380;
      sp.push(Math.cos(u) * Math.cos(Math.asin(v)) * r, v * r, Math.sin(u) * Math.cos(Math.asin(v)) * r);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    scene.add(this.stars);

    scene.fog = new THREE.Fog(0x000000, 70, 190);

    // Snowfall in a box that follows the camera target.
    this.flakeCount = 7000;
    this.box = { x: 80, y: 40, z: 80 };
    const fp = new Float32Array(this.flakeCount * 3);
    this.flakeSpeed = new Float32Array(this.flakeCount);
    for (let k = 0; k < this.flakeCount; k++) {
      fp[k * 3] = (Math.random() - 0.5) * this.box.x;
      fp[k * 3 + 1] = Math.random() * this.box.y;
      fp[k * 3 + 2] = (Math.random() - 0.5) * this.box.z;
      this.flakeSpeed[k] = 1.2 + Math.random() * 1.6;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.flakes = new THREE.Points(fg, new THREE.PointsMaterial({
      map: flakeTexture(), size: 0.22, transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff,
    }));
    this.flakes.frustumCulled = false;
    scene.add(this.flakes);
    this.time = 0;
  }

  setSnowing(on) { this.snowing = on; this.flakes.visible = on; }

  /** 0 at noon, 1 deep at night. */
  get night() { return THREE.MathUtils.clamp((KEYS_GLOW(this.hours) - 0.6) / 2.6, 0, 1); }

  update(dt, target) {
    this.time += dt;
    if (this.running) this.hours = (this.hours + (dt * 24) / this.dayLength) % 24;
    const h = this.hours;
    let a = KEYS[0], b = KEYS[1];
    for (let k = 0; k < KEYS.length - 1; k++) if (h >= KEYS[k].t && h < KEYS[k + 1].t) { a = KEYS[k]; b = KEYS[k + 1]; break; }
    const f = THREE.MathUtils.smoothstep(h, a.t, b.t);
    const lerp = (x, y) => x + (y - x) * f;

    const sky = mix(a.sky, b.sky, f), top = mix(a.top, b.top, f);
    this.skyUniforms.horizon.value.copy(sky);
    this.skyUniforms.top.value.copy(top);
    this.scene.fog.color.copy(sky);
    this.skyMesh.position.copy(target);
    this.stars.position.copy(target);

    this.sun.color.copy(mix(a.sun, b.sun, f));
    this.sun.intensity = lerp(a.si, b.si);
    this.hemi.color.copy(mix(a.hs, b.hs, f));
    this.hemi.groundColor.copy(mix(a.hg, b.hg, f));
    this.hemi.intensity = lerp(a.hi, b.hi);
    glowUniforms.intensity.value = lerp(a.glow, b.glow);
    glowUniforms.time.value = this.time;
    if (this.bloom) this.bloom.strength = lerp(a.bloom, b.bloom);
    flood.value = THREE.MathUtils.clamp((lerp(a.glow, b.glow) - 0.6) / 1.0, 0, 1) * 0.42;
    this.starMat.opacity = THREE.MathUtils.clamp((lerp(a.glow, b.glow) - 1.2) / 0.4, 0, 1) * 0.9;

    // Sun by day, moon by night, both from the south-east so shadows fall the same way.
    const day = h > 6 && h < 18.5;
    const ang = day ? ((h - 6) / 12.5) * Math.PI : 0.9;
    const elev = day ? Math.max(0.25, Math.sin(ang)) : 0.75;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.8 + 0.3, elev, 0.55).normalize();
    this.sun.position.copy(target).addScaledVector(dir, 70);
    this.sun.target.position.copy(target);

    if (this.snowing) {
      const pos = this.flakes.geometry.attributes.position;
      const arr = pos.array;
      const wind = Math.sin(this.time * 0.3) * 0.6 + 0.4;
      for (let k = 0; k < this.flakeCount; k++) {
        const i3 = k * 3;
        arr[i3 + 1] -= this.flakeSpeed[k] * dt;
        arr[i3] += (wind + Math.sin(this.time * 1.7 + k) * 0.3) * dt;
        if (arr[i3 + 1] < 0) { arr[i3 + 1] += this.box.y; arr[i3] = (Math.random() - 0.5) * this.box.x; arr[i3 + 2] = (Math.random() - 0.5) * this.box.z; }
        if (arr[i3] > this.box.x / 2) arr[i3] -= this.box.x;
      }
      pos.needsUpdate = true;
      this.flakes.position.set(target.x, 0, target.z);
    }
  }
}

function KEYS_GLOW(h) {
  for (let k = 0; k < KEYS.length - 1; k++)
    if (h >= KEYS[k].t && h < KEYS[k + 1].t) {
      const f = THREE.MathUtils.smoothstep(h, KEYS[k].t, KEYS[k + 1].t);
      return KEYS[k].glow + (KEYS[k + 1].glow - KEYS[k].glow) * f;
    }
  return KEYS[0].glow;
}
