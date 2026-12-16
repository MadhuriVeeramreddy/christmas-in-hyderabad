import * as THREE from 'three';
import { autoModel, personModel, boatModel, BY_ID } from './catalog.js';
import { meshModel } from './voxel.js';
import { solidMat, glowMat } from './materials.js';
import { GRID, cellCenter } from './city.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function makeMesh(geo) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(geo.solid, solidMat);
  s.castShadow = true;
  g.add(s);
  if (geo.glow) g.add(new THREE.Mesh(geo.glow, glowMat));
  return g;
}

/** Something that walks or drives from road cell to road cell. */
class Mover {
  constructor(city, mesh, i, j, speed, offset) {
    this.city = city; this.mesh = mesh; this.speed = speed; this.offset = offset;
    this.from = [i, j]; this.to = [i, j]; this.t = 1; this.prev = null;
    this.yaw = 0;
  }

  pick() {
    const [i, j] = this.to;
    const options = [];
    for (const [di, dj] of DIRS) {
      const a = i + di, b = j + dj;
      if (!this.city.road(a, b)) continue;
      if (this.prev && a === this.prev[0] && b === this.prev[1]) continue;
      options.push([a, b]);
    }
    if (!options.length && this.prev && this.city.road(...this.prev)) options.push(this.prev);
    if (!options.length) return false;
    // Prefer carrying straight on.
    const di = i - this.from[0], dj = j - this.from[1];
    const straight = options.find(([a, b]) => a - i === di && b - j === dj && (di || dj));
    const next = straight && Math.random() < 0.6 ? straight : options[Math.floor(Math.random() * options.length)];
    this.prev = [i, j];
    this.from = [i, j];
    this.to = next;
    this.t = 0;
    return true;
  }

  update(dt) {
    if (!this.city.road(...this.to)) return false;
    this.t += dt * this.speed;
    if (this.t >= 1 && !this.pick()) { this.t = 1; }
    const a = cellCenter(...this.from), b = cellCenter(...this.to);
    const dx = b.x - a.x, dz = b.z - a.z;
    const p = a.lerp(b, Math.min(1, this.t));
    if (dx || dz) {
      // India drives on the left: shift to the left of the direction of travel.
      p.x += dz * this.offset; p.z += -dx * this.offset;
      const want = Math.atan2(-dx, -dz);
      let d = want - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 10);
    }
    this.mesh.position.set(p.x, 0.03, p.z);
    this.mesh.rotation.y = this.yaw;
    return true;
  }
}

export class Life {
  constructor(scene, city) {
    this.scene = scene; this.city = city;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.autoGeo = meshModel(autoModel(), 1, 1);
    this.peopleGeo = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => meshModel(personModel(s), 0.25, 0.25));
    this.autos = []; this.people = []; this.boats = [];
    this.timer = 0;

    const boatGeo = meshModel(boatModel(), 0.75, 1.5);
    for (let k = 0; k < 4; k++) {
      const m = makeMesh(boatGeo);
      this.root.add(m);
      this.boats.push({ mesh: m, a: (k / 4) * Math.PI * 2, r: 4.2 + (k % 2) * 1.8, s: 0.12 + k * 0.02 });
    }
    this.lakeCentre = cellCenter(41, 15);
  }

  roadCells() {
    const cells = [];
    for (let k = 0; k < GRID * GRID; k++) if (this.city.roads[k]) cells.push([k % GRID, Math.floor(k / GRID)]);
    return cells;
  }

  /** Keeps the number of autos and people in step with the size of the city. */
  populate() {
    const cells = this.roadCells();
    const wantAutos = Math.min(40, Math.floor(cells.length / 9));
    let places = 0;
    for (const it of this.city.items.values()) if (['landmarks', 'homes', 'shops'].includes(BY_ID[it.id].cat)) places++;
    const wantPeople = Math.min(70, Math.floor(cells.length / 12 + places * 0.8));
    const spawn = (list, want, make) => {
      while (list.length > want) { const m = list.pop(); this.root.remove(m.mesh); }
      while (list.length < want && cells.length) {
        const [i, j] = cells[Math.floor(Math.random() * cells.length)];
        const m = make(i, j);
        m.t = Math.random();
        m.pick();
        this.root.add(m.mesh);
        list.push(m);
      }
    };
    spawn(this.autos, wantAutos, (i, j) => new Mover(this.city, makeMesh(this.autoGeo), i, j, 1.6 + Math.random() * 0.8, 0.22));
    spawn(this.people, wantPeople, (i, j) => {
      const mesh = makeMesh(this.peopleGeo[Math.floor(Math.random() * this.peopleGeo.length)]);
      return new Mover(this.city, mesh, i, j, 0.35 + Math.random() * 0.25, (Math.random() < 0.5 ? -1 : 1) * 0.42);
    });
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer <= 0) { this.populate(); this.timer = 1.5; }
    for (const list of [this.autos, this.people]) {
      for (let k = list.length - 1; k >= 0; k--) {
        if (!list[k].update(dt)) { this.root.remove(list[k].mesh); list.splice(k, 1); }
      }
    }
    for (const p of this.people) p.mesh.position.y = 0.03 + Math.abs(Math.sin(p.t * Math.PI * 4)) * 0.04;
    for (const b of this.boats) {
      b.a += b.s * dt;
      const x = this.lakeCentre.x + Math.cos(b.a) * b.r * 1.2, z = this.lakeCentre.z + Math.sin(b.a) * b.r;
      b.mesh.position.set(x, -0.12 + Math.sin(b.a * 7) * 0.02, z);
      b.mesh.rotation.y = -b.a;
    }
  }
}
