import * as THREE from 'three';

/** Size of one voxel in world units. One grid cell is 1 unit, so 4 voxels per cell. */
export const VOX = 0.25;
export const PER_CELL = 4;

// Glow kinds: 0 = solid, 1 = steady light (windows), 2 = twinkling fairy light.
export const STEADY = 1;
export const TWINKLE = 2;

const key = (x, y, z) => `${x},${y},${z}`;

/** Small deterministic hash in [0, 1). */
export function hash(x, y, z, s = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A sparse voxel grid that models are drawn into with simple shape commands. */
export class VoxelModel {
  constructor() {
    this.v = new Map();
  }

  set(x, y, z, c, glow = 0) {
    this.v.set(key(x, y, z), { x, y, z, c, glow });
  }

  del(x, y, z) {
    this.v.delete(key(x, y, z));
  }

  get(x, y, z) {
    return this.v.get(key(x, y, z));
  }

  /** Fills [x0,x1) × [y0,y1) × [z0,z1). */
  box(x0, y0, z0, x1, y1, z1, c, glow = 0) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) this.set(x, y, z, c, glow);
    return this;
  }

  carve(x0, y0, z0, x1, y1, z1) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) this.del(x, y, z);
    return this;
  }

  /** Recolours voxels that already exist inside the box. */
  paint(x0, y0, z0, x1, y1, z1, c, glow = 0) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) {
          const v = this.get(x, y, z);
          if (v) { v.c = c; v.glow = glow; }
        }
    return this;
  }

  /** Vertical cylinder centred on (cx, cz) (half-integers allowed), radius r. */
  cyl(cx, cz, r, y0, y1, c, glow = 0) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
        const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
        if (dx * dx + dz * dz <= r * r) for (let y = y0; y < y1; y++) this.set(x, y, z, c, glow);
      }
    return this;
  }

  /** Onion-ish dome sitting on y0. pinch > 0 makes it bulge then taper to a point. */
  dome(cx, cz, r, y0, c, pinch = 0, glow = 0) {
    const h = Math.ceil(r * (1 + pinch * 0.9));
    for (let i = 0; i < h; i++) {
      const t = (i + 0.5) / h;
      let rr = r * Math.sqrt(Math.max(0, 1 - t * t));
      if (pinch > 0) rr = r * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)) * (1 - t * 0.5);
      if (rr < 0.35) rr = 0.35;
      this.cyl(cx, cz, rr, y0 + i, y0 + i + 1, c, glow);
    }
    return y0 + h;
  }

  /** Stepped pyramid / spire: square layers shrinking by `step` every `every` voxels. */
  spire(x0, z0, x1, z1, y0, c, every = 1, glow = 0) {
    let y = y0;
    while (x1 - x0 > 0 && z1 - z0 > 0) {
      for (let k = 0; k < every; k++) this.box(x0, y, z0, x1, y + 1, z1, c, glow), y++;
      x0++; z0++; x1--; z1--;
    }
    return y;
  }

  /** Lights along the outline of a rectangle at height y, alternating colours. */
  lightRing(x0, z0, x1, z1, y, colors, every = 1) {
    let i = 0;
    const put = (x, z) => {
      if (i++ % every === 0) this.set(x, y, z, colors[Math.floor(i / every) % colors.length], TWINKLE);
    };
    for (let x = x0; x < x1; x++) put(x, z0);
    for (let z = z0; z < z1; z++) put(x1 - 1, z);
    for (let x = x1 - 1; x >= x0; x--) put(x, z1 - 1);
    for (let z = z1 - 1; z >= z0; z--) put(x0, z);
    return this;
  }

  /** Lights spiralling around a cylinder. */
  lightSpiral(cx, cz, r, y0, y1, colors) {
    for (let y = y0; y < y1; y++) {
      const a = y * 0.9;
      const x = Math.round(cx - 0.5 + Math.cos(a) * r), z = Math.round(cz - 0.5 + Math.sin(a) * r);
      this.set(x, y, z, colors[y % colors.length], TWINKLE);
    }
    return this;
  }

  /** Mirrors everything in x across the model's centre line (width w voxels). */
  mirrorX(w) {
    for (const v of [...this.v.values()]) this.set(w - 1 - v.x, v.y, v.z, v.c, v.glow);
    return this;
  }
}

