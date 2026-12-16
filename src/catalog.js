import { VoxelModel, STEADY, TWINKLE, hash } from './voxel.js';

// Palette ------------------------------------------------------------------------------------------
export const C = {
  lime: 0xe6d6b0, limeShade: 0xcdb98e, sand: 0xc9ad7c, stone: 0xa89272, stoneDark: 0x7d6a52,
  granite: 0x9a948c, graniteLight: 0xb8b2a8, graniteDark: 0x6f6a64,
  marble: 0xf3f0ea, marbleShade: 0xdcd6cc, saffron: 0xf28c1e, gold: 0xf2c14e, copper: 0xb8733a,
  red: 0xc23b30, deepRed: 0x8e2620, green: 0x2f8a4f, darkGreen: 0x1f5e37, pine: 0x2a6b3f,
  terracotta: 0xb5583c, wood: 0x84562f, darkWood: 0x4b3120, black: 0x2b2b2e, tank: 0x232326,
  glass: 0x6f9cc4, glassDark: 0x415c78, steel: 0x8d98a3, white: 0xf4f1ea,
  pink: 0xe9a7ad, blue: 0x9cc6e4, yellow: 0xf3d27c, mint: 0xa8d8b9, lilac: 0xc7b3dd, peach: 0xf2b98c,
  skin: 0xc68a5e, leaf: 0x4f7d34, leafDark: 0x3b6128, trunk: 0x6b4a2e, bark: 0x8a6a48,
  autoYellow: 0xf5c518, autoGreen: 0x2e8b3e,
};
const FAIRY = [0xffd36b, 0xff4d5e, 0x5dff8f, 0x6cc0ff, 0xffffff];
const WARM = 0xffc66b, COOL = 0xd8eeff, CANDLE = 0xffa53d;

/** Paper Christmas star, the kind hung outside homes across Hyderabad in December. Faces +z. */
function star(m, cx, cy, z, color = 0xffd75e, size = 1) {
  m.set(cx, cy, z, color, TWINKLE);
  for (let i = 1; i <= size; i++) {
    m.set(cx + i, cy, z, color, TWINKLE); m.set(cx - i, cy, z, color, TWINKLE);
    m.set(cx, cy + i, z, color, TWINKLE); m.set(cx, cy - i, z, color, TWINKLE);
  }
  if (size > 1) {
    m.set(cx + 1, cy + 1, z, color, TWINKLE); m.set(cx - 1, cy + 1, z, color, TWINKLE);
    m.set(cx + 1, cy - 1, z, color, TWINKLE); m.set(cx - 1, cy - 1, z, color, TWINKLE);
  }
}

/** Arched opening through a wall: a rectangle with a stepped round top. axis 'z' cuts along z. */
function arch(m, axis, a0, a1, y0, y1, b0, b1) {
  const w = a1 - a0;
  const steps = Math.max(1, Math.floor(w / 3));
  for (let s = 0; s <= steps; s++) {
    const inset = s === 0 ? 0 : Math.ceil((s * w) / (2 * (steps + 1)));
    const yy0 = s === 0 ? y0 : y1 + s - 1, yy1 = s === 0 ? y1 : y1 + s;
    if (a1 - inset <= a0 + inset) break;
    if (axis === 'z') m.carve(a0 + inset, yy0, b0, a1 - inset, yy1, b1);
    else m.carve(b0, yy0, a0 + inset, b1, yy1, a1 - inset);
  }
}

// Landmarks -----------------------------------------------------------------------------------------

