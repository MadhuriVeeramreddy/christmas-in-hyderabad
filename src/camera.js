import * as THREE from 'three';

/** A tilted city-builder camera: WASD/arrows pan, Q/E turn, wheel zooms, right-drag pans,
 * middle-drag turns. Cinematic mode orbits slowly for recording. */
export class CityCamera {
  constructor(dom, half) {
    this.dom = dom;
    this.half = half;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 900);
    this.target = new THREE.Vector3(0, 0, 0);
    this.goal = { target: this.target.clone(), yaw: Math.PI * 0.25, pitch: 0.82, dist: 58 };
    this.yaw = this.goal.yaw; this.pitch = this.goal.pitch; this.dist = this.goal.dist;
    this.keys = new Set();
    this.cinematic = false;
    this.dragging = null;
    this.moved = 0;

    addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      const s = Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60);
      this.goal.dist = THREE.MathUtils.clamp(this.goal.dist * (1 + s * 0.12), 9, 110);
    }, { passive: false });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('pointerdown', (e) => {
      if (e.button === 2 || e.button === 1) {
        this.dragging = { button: e.button, x: e.clientX, y: e.clientY };
        this.moved = 0;
        dom.setPointerCapture(e.pointerId);
      }
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.dragging.x, dy = e.clientY - this.dragging.y;
      this.dragging.x = e.clientX; this.dragging.y = e.clientY;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.dragging.button === 2) this.pan(-dx * this.goal.dist * 0.0016, dy * this.goal.dist * 0.0022);
      else { this.goal.yaw -= dx * 0.006; this.goal.pitch = THREE.MathUtils.clamp(this.goal.pitch + dy * 0.004, 0.35, 1.35); }
    });
    dom.addEventListener('pointerup', (e) => { if (this.dragging && e.button === this.dragging.button) this.dragging = null; });
  }

  /** Was the last right button press a drag rather than a click? */
  get wasDrag() { return this.moved > 6; }

  pan(right, forward) {
    const fwd = new THREE.Vector3(-Math.sin(this.goal.yaw), 0, -Math.cos(this.goal.yaw));
    const rgt = new THREE.Vector3(-fwd.z, 0, fwd.x);
    this.goal.target.addScaledVector(rgt, right).addScaledVector(fwd, forward);
    const lim = this.half + 6;
    this.goal.target.x = THREE.MathUtils.clamp(this.goal.target.x, -lim, lim);
    this.goal.target.z = THREE.MathUtils.clamp(this.goal.target.z, -lim, lim);
  }

  focus(x, z, dist) {
    this.goal.target.set(x, 0, z);
    if (dist) this.goal.dist = dist;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    const k = this.keys;
    const speed = this.goal.dist * 0.9 * dt;
    let r = 0, f = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) f += speed;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= speed;
    if (k.has('KeyA') || k.has('ArrowLeft')) r -= speed;
    if (k.has('KeyD') || k.has('ArrowRight')) r += speed;
    if (r || f) this.pan(r, f);
    if (k.has('KeyQ')) this.goal.yaw += 1.4 * dt;
    if (k.has('KeyE')) this.goal.yaw -= 1.4 * dt;
    if (this.cinematic) this.goal.yaw += 0.12 * dt;

    const s = 1 - Math.exp(-dt * 8);
    this.target.lerp(this.goal.target, s);
    this.yaw += (this.goal.yaw - this.yaw) * s;
    this.pitch += (this.goal.pitch - this.pitch) * s;
    this.dist += (this.goal.dist - this.dist) * s;

    const c = this.camera;
    c.position.set(
      this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist,
      this.target.y + Math.sin(this.pitch) * this.dist,
      this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist,
    );
    c.lookAt(this.target);
  }
}
