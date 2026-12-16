import * as THREE from 'three';
import { hash } from './voxel.js';

const col = new THREE.Color();

/** One merged mesh for every road cell. Markings and kerbs are worked out from the neighbours. */
export function buildRoadMesh(city) {
  // Imported lazily to avoid a circular import at module load.
  const { GRID, HALF, ROAD, LANE } = city.constructor.consts;
  const p = [], n = [], c = [];

  const quad = (x0, z0, x1, z1, y, hex) => {
    col.setHex(hex);
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
      p.push(x, y, z); n.push(0, 1, 0); c.push(col.r, col.g, col.b);
    }
  };
  const wall = (ax, az, bx, bz, y0, y1, nx, nz, hex) => {
    col.setHex(hex);
    for (const [x, y, z] of [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y0, az], [bx, y1, bz], [ax, y1, az]]) {
      p.push(x, y, z); n.push(nx, 0, nz); c.push(col.r, col.g, col.b);
    }
  };

  const snow = city.snow;
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const t = city.roads[j * GRID + i];
      if (!t) continue;
      const x0 = i - HALF, z0 = j - HALF;
      const N = city.road(i, j - 1), S = city.road(i, j + 1), W = city.road(i - 1, j), E = city.road(i + 1, j);
      const Y = 0.02;

      if (t === ROAD) {
        quad(x0, z0, x0 + 1, z0 + 1, Y, snow ? 0x5b5f69 : 0x4a4a50);
        const ns = (N || S) && !W && !E, ew = (W || E) && !N && !S;
        if (ns) quad(x0 + 0.47, z0 + 0.15, x0 + 0.53, z0 + 0.6, Y + 0.005, 0xeeeeea);
        if (ew) quad(x0 + 0.15, z0 + 0.47, x0 + 0.6, z0 + 0.53, Y + 0.005, 0xeeeeea);
        if (!ns && !ew && (N + S + W + E) >= 3) {
          // Zebra crossing hint at junctions.
          for (let k = 0; k < 4; k++) quad(x0 + 0.1 + k * 0.22, z0 + 0.04, x0 + 0.2 + k * 0.22, z0 + 0.14, Y + 0.005, 0xe6e6e0);
        }
        // Kerbs, or snowbanks pushed to the side, along every open edge.
        const kh = snow ? 0.14 : 0.06, kc = snow ? 0xf3f7fd : 0xa29d93, kw = 0.1;
        const tops = { y: Y + kh };
        if (!N) { quad(x0, z0, x0 + 1, z0 + kw, tops.y, kc); wall(x0, z0 + kw, x0 + 1, z0 + kw, Y, tops.y, 0, 1, kc); }
        if (!S) { quad(x0, z0 + 1 - kw, x0 + 1, z0 + 1, tops.y, kc); wall(x0 + 1, z0 + 1 - kw, x0, z0 + 1 - kw, Y, tops.y, 0, -1, kc); }
        if (!W) { quad(x0, z0, x0 + kw, z0 + 1, tops.y, kc); wall(x0 + kw, z0 + 1, x0 + kw, z0, Y, tops.y, 1, 0, kc); }
        if (!E) { quad(x0 + 1 - kw, z0, x0 + 1, z0 + 1, tops.y, kc); wall(x0 + 1 - kw, z0, x0 + 1 - kw, z0 + 1, Y, tops.y, -1, 0, kc); }
      } else if (t === LANE) {
        // Old City paving: small stones in two shades, dusted white when it snows.
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 4; b++) {
            const h = hash(i * 4 + a, 0, j * 4 + b, 31);
            let hex = h < 0.5 ? 0xa8957a : h < 0.85 ? 0x958268 : 0xb3a286;
            if (snow && hash(i * 4 + a, 1, j * 4 + b, 32) < 0.45) hex = 0xe9eef6;
            quad(x0 + a * 0.25 + 0.01, z0 + b * 0.25 + 0.01, x0 + (a + 1) * 0.25 - 0.01, z0 + (b + 1) * 0.25 - 0.01, Y, hex);
          }
        quad(x0, z0, x0 + 1, z0 + 1, Y - 0.005, 0x6f604c);
      }
    }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