function charminar(m) {
  // 16 × 16 voxels. Four grand arches, four minarets, clocks over the arches.
  m.box(0, 0, 0, 16, 1, 16, C.stone);
  m.box(1, 1, 1, 15, 14, 15, C.lime);
  const corners = [[2, 2], [14, 2], [2, 14], [14, 14]];
  for (const [cx, cz] of corners) {
    m.cyl(cx, cz, 2.3, 1, 27, C.lime);
    m.cyl(cx, cz, 2.9, 26, 27, C.sand);
    m.cyl(cx, cz, 1.9, 27, 34, C.lime);
    m.cyl(cx, cz, 2.5, 33, 34, C.sand);
    m.cyl(cx, cz, 1.6, 34, 40, C.limeShade);
    m.dome(cx, cz, 2.1, 40, C.sand, 0.7);
    m.set(cx, 44, cz, C.gold); m.set(cx - 1, 44, cz - 1, C.gold);
  }
  arch(m, 'z', 5, 11, 1, 9, 0, 16);
  arch(m, 'x', 5, 11, 1, 9, 0, 16);
  m.box(6, 0, 6, 10, 1, 10, C.stoneDark);   // fountain floor in the middle
  m.box(0, 14, 0, 16, 15, 16, C.sand);
  m.box(2, 15, 2, 14, 21, 14, C.lime);
  for (const x of [5, 7, 9]) {
    m.carve(x, 16, 13, x + 1, 19, 14); m.carve(x, 16, 2, x + 1, 19, 3);
    m.carve(2, 16, x, 3, 19, x + 1); m.carve(13, 16, x, 14, 19, x + 1);
  }
  m.box(1, 21, 1, 15, 22, 15, C.sand);
  m.box(3, 22, 3, 13, 24, 13, C.lime);
  for (let i = 3; i < 13; i += 2) { m.del(i, 23, 3); m.del(i, 23, 12); m.del(3, 23, i); m.del(12, 23, i); }
  // Clock faces above the arches.
  for (const [x, z] of [[7, 15], [7, 0], [0, 7], [15, 7]]) {
    const wide = z === 15 || z === 0;
    m.box(x, 10, z, x + (wide ? 2 : 1), 13, z + (wide ? 1 : 2), 0xfff1c2, STEADY);
  }
  m.lightRing(0, 0, 16, 16, 15, FAIRY, 1);
  m.lightRing(1, 1, 15, 15, 22, FAIRY, 1);
  for (const [cx, cz] of corners) m.lightSpiral(cx, cz, 2.6, 2, 26, FAIRY);
}

function meccaMasjid(m) {
  // 24 × 16. Granite prayer hall with five arches and two octagonal minarets.
  m.box(0, 0, 0, 24, 1, 16, C.graniteDark);
  m.box(3, 1, 2, 21, 10, 14, C.granite);
  for (const x of [5, 8, 11, 14, 17]) arch(m, 'z', x, x + 2, 1, 6, 12, 14);
  m.box(3, 10, 2, 21, 11, 14, C.graniteLight);
  for (let x = 3; x < 21; x += 2) { m.set(x, 11, 13, C.graniteLight); m.set(x, 11, 2, C.graniteLight); }
  for (const cx of [2, 22]) {
    m.cyl(cx, 8, 2.4, 1, 18, C.granite);
    m.cyl(cx, 8, 3, 12, 13, C.graniteLight);
    m.cyl(cx, 8, 3, 17, 18, C.graniteLight);
    m.dome(cx, 8, 2, 18, C.graniteLight, 0.6);
    m.set(cx, 22, 8, C.gold);
    m.lightSpiral(cx, 8, 2.8, 2, 17, [WARM, 0xfff3c0]);
  }
  m.box(0, 0, 14, 24, 1, 16, C.stone);   // courtyard edge
  m.lightRing(3, 2, 21, 14, 11, [WARM, 0xfff3c0], 2);
}

function clockTower(m) {
  // 8 × 8. A white colonial clock tower like the ones in Secunderabad and Abids.
  m.box(0, 0, 0, 8, 1, 8, C.stone);
  m.box(1, 1, 1, 7, 4, 7, C.white);
  m.box(2, 4, 2, 6, 20, 6, C.white);
  for (let y = 7; y < 20; y += 4) m.box(2, y, 2, 6, y + 1, 6, C.limeShade);
  m.box(1, 20, 1, 7, 21, 7, C.limeShade);
  m.box(2, 21, 2, 6, 24, 6, C.white);
  m.dome(4, 4, 2.6, 24, C.terracotta);
  m.set(4, 27, 4, C.gold); m.set(3, 27, 3, C.gold);
  m.box(3, 15, 6, 5, 18, 7, 0xfff1c2, STEADY); m.box(3, 15, 1, 5, 18, 2, 0xfff1c2, STEADY);
  m.box(6, 15, 3, 7, 18, 5, 0xfff1c2, STEADY); m.box(1, 15, 3, 2, 18, 5, 0xfff1c2, STEADY);
  m.carve(3, 1, 6, 5, 4, 7);
  m.lightRing(1, 1, 7, 7, 21, FAIRY, 1);
}