const DIRS = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

const SNOW = new THREE.Color(0xf3f7ff);
const SNOW_SHADE = new THREE.Color(0xdde7f5);
const tmp = new THREE.Color();

/**
 * Turns a model into two geometries: solid faces (lit) and glowing faces (unlit, bloom).
 * With snow, upward faces of solid voxels open to the sky turn white, and a few drifts pile up.
 * The model is centred on its footprint (w × d cells) with its base at y = 0.
 */
export function meshModel(model, w, d, { snow = false } = {}) {
  const solid = { p: [], n: [], c: [] };
  const glow = { p: [], c: [], ph: [], tw: [] };
  const ox = (w * PER_CELL) / 2, oz = (d * PER_CELL) / 2;

  // Highest solid voxel per column, so only the roof gets snow, not every ledge under it.
  const top = new Map();
  for (const v of model.v.values()) {
    if (v.glow) continue;
    const k = v.x + ',' + v.z;
    if (!top.has(k) || top.get(k) < v.y) top.set(k, v.y);
  }

  for (const v of model.v.values()) {
    const isGlow = v.glow > 0;
    for (let f = 0; f < 6; f++) {
      const dir = DIRS[f];
      const bulb = v.glow === TWINKLE;
      const nb = model.get(v.x + dir.n[0], v.y + dir.n[1], v.z + dir.n[2]);
      if (!bulb && nb && nb.glow !== TWINKLE && (!nb.glow || isGlow)) continue;   // hidden face

      tmp.setHex(v.c);
      if (!isGlow) {
        // Gentle per-voxel variation so flat walls read as built from blocks.
        const j = (hash(v.x, v.y, v.z) - 0.5) * 0.07;
        tmp.offsetHSL(0, 0, j);
        if (snow && f === 2) {
          const open = top.get(v.x + ',' + v.z) === v.y || hash(v.x, v.y, v.z, 3) < 0.55;
          if (open) tmp.copy(hash(v.x, v.y, v.z, 9) < 0.25 ? SNOW_SHADE : SNOW);
        } else if (snow && f !== 3 && dir.n[1] === 0 && top.get(v.x + ',' + v.z) === v.y && hash(v.x, v.y, v.z, 5) < 0.35) {
          tmp.lerp(SNOW, 0.6);   // a dusting down the top row of the walls
        }
      }

      const target = isGlow ? glow : solid;
      const corners = dir.c;
      const quad = [0, 1, 2, 0, 2, 3];
      const phase = hash(v.x, v.y, v.z, 7);
      for (const qi of quad) {
        const c = corners[qi];
        // Fairy-light bulbs are drawn at half a voxel, so strings of lights read as bulbs, not blocks.
        const k = bulb ? 0.5 : 1, o = bulb ? 0.25 : 0;
        target.p.push((v.x + o + c[0] * k - ox) * VOX, (v.y + o + c[1] * k) * VOX, (v.z + o + c[2] * k - oz) * VOX);
        target.c.push(tmp.r, tmp.g, tmp.b);
        if (isGlow) { target.ph.push(phase); target.tw.push(v.glow === TWINKLE ? 1 : 0); }
        else target.n.push(...dir.n);
      }
    }
  }

  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(solid.p, 3));
  sg.setAttribute('normal', new THREE.Float32BufferAttribute(solid.n, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(solid.c, 3));
  sg.computeBoundingSphere();

  let gg = null;
  if (glow.p.length) {
    gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(glow.p, 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute(glow.c, 3));
    gg.setAttribute('phase', new THREE.Float32BufferAttribute(glow.ph, 1));
    gg.setAttribute('twinkle', new THREE.Float32BufferAttribute(glow.tw, 1));
    gg.computeBoundingSphere();
  }
  return { solid: sg, glow: gg };
}
