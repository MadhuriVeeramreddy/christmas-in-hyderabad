import * as THREE from 'three';
import { BY_ID } from './catalog.js';
import { ghostMat, GHOST_OK, GHOST_BAD } from './materials.js';
import { GRID, HALF, worldToCell, inGrid, footprint } from './city.js';

const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

/** Player tools: place things, paint roads, remove, rotate, undo. */
export class Tools {
  constructor({ city, cam, dom, audio, onStatus, onChange }) {
    this.city = city; this.cam = cam; this.dom = dom; this.audio = audio;
    this.onStatus = onStatus; this.onChange = onChange;
    this.mode = 'none';
    this.entry = null;
    this.rot = 0;
    this.undoStack = []; this.redoStack = [];
    this.stroke = null;
    this.pointer = new THREE.Vector2();
    this.ray = new THREE.Raycaster();
    this.cell = null;
    this.pops = [];

    this.ghost = new THREE.Group();
    this.ghost.visible = false;
    city.scene.add(this.ghost);
    this.ghostMat = ghostMat.clone();
    this.marker = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.ghostMat);
    this.marker.position.y = 0.06;
    this.marker.visible = false;
    city.scene.add(this.marker);

    dom.addEventListener('pointermove', (e) => this.move(e));
    dom.addEventListener('pointerdown', (e) => { if (e.button === 0) this.down(e); });
    addEventListener('pointerup', (e) => { if (e.button === 0) this.up(); });
    dom.addEventListener('pointerup', (e) => { if (e.button === 2 && !this.cam.wasDrag) this.cancel(); });
    addEventListener('keydown', (e) => this.key(e));
  }

  // --- Modes ---------------------------------------------------------------------------------

  setMode(mode, entry = null) {
    this.mode = mode;
    this.entry = entry;
    this.ghost.clear();
    this.ghost.visible = false;
    if (mode === 'place' && entry) {
      const geo = this.city.geometryFor(entry);
      this.ghost.add(new THREE.Mesh(geo.solid, this.ghostMat));
      if (geo.glow) this.ghost.add(new THREE.Mesh(geo.glow, this.ghostMat));
    }
    this.status();
    this.onChange?.();
  }

  cancel() { if (this.mode !== 'none') this.setMode('none'); }

  status(text, bad = false) {
    if (text === undefined) {
      if (this.mode === 'place') text = `Click to place ${this.entry.name} · R rotate · Esc done`;
      else if (this.mode === 'road' || this.mode === 'lane') text = 'Drag to lay the road · Esc done';
      else if (this.mode === 'bulldoze') text = 'Click or drag to remove · Esc done';
      else text = '';
    }
    this.onStatus?.(text, bad);
  }

  // --- Pointer -------------------------------------------------------------------------------

  pick(e) {
    const r = this.dom.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.cam.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(ground, hit)) return null;
    return worldToCell(hit.x, hit.z);
  }

  /** The placed thing under the pointer, by mesh first so tall buildings can be clicked on their walls. */
  pickItem() {
    const hits = this.ray.intersectObjects(this.city.root.children.filter((o) => o.userData.uid), true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.uid) o = o.parent;
      if (o) return o.userData.uid;
    }
    return this.cell ? this.city.occupant(...this.cell) : 0;
  }

  move(e) {
    this.cell = this.pick(e);
    this.refresh();
    if (this.stroke && this.cell) { this.stroke.free = this.stroke.free || e.shiftKey; this.paintTo(this.straighten(this.cell, this.stroke.free)); }
  }

  origin(cell) {
    const [W, D] = footprint(this.entry, this.rot);
    return [cell[0] - Math.floor((W - 1) / 2), cell[1] - Math.floor((D - 1) / 2)];
  }

  refresh() {
    const c = this.cell;
    this.ghost.visible = false;
    this.marker.visible = false;
    if (!c) return;
    if (this.mode === 'place') {
      const [i, j] = this.origin(c);
      const [W, D] = footprint(this.entry, this.rot);
      const problem = this.city.problem(this.entry, i, j, this.rot);
      this.ghostMat.color.copy(problem ? GHOST_BAD : GHOST_OK);
      this.ghost.position.set(i + W / 2 - HALF, this.entry.water === 'only' ? -0.15 : 0.02, j + D / 2 - HALF);
      this.ghost.rotation.y = -this.rot * Math.PI / 2;
      this.ghost.visible = true;
      this.status(problem || undefined, !!problem);
    } else if (this.mode === 'road' || this.mode === 'lane' || this.mode === 'bulldoze') {
      if (!inGrid(...c)) return;
      this.marker.position.x = c[0] - HALF + 0.5;
      this.marker.position.z = c[1] - HALF + 0.5;
      this.marker.scale.set(1, 1, 1);
      this.ghostMat.color.copy(this.mode === 'bulldoze' ? GHOST_BAD : GHOST_OK);
      if (this.mode === 'bulldoze') {
        const uid = this.pickItem();
        const it = uid && this.city.items.get(uid);
        if (it) {
          const [W, D] = footprint(BY_ID[it.id], it.rot);
          this.marker.position.x = it.i + W / 2 - HALF;
          this.marker.position.z = it.j + D / 2 - HALF;
          this.marker.scale.set(W, 1, D);
          this.status(`Remove ${BY_ID[it.id].name}`);
        } else this.status();
      }
      this.marker.visible = true;
    }
  }

  down(e) {
    this.cell = this.pick(e);
    if (!this.cell) return;
    if (this.mode === 'place') {
      const [i, j] = this.origin(this.cell);
      if (this.city.problem(this.entry, i, j, this.rot)) { this.audio?.error(); return; }
      const it = this.city.place(this.entry.id, i, j, this.rot);
      this.record([{ k: 'place', data: { uid: it.uid, id: it.id, i, j, rot: this.rot } }]);
      this.popIn(it);
      this.audio?.place();
      this.refresh();
    } else if (this.mode === 'road' || this.mode === 'lane' || this.mode === 'bulldoze') {
      this.stroke = { ops: [], last: null, start: this.cell };
      this.paintTo(this.cell);
    }
  }

  up() {
    if (!this.stroke) return;
    if (this.stroke.ops.length) this.record(this.stroke.ops);
    this.stroke = null;
  }

  /** Roads are laid in straight lines from where the drag began; Shift draws freehand. */
  straighten(cell, free) {
    if (free || this.mode === 'bulldoze' || !this.stroke.start) return cell;
    const [si, sj] = this.stroke.start;
    return Math.abs(cell[0] - si) >= Math.abs(cell[1] - sj) ? [cell[0], sj] : [si, cell[1]];
  }

  /** Paints (or erases) every cell from the last one to this one, so fast drags leave no gaps. */
  paintTo(cell) {
    const s = this.stroke;
    if (this.mode !== 'bulldoze' && !s.free) {
      // Straight road: take back the stroke so far and lay the line from the start to here.
      const before = s.ops.length;
      this.rewind(s);
      for (const [i, j] of this.line(s.start, cell)) this.layRoad(s, i, j, false);
      if (s.ops.length > before) this.audio?.road();
      s.last = cell;
      return;
    }
    const path = [];
    if (!s.last) path.push(cell);
    else {
      let [i, j] = s.last;
      while (i !== cell[0] || j !== cell[1]) {
        if (Math.abs(cell[0] - i) >= Math.abs(cell[1] - j)) i += Math.sign(cell[0] - i);
        else j += Math.sign(cell[1] - j);
        path.push([i, j]);
      }
    }
    s.last = cell;
    for (const [i, j] of path) {
      if (this.mode !== 'bulldoze') { this.layRoad(s, i, j, true); continue; }
      const uid = s.ops.length === 0 && path.length === 1 ? this.pickItem() : this.city.occupant(i, j);
      if (uid) {
        const data = this.city.remove(uid);
        if (data) { s.ops.push({ k: 'remove', data }); this.audio?.remove(); }
        continue;
      }
      const before = this.city.setRoad(i, j, 0);
      if (before) { s.ops.push({ k: 'road', i, j, before, after: 0 }); this.audio?.road(); }
    }
  }

  layRoad(s, i, j, sound) {
    const type = this.mode === 'road' ? 1 : 2;
    const before = this.city.setRoad(i, j, type);
    if (before !== null) { s.ops.push({ k: 'road', i, j, before, after: type }); if (sound) this.audio?.road(); }
  }

  line(a, b) {
    const out = [[...a]];
    let [i, j] = a;
    while (i !== b[0] || j !== b[1]) {
      if (i !== b[0]) i += Math.sign(b[0] - i); else j += Math.sign(b[1] - j);
      out.push([i, j]);
    }
    return out;
  }

  /** Takes back what the current road stroke has laid so far. */
  rewind(s) {
    for (const op of [...s.ops].reverse()) this.city.setRoad(op.i, op.j, op.before);
    s.ops.length = 0;
  }

  // --- Undo ----------------------------------------------------------------------------------

  record(ops) {
    this.undoStack.push(ops);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.redoStack.length = 0;
    this.onChange?.();
  }

  apply(ops, forward) {
    const list = forward ? ops : [...ops].reverse();
    for (const op of list) {
      if (op.k === 'road') this.city.setRoad(op.i, op.j, forward ? op.after : op.before);
      else {
        const adding = (op.k === 'place') === forward;
        if (adding) this.city.place(op.data.id, op.data.i, op.data.j, op.data.rot, op.data.uid);
        else this.city.remove(op.data.uid);
      }
    }
  }

  undo() {
    const ops = this.undoStack.pop();
    if (!ops) return;
    this.apply(ops, false);
    this.redoStack.push(ops);
    this.audio?.click();
    this.onChange?.();
  }

  redo() {
    const ops = this.redoStack.pop();
    if (!ops) return;
    this.apply(ops, true);
    this.undoStack.push(ops);
    this.audio?.click();
    this.onChange?.();
  }

  key(e) {
    if (e.target instanceof HTMLInputElement) return;
    const cmd = e.metaKey || e.ctrlKey;
    if (cmd && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
    if (cmd && e.code === 'KeyY') { e.preventDefault(); this.redo(); return; }
    if (cmd) return;
    if (e.code === 'Escape') this.cancel();
    if (e.code === 'KeyR' && this.mode === 'place') {
      this.rot = (this.rot + (e.shiftKey ? 3 : 1)) % 4;
      this.audio?.click();
      this.refresh();
    }
    if (e.code === 'KeyX') this.setMode(this.mode === 'bulldoze' ? 'none' : 'bulldoze');
  }

  // --- Placement bounce ----------------------------------------------------------------------

  popIn(it) { this.pops.push({ it, t: 0 }); it.group.scale.setScalar(0.01); }

  update(dt) {
    for (let k = this.pops.length - 1; k >= 0; k--) {
      const p = this.pops[k];
      p.t += dt;
      const t = Math.min(1, p.t / 0.45);
      const s = 1 + Math.sin(t * Math.PI) * 0.18 * (1 - t);
      p.it.group.scale.set(t < 0.4 ? t / 0.4 : s, t < 0.4 ? (t / 0.4) * 1.1 : s, t < 0.4 ? t / 0.4 : s);
      if (t >= 1) { p.it.group.scale.setScalar(1); this.pops.splice(k, 1); }
    }
  }
}