function golconda(m) {
  // 24 × 24. A granite hill ringed by crenellated walls, with the Bala Hissar pavilion on top.
  for (let x = 0; x < 24; x++)
    for (let z = 0; z < 24; z++) {
      const d = Math.hypot(x + 0.5 - 12, z + 0.5 - 12);
      if (d > 11.8) continue;
      const h = Math.floor(11 * Math.pow(1 - d / 12, 0.75) + hash(x, 0, z, 2) * 2);
      for (let y = 0; y < Math.max(1, h); y++) {
        const boulder = hash(x >> 1, y >> 1, z >> 1, 4);
        m.set(x, y, z, boulder < 0.33 ? C.graniteDark : boulder < 0.7 ? C.granite : C.graniteLight);
      }
    }
  const wall = (x0, z0, x1, z1) => {
    m.box(x0, 0, z0, x1, 4, z1, C.sand);
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if ((x + z) % 2 === 0) m.set(x, 4, z, C.sand);
  };
  wall(1, 1, 23, 2); wall(1, 22, 23, 23); wall(1, 1, 2, 23); wall(22, 1, 23, 23);
  for (const [x, z] of [[1, 1], [21, 1], [1, 21], [21, 21]]) m.box(x, 0, z, x + 2, 6, z + 2, C.stone);
  m.carve(10, 0, 22, 14, 3, 23);   // gate
  m.box(8, 10, 8, 16, 16, 16, C.sand);
  arch(m, 'z', 9, 11, 10, 13, 15, 16); arch(m, 'z', 13, 15, 10, 13, 15, 16);
  m.box(7, 16, 7, 17, 17, 17, C.stone);
  for (const [cx, cz] of [[8, 8], [16, 8], [8, 16], [16, 16]]) m.dome(cx, cz, 1.4, 17, C.sand, 0.4);
  m.box(11, 17, 11, 13, 21, 13, C.sand);
  m.lightRing(1, 1, 23, 23, 5, [WARM, CANDLE], 2);
  m.lightRing(7, 7, 17, 17, 17, FAIRY, 1);
}

function birlaMandir(m) {
  // 16 × 16. White marble temple on a raised platform, with diyas along the edge.
  m.box(0, 0, 0, 16, 2, 16, C.marbleShade);
  m.box(6, 0, 15, 10, 1, 16, C.marble);
  m.box(4, 2, 2, 12, 10, 9, C.marble);
  let y = m.spire(4, 1, 12, 9, 10, C.marble, 2);
  m.set(7, y, 5, C.gold); m.set(8, y, 5, C.gold); m.set(7, y + 1, 5, C.gold);
  m.box(8, y, 5, 9, y + 5, 6, C.wood);
  m.box(9, y + 3, 5, 11, y + 5, 6, C.saffron);
  m.box(3, 2, 9, 13, 7, 15, C.marble);
  for (let x = 4; x < 12; x += 2) m.carve(x, 2, 14, x + 1, 6, 15);
  m.spire(3, 9, 13, 15, 7, C.marbleShade, 1);
  m.lightRing(0, 0, 16, 16, 2, [CANDLE, WARM], 2);
}

function cyberTowers(m) {
  // 24 × 16. A curved glass crescent around a tall core, after the HITEC City landmark.
  for (let x = 0; x < 24; x++)
    for (let z = 0; z < 16; z++) {
      const d = Math.hypot(x + 0.5 - 12, z + 0.5 - 3);
      if (z < 3 || d < 8 || d > 11.6) continue;
      for (let y = 0; y < 26; y++) {
        if (y % 3 === 0) m.set(x, y, z, C.steel);
        else if (d > 10.6 && hash(x, y, z) < 0.35) m.set(x, y, z, COOL, STEADY);
        else m.set(x, y, z, d > 10.6 ? C.glass : C.glassDark);
      }
    }
  m.box(9, 0, 0, 15, 32, 6, C.steel);
  for (let y = 2; y < 32; y += 3) m.box(9, y, 0, 15, y + 2, 6, C.glass);
  for (let y = 2; y < 32; y += 3) for (let x = 9; x < 15; x++) if (hash(x, y, 9) < 0.4) m.set(x, y, 5, COOL, STEADY);
  m.box(11, 32, 2, 13, 38, 4, C.steel);
  m.set(12, 38, 3, 0xff3b3b, TWINKLE);
  m.box(4, 0, 13, 20, 1, 16, C.graniteLight);
}

