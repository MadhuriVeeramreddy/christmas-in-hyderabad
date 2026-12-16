import { ROAD, LANE, BUND_I } from './city.js';
import { hash } from './voxel.js';

/** The fixed starting map: Hussain Sagar, the Tank Bund road with its lamps and statues, the Buddha,
 * and some trees and rocks scattered on the edges. */
export function freshCity(city) {
  city.clear();
  for (let j = 1; j < 26; j++) { city.setRoad(BUND_I - 2, j, ROAD); city.setRoad(BUND_I - 1, j, ROAD); }
  for (let j = 2; j < 25; j += 3) city.place(j % 6 === 2 ? 'statue' : 'lamp', BUND_I - 3, j, 0);
  city.place('buddha', 40, 14, 0);
  scatter(city, 0.03);
}

function scatter(city, density) {
  const kinds = ['neem', 'neem', 'neem', 'palm', 'rock'];
  for (let i = 0; i < 56; i++)
    for (let j = 0; j < 56; j++) {
      const edge = Math.min(i, j, 55 - i, 55 - j);
      const p = edge < 3 ? density * 6 : density;
      if (hash(i, 7, j, 41) > p) continue;
      const id = kinds[Math.floor(hash(i, 8, j, 42) * kinds.length)];
      if (!city.problem({ w: 1, d: 1 }, i, j, 0)) city.place(id, i, j, Math.floor(hash(i, 9, j) * 4));
    }
  for (const [i, j] of [[52, 34], [3, 52], [35, 52]]) if (!city.problem({ w: 2, d: 2 }, i, j, 0)) city.place('rocks', i, j, 0);
}

/** A finished village for recording: Old City around Charminar, HITEC City, the lake and Golconda. */
export function demoCity(city) {
  city.clear();
  const road = (i0, j0, i1, j1, t = ROAD) => {
    for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++)
      for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++) city.setRoad(i, j, t);
  };
  const put = (id, i, j, rot = 0) => { const e = { w: 1, d: 1, ...city.entry(id) }; if (!city.problem(e, i, j, rot)) city.place(id, i, j, rot); };

  // Roads.
  road(0, 26, 55, 26);
  road(28, 1, 29, 25);                      // Tank Bund
  road(27, 27, 27, 55);
  road(9, 0, 9, 25); road(0, 12, 26, 12);   // HITEC City streets
  road(28, 44, 55, 44); road(40, 27, 40, 43);
  // Old City lanes around Charminar.
  road(0, 30, 26, 30, LANE); road(0, 37, 26, 37, LANE); road(0, 48, 26, 48, LANE);
  road(9, 27, 9, 55, LANE); road(16, 27, 16, 55, LANE);

  // Tank Bund.
  for (let j = 2; j < 25; j += 3) put(j % 6 === 2 ? 'statue' : 'lamp', 27, j);
  put('buddha', 40, 14);
  for (const [i, j] of [[31, 3], [33, 3], [30, 25], [33, 26 + 2]]) put('palm', i, j);

  // Old City.
  put('charminar', 11, 32);
  put('mecca', 17, 31);
  for (const [i, j] of [[0, 31], [2, 31], [4, 31], [6, 31], [0, 34], [2, 34], [4, 34], [6, 34], [0, 39], [2, 39], [4, 39], [6, 39],
    [10, 41], [12, 41], [17, 41], [19, 41], [21, 41], [23, 41], [0, 44], [2, 44], [4, 44], [6, 44], [10, 44], [12, 44], [17, 44], [19, 44]])
    put(['house_pink', 'house_yellow', 'house_blue'][(i + j) % 3], i, j);
  for (const i of [10, 12, 14]) put('bangles', i, 38);
  for (const i of [17, 19, 21]) put('xmasstall', i, 38);
  put('biryani', 23, 31); put('irani', 23, 34); put('chai', 8, 38); put('chai', 14, 39);
  put('irani', 0, 41 + 8); put('biryani', 4, 49); put('qutb', 10, 50); put('qutb', 17, 50); put('qutb', 21, 50);
  put('star', 8, 32); put('star', 10, 31); put('star', 15, 31); put('tree', 24, 38);
  put('clocktower', 23, 44);

  // HITEC City and Secunderabad.
  put('cyber', 11, 5);
  for (const [i, j] of [[1, 1], [5, 1], [18, 1], [22, 1], [1, 5], [5, 5], [18, 6], [22, 6]]) put('apartment', i, j);
  put('clocktower', 13, 14); put('cathedral', 18, 14); put('tree', 15, 17);
  for (const [i, j] of [[1, 14], [5, 14], [1, 19], [5, 19], [11, 20], [23, 15], [23, 20]]) put('bungalow', i, j);
  for (const [i, j] of [[16, 14], [22, 14], [16, 20], [10, 14]]) put('star', i, j);

  // South-east: Birla Mandir by the lake, a Christmas plaza, Golconda on its hill.
  put('birla', 31, 28);
  put('tree', 35, 35); put('tree', 37, 38); put('gifts', 34, 37); put('gifts', 37, 36); put('star', 36, 34); put('star', 33, 36);
  for (const i of [30, 32, 34]) put('xmasstall', i, 40);
  for (const [i, j] of [[41, 28], [45, 28], [49, 28], [41, 32], [45, 32], [49, 32]]) put('bungalow', i, j);
  for (const [i, j] of [[41, 37], [45, 37], [49, 37]]) put('apartment', i, j);
  put('golconda', 47, 47);
  put('rocks', 42, 49); put('rocks', 53, 40); put('rocks', 36, 51); put('qutb', 30, 48);
  for (const [i, j] of [[26, 27], [26, 33], [26, 39], [41, 45], [44, 45], [41, 27], [44, 27]]) put('lamp', i, j);
  put('auto', 25, 36); put('auto', 8, 27);
  scatter(city, 0.05);
}
