import * as THREE from 'three';
import { BY_ID, modelFor } from './catalog.js';
import { meshModel, hash } from './voxel.js';
import { solidMat, glowMat, litMat } from './materials.js';

const groundMat = solidMat.clone();
groundMat.side = THREE.DoubleSide;
import { buildRoadMesh } from './roads.js';

export const GRID = 56;
export const HALF = GRID / 2;
export const ROAD = 1, LANE = 2;

// The lake: everything east of the bund line inside a wobbly oval. The bund itself is straight,
// which is what makes Tank Bund a road.
export const BUND_I = 30;
const LAKE = { ci: 41, cj: 15, ri: 11.5, rj: 9.5 };

export const cellCenter = (i, j) => new THREE.Vector3(i - HALF + 0.5, 0, j - HALF + 0.5);
export const worldToCell = (x, z) => [Math.floor(x + HALF), Math.floor(z + HALF)];
export const inGrid = (i, j) => i >= 0 && j >= 0 && i < GRID && j < GRID;
export const footprint = (entry, rot) => (rot % 2 ? [entry.d, entry.w] : [entry.w, entry.d]);

/** Holds the map: water, roads, placed things, and the meshes that show them. */
export class City {
  constructor(scene) {
    this.scene = scene;
    this.water = new Uint8Array(GRID * GRID);
    this.roads = new Uint8Array(GRID * GRID);
    this.occ = new Int32Array(GRID * GRID);
    this.items = new Map();
    this.nextUid = 1;
    this.snow = true;
    this.roadsDirty = true;
    this.listeners = new Set();
    this.geoCache = new Map();

    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const di = (i + 0.5 - LAKE.ci) / LAKE.ri, dj = (j + 0.5 - LAKE.cj) / LAKE.rj;
        const wobble = 0.12 * Math.sin(i * 0.7) + 0.1 * Math.cos(j * 0.9);
        if (i >= BUND_I && di * di + dj * dj < 1 + wobble) this.water[j * GRID + i] = 1;
      }