function cathedral(m) {
  // 16 × 20. Twin bell towers and a rose window, inspired by the cathedrals of Abids and Secunderabad.
  m.box(3, 0, 0, 13, 12, 16, 0xefe6d6);
  for (let i = 0; i < 5; i++) m.box(3 + i, 12 + i, 0, 13 - i, 13 + i, 16, C.terracotta);
  for (const x0 of [1, 11]) {
    m.box(x0, 0, 14, x0 + 4, 24, 20, 0xefe6d6);
    m.box(x0, 18, 14, x0 + 4, 19, 20, C.limeShade);
    m.carve(x0 + 1, 20, 19, x0 + 3, 23, 20);
    const top = m.spire(x0, 14, x0 + 4, 18, 24, C.terracotta, 2);
    m.set(x0 + 2, top, 16, C.gold); m.set(x0 + 2, top + 1, 16, C.gold);
  }
  m.box(5, 0, 15, 11, 15, 20, 0xefe6d6);
  m.carve(7, 0, 19, 9, 5, 20);
  m.box(7, 0, 18, 9, 5, 19, C.darkWood);
  for (const [x, y] of [[7, 9], [8, 9], [7, 10], [8, 10], [6, 9], [9, 10], [7, 11], [8, 8]])
    m.set(x, y, 20, [0xff5b5b, 0x6cc0ff, 0xffd36b, 0x5dff8f][(x + y) % 4], STEADY);
  star(m, 8, 16, 20, 0xffe07a, 2);
  for (let z = 0; z < 16; z += 2) { m.set(2, 11, z, FAIRY[z % 5], TWINKLE); m.set(13, 11, z, FAIRY[(z + 2) % 5], TWINKLE); }
  for (let x = 1; x < 15; x++) m.set(x, 13, 20, FAIRY[x % 5], TWINKLE);
}

function buddha(m) {
  // 12 × 12. The monolithic statue on its pedestal in Hussain Sagar.
  m.box(0, 0, 0, 12, 2, 12, C.graniteDark);
  m.box(2, 2, 2, 10, 5, 10, C.granite);
  m.box(3, 5, 4, 9, 7, 9, C.graniteLight);   // lotus base
  m.box(4, 7, 5, 8, 22, 8, C.white);          // robe
  m.box(3, 12, 5, 9, 21, 8, C.white);
  m.box(8, 15, 6, 10, 17, 8, C.white);        // raised hand
  m.box(9, 17, 6, 10, 20, 7, C.white);
  m.box(5, 22, 5, 7, 25, 8, C.marbleShade);   // head
  m.box(5, 25, 6, 7, 26, 7, C.marbleShade);
  m.lightRing(0, 0, 12, 12, 2, [WARM, 0xfff3c0], 1);
}

function qutbTomb(m) {
  // 12 × 12. A Qutb Shahi tomb: arched square base and a great onion dome.
  m.box(0, 0, 0, 12, 2, 12, C.stone);
  m.box(1, 2, 1, 11, 11, 11, C.sand);
  for (const a of [2, 7]) {
    arch(m, 'z', a, a + 3, 2, 7, 0, 2); arch(m, 'z', a, a + 3, 2, 7, 10, 12);
    arch(m, 'x', a, a + 3, 2, 7, 0, 2); arch(m, 'x', a, a + 3, 2, 7, 10, 12);
  }
  m.box(0, 11, 0, 12, 12, 12, C.stone);
  for (const [x, z] of [[1, 1], [10, 1], [1, 10], [10, 10]]) m.box(x, 12, z, x + 1, 15, z + 1, C.sand);
  m.cyl(6, 6, 4, 12, 14, C.sand);
  m.dome(6, 6, 4.6, 14, C.sand, 0.6);
  m.set(6, 22, 6, C.gold);
  m.lightRing(0, 0, 12, 12, 12, [WARM, CANDLE], 2);
}

// Homes ---------------------------------------------------------------------------------------------

function oldCityHouse(color) {
  return (m) => {
    m.box(0, 0, 0, 8, 10, 8, color);
    m.box(0, 0, 0, 8, 1, 8, C.stone);
    m.carve(3, 1, 7, 5, 5, 8); m.box(3, 1, 6, 5, 5, 7, C.green);
    for (const x of [1, 6]) m.box(x, 6, 7, x + 1, 8, 8, WARM, STEADY);
    m.box(2, 5, 8, 6, 6, 9, C.wood);   // jharokha balcony ledge
    for (const x of [2, 5]) m.set(x, 6, 8, C.wood);
    m.lightRing(0, 0, 8, 8, 10, [C.limeShade], 1);
    for (let i = 0; i < 8; i += 2) { m.set(i, 11, 0, C.limeShade); m.set(i, 11, 7, C.limeShade); }
    m.cyl(6, 2, 1.4, 10, 13, C.tank);   // rooftop water tank
    star(m, 4, 8, 9, 0xffd75e, 1);
  };
}

function apartment(m) {
  m.box(0, 0, 0, 12, 21, 12, C.lime);
  for (let f = 0; f < 5; f++) {
    const y = 1 + f * 4;
    m.box(0, y - 1, 0, 12, y, 12, C.limeShade);
    for (const x of [1, 4, 7, 10]) {
      const lit = hash(x, y, 1) < 0.6;
      m.box(x, y + 1, 11, x + 1, y + 3, 12, lit ? WARM : C.glassDark, lit ? STEADY : 0);
      m.box(0, y + 1, x, 1, y + 3, x + 1, lit ? WARM : C.glassDark, lit ? STEADY : 0);
    }
    if (f > 0) {
      m.box(2, y, 12, 10, y + 1, 13, C.limeShade);
      for (let x = 2; x < 10; x += 2) m.set(x, y + 1, 12, C.steel);
      if (hash(f, 3, 3) < 0.6) star(m, 3 + (f % 3) * 2, y + 2, 13, [0xffd75e, 0xff6b6b, 0x7fd0ff][f % 3], 1);
    }
  }
  m.lightRing(0, 0, 12, 12, 21, [C.limeShade], 1);
  m.cyl(3, 3, 1.4, 21, 24, C.tank); m.cyl(8, 3, 1.4, 21, 24, C.tank);
  m.carve(5, 1, 11, 7, 4, 12);
}

function bungalow(m) {
  m.box(0, 0, 0, 12, 1, 12, C.stone);
  m.box(1, 1, 1, 11, 8, 9, C.white);
  m.box(1, 1, 9, 11, 2, 12, C.stone);
  for (const x of [1, 4, 7, 10]) m.box(x, 2, 11, x + 1, 8, 12, C.white);   // veranda pillars
  m.box(0, 8, 0, 12, 9, 12, C.terracotta);
  for (let i = 1; i < 6; i++) m.box(i, 8 + i, 0, 12 - i, 9 + i, 12, i % 2 ? C.terracotta : 0xa34c33);
  for (const x of [2, 8]) m.box(x, 3, 9, x + 2, 6, 10, WARM, STEADY);
  m.box(5, 2, 9, 7, 7, 10, C.darkWood);
  for (let x = 0; x < 12; x++) m.set(x, 8, 12, FAIRY[x % 5], TWINKLE);
  star(m, 6, 10, 12, 0xffd75e, 1);
}

// Shops ---------------------------------------------------------------------------------------------

function iraniCafe(m) {
  m.box(0, 0, 0, 12, 10, 8, 0xe8dcc0);
  m.box(0, 0, 0, 12, 1, 8, C.stone);
  for (const x of [1, 4, 7, 10]) { arch(m, 'z', x, x + 2, 1, 6, 6, 8); m.box(x, 1, 6, x + 2, 6, 7, WARM, STEADY); }
  m.box(0, 7, 8, 12, 9, 9, C.darkGreen);                   // signboard
  for (let x = 1; x < 11; x += 2) m.set(x, 8, 9, 0xfff3c0, STEADY);
  m.box(0, 10, 0, 12, 11, 8, 0xcdbf9f);
  for (const x of [2, 6, 10]) {                             // tables and chai on the pavement
    m.box(x, 0, 10, x + 1, 2, 11, C.darkWood);
    m.set(x, 2, 10, 0xd98c3a);
  }
  m.box(0, 0, 9, 12, 1, 12, 0xbcae94);
  for (let x = 0; x < 12; x++) m.set(x, 10, 8, FAIRY[x % 5], TWINKLE);
}

function biryaniHouse(m) {
  m.box(0, 0, 0, 8, 9, 6, 0xf0c27b);
  m.box(0, 0, 0, 8, 1, 6, C.stone);
  m.carve(2, 1, 5, 6, 5, 6); m.box(2, 1, 4, 6, 5, 5, WARM, STEADY);
  m.box(0, 6, 6, 8, 8, 7, C.darkGreen);
  for (let x = 1; x < 8; x += 2) m.set(x, 7, 7, 0xfff3c0, STEADY);
  m.box(0, 9, 0, 8, 10, 6, 0xd9a85e);
  m.box(2, 0, 7, 6, 1, 8, C.black);                          // stove
  m.set(3, 0, 8, 0xff6a1f, TWINKLE); m.set(4, 0, 8, 0xffa53d, TWINKLE);
  m.cyl(4, 7.5, 1.6, 1, 3, C.copper);                        // the big dum handi
  m.box(3, 3, 7, 5, 4, 8, 0xd98c3a);
  m.lightRing(0, 0, 8, 6, 9, FAIRY, 1);
}

function bangleStall(m) {
  m.box(0, 0, 0, 8, 1, 4, C.wood);
  m.box(0, 1, 0, 1, 7, 1, C.darkWood); m.box(7, 1, 0, 8, 7, 1, C.darkWood);
  m.box(0, 1, 3, 1, 7, 4, C.darkWood); m.box(7, 1, 3, 8, 7, 4, C.darkWood);
  for (let x = 0; x < 8; x++) for (let z = 0; z < 5; z++) m.set(x, 7, z, x % 2 ? C.red : C.yellow);
  m.box(1, 1, 1, 7, 3, 3, C.wood);
  const bangle = [0xff4fa3, 0xffd34f, 0x4fd2ff, 0x9b5cff, 0x5dff8f, 0xff7a3d];
  for (let x = 1; x < 7; x++) for (let y = 3; y < 6; y++) m.set(x, y, 2, bangle[(x * 3 + y) % 6], TWINKLE);
}