    this.root = new THREE.Group();
    scene.add(this.root);
    this.groundMesh = null;
    this.waterMesh = null;
    this.roadMesh = null;
    this.buildGround();
  }

  entry(id) { return BY_ID[id]; }
  onChange(fn) { this.listeners.add(fn); }
  changed() { for (const fn of this.listeners) fn(); }

  isWater(i, j) { return inGrid(i, j) && this.water[j * GRID + i] === 1; }
  road(i, j) { return inGrid(i, j) ? this.roads[j * GRID + i] : 0; }
  occupant(i, j) { return inGrid(i, j) ? this.occ[j * GRID + i] : 0; }

  // --- Ground and water ---------------------------------------------------------------------

  buildGround() {
    if (this.groundMesh) { this.root.remove(this.groundMesh); this.groundMesh.geometry.dispose(); }
    const p = [], n = [], c = [];
    const col = new THREE.Color();
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const water = this.isWater(i, j);
        const y = water ? -0.6 : 0;
        const h = hash(i, 0, j, 21), patch = hash(i >> 2, 1, j >> 2, 22);
        if (water) col.setHex(0x6f6a5c);
        else if (this.snow) col.setHex(patch < 0.12 && h < 0.5 ? 0xa9b6a0 : h < 0.15 ? 0xe4ebf6 : 0xf2f6fc);
        else col.setHex(patch < 0.4 ? (h < 0.5 ? 0x9a9a52 : 0x8c8e4a) : h < 0.3 ? 0xb4734c : 0xc0805a);
        const x0 = i - HALF, z0 = j - HALF;
        const quad = [[x0, z0], [x0, z0 + 1], [x0 + 1, z0 + 1], [x0, z0], [x0 + 1, z0 + 1], [x0 + 1, z0]];
        for (const [x, z] of quad) { p.push(x, y, z); n.push(0, 1, 0); c.push(col.r, col.g, col.b); }
        if (water) {
          // Banks down to the lake bed on sides that face land.
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (this.isWater(i + di, j + dj) || !inGrid(i + di, j + dj)) continue;
            const ex = di === 1 ? x0 + 1 : di === -1 ? x0 : null;
            const ez = dj === 1 ? z0 + 1 : dj === -1 ? z0 : null;
            const a = ex !== null ? [ex, z0] : [x0, ez], b = ex !== null ? [ex, z0 + 1] : [x0 + 1, ez];
            const bank = this.snow ? 0xc9d3df : 0x8a6a4e;
            col.setHex(i === BUND_I && di === -1 ? 0x8f8a84 : bank);
            const v = [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -0.6, b[1]], [a[0], 0, a[1]], [b[0], -0.6, b[1]], [a[0], -0.6, a[1]]];
            for (const q of v) { p.push(...q); n.push(-di, 0, -dj); c.push(col.r, col.g, col.b); }
          }
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    this.groundMesh = new THREE.Mesh(g, groundMat);
    this.groundMesh.receiveShadow = true;
    this.root.add(this.groundMesh);

    if (!this.waterMesh) {
      const wp = [];
      for (let i = 0; i < GRID; i++)
        for (let j = 0; j < GRID; j++) {
          if (!this.isWater(i, j)) continue;
          const x0 = i - HALF, z0 = j - HALF;
          wp.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1, x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
        }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
      wg.computeVertexNormals();
      this.waterMat = new THREE.MeshStandardMaterial({ color: 0x3f7fa6, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.82 });
      this.waterMesh = new THREE.Mesh(wg, this.waterMat);
      this.waterMesh.position.y = -0.14;
      this.waterMesh.receiveShadow = true;
      this.root.add(this.waterMesh);
    }
  }

  // --- Snow ---------------------------------------------------------------------------------

  setSnow(on) {
    if (this.snow === on) return;
    this.snow = on;
    this.buildGround();
    for (const it of this.items.values()) this.applyGeometry(it);
    this.roadsDirty = true;
  }

  geometryFor(entry) {
    const k = entry.id + (this.snow ? ':snow' : ':plain');
    if (!this.geoCache.has(k)) this.geoCache.set(k, meshModel(modelFor(entry), entry.w, entry.d, { snow: this.snow }));
    return this.geoCache.get(k);
  }

  applyGeometry(it) {
    const geo = this.geometryFor(BY_ID[it.id]);
    it.solid.geometry = geo.solid;
    if (geo.glow) {
      if (!it.glow) { it.glow = new THREE.Mesh(geo.glow, glowMat); it.group.add(it.glow); }
      else it.glow.geometry = geo.glow;
    }
  }

  // --- Placing ------------------------------------------------------------------------------

  /** Why an entry cannot go at (i, j), or null when it can. */
  problem(entry, i, j, rot, ignoreUid = 0) {
    const [W, D] = footprint(entry, rot);
    for (let a = i; a < i + W; a++)
      for (let b = j; b < j + D; b++) {
        if (!inGrid(a, b)) return 'Outside the city';
        const water = this.isWater(a, b);
        if (entry.water === 'only' && !water) return 'This one stands in the lake';
        if (entry.water !== 'only' && water) return 'That\'s Hussain Sagar';
        if (this.roads[b * GRID + a]) return 'There\'s a road here';
        const o = this.occ[b * GRID + a];
        if (o && o !== ignoreUid) return 'Something is already here';
      }
    return null;
  }

  place(id, i, j, rot, uid = 0) {
    const entry = BY_ID[id];
    if (!entry) return null;
    const [W, D] = footprint(entry, rot);
    const it = { uid: uid || this.nextUid++, id, i, j, rot };
    this.nextUid = Math.max(this.nextUid, it.uid + 1);
    it.group = new THREE.Group();
    it.solid = new THREE.Mesh(undefined, entry.cat === 'landmarks' ? litMat : solidMat);
    it.solid.castShadow = true;
    it.solid.receiveShadow = true;
    it.group.add(it.solid);
    this.applyGeometry(it);
    it.group.position.set(i + W / 2 - HALF, entry.water === 'only' ? -0.15 : 0, j + D / 2 - HALF);
    it.group.rotation.y = -rot * Math.PI / 2;
    it.group.userData.uid = it.uid;
    this.root.add(it.group);
    for (let a = i; a < i + W; a++) for (let b = j; b < j + D; b++) this.occ[b * GRID + a] = it.uid;
    this.items.set(it.uid, it);
    this.changed();
    return it;
  }

  remove(uid) {
    const it = this.items.get(uid);
    if (!it) return null;
    const [W, D] = footprint(BY_ID[it.id], it.rot);
    for (let a = it.i; a < it.i + W; a++) for (let b = it.j; b < it.j + D; b++) this.occ[b * GRID + a] = 0;
    this.root.remove(it.group);
    this.items.delete(uid);
    this.changed();
    return { uid: it.uid, id: it.id, i: it.i, j: it.j, rot: it.rot };
  }

  setRoad(i, j, type) {
    if (!inGrid(i, j)) return null;
    const k = j * GRID + i;
    const before = this.roads[k];
    if (before === type) return null;
    if (type && (this.water[k] || this.occ[k])) return null;
    this.roads[k] = type;
    this.roadsDirty = true;
    this.changed();
    return before;
  }

  clear() {
    for (const uid of [...this.items.keys()]) this.remove(uid);
    this.roads.fill(0);
    this.roadsDirty = true;
    this.changed();
  }

  update() {
    if (!this.roadsDirty) return;
    this.roadsDirty = false;
    if (this.roadMesh) { this.root.remove(this.roadMesh); this.roadMesh.geometry.dispose(); }
    this.roadMesh = new THREE.Mesh(buildRoadMesh(this), groundMat);
    this.roadMesh.receiveShadow = true;
    this.root.add(this.roadMesh);
  }

  // --- Save ---------------------------------------------------------------------------------

  toSave() {
    const roads = [];
    for (let k = 0; k < this.roads.length; k++) if (this.roads[k]) roads.push([k % GRID, Math.floor(k / GRID), this.roads[k]]);
    return { v: 1, items: [...this.items.values()].map((t) => [t.id, t.i, t.j, t.rot]), roads, snow: this.snow };
  }

  load(data) {
    this.clear();
    if (!data) return;
    if (typeof data.snow === 'boolean') this.setSnow(data.snow);
    for (const [i, j, t] of data.roads || []) this.setRoad(i, j, t);
    for (const [id, i, j, rot] of data.items || []) {
      const e = BY_ID[id];
      if (e && !this.problem(e, i, j, rot)) this.place(id, i, j, rot);
    }
  }
}

City.consts = { GRID, HALF, ROAD, LANE };