function christmasStall(m) {
  m.box(0, 0, 0, 8, 1, 4, C.wood);
  for (const [x, z] of [[0, 0], [7, 0], [0, 3], [7, 3]]) m.box(x, 1, z, x + 1, 7, z + 1, C.darkWood);
  for (let x = 0; x < 8; x++) for (let z = 0; z < 5; z++) m.set(x, 7, z, x % 2 ? C.red : C.white);
  m.box(1, 1, 1, 7, 3, 3, C.wood);
  const gifts = [C.red, C.green, C.gold, 0x6cc0ff];
  for (let x = 1; x < 7; x++) m.set(x, 3, 2, gifts[x % 4]);
  m.box(2, 3, 1, 3, 5, 2, C.pine); m.set(2, 5, 1, 0xffd75e, TWINKLE);
  for (let x = 0; x < 8; x++) m.set(x, 6, 4, FAIRY[x % 5], TWINKLE);
}

function chaiTapri(m) {
  m.box(0, 0, 0, 4, 1, 4, C.stone);
  m.box(0, 1, 0, 4, 5, 3, 0x3f7fbf);
  m.box(0, 5, 0, 4, 6, 4, C.red);
  m.box(1, 3, 3, 3, 4, 4, WARM, STEADY);
  m.set(1, 5, 3, C.steel); m.set(1, 6, 1, C.steel);   // kettle
  m.set(3, 6, 1, 0xffd75e, TWINKLE);
}

// Festive and decor -----------------------------------------------------------------------------------

function christmasTree(m) {
  m.box(3, 0, 3, 5, 3, 5, C.trunk);
  let r = 4;
  for (let y = 3; y < 22; y++) {
    r = 4.2 * (1 - (y - 3) / 21) + 0.4;
    m.cyl(4, 4, r, y, y + 1, (y % 4 < 2) ? C.pine : C.darkGreen);
  }
  for (const v of [...m.v.values()]) {
    if (v.y < 4 || v.c === C.trunk) continue;
    const d = Math.hypot(v.x + 0.5 - 4, v.z + 0.5 - 4);
    const r2 = 4.2 * (1 - (v.y - 3) / 21) + 0.4;
    if (d > r2 - 1 && hash(v.x, v.y, v.z, 11) < 0.28) { v.c = FAIRY[Math.floor(hash(v.x, v.y, v.z, 12) * 5)]; v.glow = TWINKLE; }
  }
  star(m, 4, 23, 4, 0xffe07a, 1);
  m.set(4, 23, 3, 0xffe07a, TWINKLE); m.set(4, 23, 5, 0xffe07a, TWINKLE);
}

function starPole(m) {
  m.box(1, 0, 1, 3, 1, 3, C.stone);
  m.box(2, 1, 2, 3, 13, 3, C.darkWood);
  m.box(2, 12, 2, 3, 13, 4, C.darkWood);
  star(m, 2, 10, 4, 0xffd75e, 2);
  m.set(2, 10, 3, 0xff6b6b, TWINKLE);
}

function streetLamp(m) {
  // The double-armed lamp posts that line Tank Bund.
  m.box(1, 0, 1, 3, 1, 3, C.black);
  m.box(2, 1, 2, 3, 12, 3, C.black);
  m.box(0, 11, 2, 4, 12, 3, C.black);
  m.box(0, 9, 2, 1, 11, 3, WARM, STEADY); m.box(3, 9, 2, 4, 11, 3, WARM, STEADY);
  m.set(2, 12, 2, WARM, STEADY);
}

function statue(m) {
  // A generic Tank Bund style statue on a pedestal.
  m.box(0, 0, 0, 4, 1, 4, C.graniteDark);
  m.box(1, 1, 1, 3, 5, 3, C.granite);
  m.box(1, 5, 1, 3, 9, 3, 0x8f8f6b);
  m.box(1, 9, 1, 3, 11, 3, 0x9a9a74);
  m.set(3, 8, 2, 0x8f8f6b); m.set(3, 9, 2, 0x8f8f6b);
  m.lightRing(0, 0, 4, 4, 1, [WARM], 2);
}

function giftPile(m) {
  m.box(0, 0, 0, 2, 2, 2, C.red); m.box(2, 0, 1, 4, 3, 3, C.green); m.box(1, 0, 2, 3, 1, 4, C.gold);
  m.box(1, 2, 0, 2, 3, 2, C.gold); m.box(2, 3, 1, 3, 4, 3, C.red);
  m.set(0, 2, 0, 0xffd75e, TWINKLE);
}

function autoRickshaw(m) {
  m.box(1, 0, 0, 3, 1, 4, C.black);
  m.box(1, 1, 0, 3, 3, 4, C.autoGreen);
  m.box(1, 3, 1, 3, 4, 4, C.autoYellow);
  m.box(1, 4, 1, 3, 5, 4, C.autoYellow);
  m.carve(1, 2, 2, 3, 4, 3);
  m.set(2, 2, 0, 0xfff3c0, STEADY);
}

function palm(m) {
  for (let y = 0; y < 14; y++) m.set(2 + (y > 8 ? 1 : 0), y, 2, C.bark);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
    for (let i = 1; i <= 2; i++) m.set(3 + dx * i, 14 - (i > 1 ? 1 : 0), 2 + dz * i, C.leaf);
  m.set(3, 14, 2, C.leafDark);
}

function neem(m) {
  m.box(1, 0, 1, 3, 4, 3, C.trunk);
  m.cyl(2, 2, 2.5, 4, 8, C.leaf);
  m.cyl(2, 2, 1.8, 8, 9, C.leafDark);
  for (const v of m.v.values()) if (v.c === C.leaf && hash(v.x, v.y, v.z, 8) < 0.3) v.c = C.leafDark;
}

function balancingRocks(m) {
  // Hyderabad's granite tors: big boulders stacked impossibly.
  const rock = (cx, cz, r, y0, h) => {
    for (let y = 0; y < h; y++) {
      const t = (y + 0.5) / h;
      m.cyl(cx, cz, r * Math.sqrt(1 - Math.pow(2 * t - 1, 2)) + 0.4, y0 + y, y0 + y + 1, C.granite);
    }
  };
  rock(4, 4, 3.6, 0, 5); rock(3.5, 4.5, 2.6, 5, 4); rock(4.5, 3.5, 1.8, 9, 3);
  for (const v of m.v.values()) if (hash(v.x, v.y, v.z, 6) < 0.3) v.c = C.graniteDark;
}

function smallRock(m) {
  m.cyl(2, 2, 1.8, 0, 2, C.granite); m.cyl(2, 2, 1.1, 2, 3, C.graniteLight);
}

// Catalogue -----------------------------------------------------------------------------------------

export const CATEGORIES = [
  { id: 'landmarks', name: 'Landmarks' },
  { id: 'homes', name: 'Homes' },
  { id: 'shops', name: 'Shops' },
  { id: 'festive', name: 'Festive' },
  { id: 'nature', name: 'Nature' },
];

export const CATALOG = [
  { id: 'charminar', cat: 'landmarks', name: 'Charminar', w: 4, d: 4, build: charminar, desc: 'The four minarets of the Old City, strung with Christmas lights.' },
  { id: 'mecca', cat: 'landmarks', name: 'Mecca Masjid', w: 6, d: 4, build: meccaMasjid, desc: 'Granite mosque a few steps from Charminar.' },
  { id: 'clocktower', cat: 'landmarks', name: 'Clock Tower', w: 2, d: 2, build: clockTower, desc: 'A white clock tower, like Secunderabad\'s.' },
  { id: 'golconda', cat: 'landmarks', name: 'Golconda Fort', w: 6, d: 6, build: golconda, desc: 'Hilltop fort with crenellated walls.' },
  { id: 'birla', cat: 'landmarks', name: 'Birla Mandir', w: 4, d: 4, build: birlaMandir, desc: 'White marble temple above the lake.' },
  { id: 'cyber', cat: 'landmarks', name: 'Cyber Towers', w: 6, d: 4, build: cyberTowers, desc: 'The glass crescent of HITEC City.' },
  { id: 'cathedral', cat: 'landmarks', name: 'Cathedral', w: 4, d: 5, build: cathedral, desc: 'Twin bell towers and a big Christmas star.' },
  { id: 'qutb', cat: 'landmarks', name: 'Qutb Shahi Tomb', w: 3, d: 3, build: qutbTomb, desc: 'Domed tomb of the Qutb Shahi kings.' },
  { id: 'buddha', cat: 'landmarks', name: 'Buddha Statue', w: 3, d: 3, build: buddha, desc: 'Stands on the water of Hussain Sagar.', water: 'only' },
  { id: 'house_pink', cat: 'homes', name: 'Old City House', w: 2, d: 2, build: oldCityHouse(C.pink), desc: 'Flat roof, water tank and a paper star.' },
  { id: 'house_yellow', cat: 'homes', name: 'Yellow House', w: 2, d: 2, build: oldCityHouse(C.yellow), desc: 'Flat roof, water tank and a paper star.' },
  { id: 'house_blue', cat: 'homes', name: 'Blue House', w: 2, d: 2, build: oldCityHouse(C.blue), desc: 'Flat roof, water tank and a paper star.' },
  { id: 'apartment', cat: 'homes', name: 'Apartments', w: 3, d: 3, build: apartment, desc: 'Balconies, stars and rooftop tanks.' },
  { id: 'bungalow', cat: 'homes', name: 'Bungalow', w: 3, d: 3, build: bungalow, desc: 'A tiled-roof cantonment bungalow.' },
  { id: 'irani', cat: 'shops', name: 'Irani Café', w: 3, d: 2, build: iraniCafe, desc: 'Irani chai and Osmania biscuits.' },
  { id: 'biryani', cat: 'shops', name: 'Biryani House', w: 2, d: 2, build: biryaniHouse, desc: 'A big dum handi on the stove outside.' },
  { id: 'bangles', cat: 'shops', name: 'Bangle Stall', w: 2, d: 1, build: bangleStall, desc: 'Laad Bazaar bangles that sparkle at night.' },
  { id: 'xmasstall', cat: 'shops', name: 'Christmas Stall', w: 2, d: 1, build: christmasStall, desc: 'Stars, gifts and fairy lights for sale.' },
  { id: 'chai', cat: 'shops', name: 'Chai Tapri', w: 1, d: 1, build: chaiTapri, desc: 'A tiny roadside tea stall.' },
  { id: 'tree', cat: 'festive', name: 'Christmas Tree', w: 2, d: 2, build: christmasTree, desc: 'A big tree covered in twinkling lights.' },
  { id: 'star', cat: 'festive', name: 'Star Lantern', w: 1, d: 1, build: starPole, desc: 'The paper star every Hyderabad home hangs in December.' },
  { id: 'lamp', cat: 'festive', name: 'Tank Bund Lamp', w: 1, d: 1, build: streetLamp, desc: 'Double-armed lamp post.' },
  { id: 'statue', cat: 'festive', name: 'Statue', w: 1, d: 1, build: statue, desc: 'Like the statues along Tank Bund.' },
  { id: 'gifts', cat: 'festive', name: 'Gifts', w: 1, d: 1, build: giftPile, desc: 'A pile of presents.' },
  { id: 'auto', cat: 'festive', name: 'Parked Auto', w: 1, d: 1, build: autoRickshaw, desc: 'An auto rickshaw waiting for a ride.' },
  { id: 'neem', cat: 'nature', name: 'Neem Tree', w: 1, d: 1, build: neem, desc: 'Shady neem tree.' },
  { id: 'palm', cat: 'nature', name: 'Palm', w: 1, d: 1, build: palm, desc: 'A tall palm.' },
  { id: 'rocks', cat: 'nature', name: 'Balancing Rocks', w: 2, d: 2, build: balancingRocks, desc: 'Hyderabad\'s famous granite tors.' },
  { id: 'rock', cat: 'nature', name: 'Boulder', w: 1, d: 1, build: smallRock, desc: 'A granite boulder.' },
];

export const BY_ID = Object.fromEntries(CATALOG.map((e) => [e.id, e]));

/** Builds the voxel model for an entry, once. */
export function modelFor(entry) {
  if (!entry._model) {
    const m = new VoxelModel();
    entry.build(m);
    entry._model = m;
  }
  return entry._model;
}

/** Small voxel models that move around the city. */
export function autoModel() { const m = new VoxelModel(); autoRickshaw(m); return m; }

export function personModel(seed) {
  const m = new VoxelModel();
  const shirts = [C.red, 0x3f7fbf, C.saffron, C.green, 0xe9a7ad, 0xf2f2f2, C.lilac];
  m.set(0, 0, 0, C.black); m.set(0, 1, 0, shirts[seed % shirts.length]);
  m.set(0, 2, 0, C.skin);
  if (seed % 3 === 0) m.set(0, 3, 0, C.red);   // Santa hat
  return m;
}

export function boatModel() {
  const m = new VoxelModel();
  m.box(0, 0, 0, 3, 1, 6, C.white); m.box(0, 1, 1, 3, 2, 5, 0x3f7fbf);
  m.box(1, 2, 2, 2, 3, 4, C.red); m.set(1, 3, 3, 0xffd75e, TWINKLE);
  return m;
}
