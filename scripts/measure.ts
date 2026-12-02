/**
 * Prints the figures quoted in the README.
 * Usage: npm run measure -- [decks per method]
 */
import {
  DEFAULT_PARAMS,
  countingBound,
  createRng,
  cutoffShuffles,
  freshDeck,
  orderOf,
  riffleDistance,
  runEnsemble,
  shuffleInto,
  shufflesToReach,
  summarise,
  type AnyMethod,
  type ShuffleParams,
  type Summary,
} from '../src/sim';

const decks = Number(process.argv[2] ?? 20000);
const SEED = 1992;
const N = 52;

const title = (text: string) => console.log(`\n${text}\n${'-'.repeat(text.length)}`);
const f = (x: number, digits = 3) => x.toFixed(digits);
const pad = (text: string | number, width: number) => String(text).padStart(width);

function many(method: AnyMethod, checkpoints: number[], params: ShuffleParams = DEFAULT_PARAMS) {
  return summarise(runEnsemble({ method, n: N, params, seed: SEED, checkpoints }, decks));
}

function table(label: string, s: Summary, exact?: (k: number) => number) {
  console.log(`\n${label}`);
  console.log(
    'shuffles  rising  neighbours  dist(rising)  dist(card)  chi2/df   find' +
      (exact ? '   exact' : ''),
  );
  s.checkpoints.forEach((k, i) => {
    console.log(
      pad(k, 8) +
        pad(f(s.meanRising[i], 2), 8) +
        pad(`${f(100 * s.neighbourShare[i], 1)}%`, 12) +
        pad(f(s.risingDistance[i]), 14) +
        pad(f(s.positionDistance[i]), 12) +
        pad(f(s.chiSquare[i] / (N - 1) ** 2, 2), 9) +
        pad(`${f(100 * s.findRate[i], 2)}%`, 8) +
        (exact ? pad(f(exact(k)), 8) : ''),
    );
  });
}

title('1. Riffle shuffle of 52 cards: exact distance from uniform');
console.log('shuffles  distance');
for (let k = 1; k <= 14; k++) console.log(pad(k, 8) + pad(f(riffleDistance(N, k), 4), 10));
console.log(`(3/2) log2 52 = ${f(cutoffShuffles(N), 2)}`);
for (const level of [0.5, 0.25, 0.1, 0.05, 0.01]) {
  console.log(`first below ${level}: ${shufflesToReach(N, level)} shuffles`);
}
console.log('other deck sizes, first below 0.5 / below 0.05 / (3/2) log2 n:');
for (const n of [13, 26, 52, 104]) {
  console.log(
    pad(n, 6) +
      pad(shufflesToReach(n, 0.5), 5) +
      pad(shufflesToReach(n, 0.05), 5) +
      pad(f(cutoffShuffles(n), 2), 7),
  );
}

title(`2. ${decks} decks per method, seed ${SEED}; a fair deck first, as the yardstick`);
table('fair deck (Fisher-Yates)', many('uniform', [1, 2, 3, 4]));
table('riffle', many('riffle', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]), (k) => riffleDistance(N, k));
table(
  'overhand, geometric packets of mean 5',
  many('overhand', [1, 7, 12, 25, 50, 100, 150, 200, 300, 400]),
);
table(
  'overhand, uniform packets of mean 5',
  many('overhand', [7, 12, 50, 100, 200, 400], { ...DEFAULT_PARAMS, packetLaw: 'uniform' }),
);
table('sloppy riffle, stickiness 0.5', many('sloppy', [5, 7, 8, 10, 12, 14, 16, 20, 24]));
table('pile dealing, 6 piles, fixed pick-up', many('pile', [1, 7, 12]));
table(
  'pile dealing, 6 piles, random pick-up',
  many('pile', [1, 2, 3, 4, 5, 6, 7, 8, 12, 20], { ...DEFAULT_PARAMS, randomPickup: true }),
);
table('random transpositions', many('transpose', [12, 50, 100, 150, 200, 250, 300, 400]));
table('cut only', many('cut', [1, 12, 100]));

title('3. Shuffles that are a fixed rearrangement');
function once(method: AnyMethod, n: number, params: ShuffleParams) {
  const out = new Uint8Array(n);
  shuffleInto(method, freshDeck(n), out, createRng(1), params);
  return out;
}
console.log(
  `perfect out-faro, 52 cards: back in order after ${orderOf(once('faro', 52, DEFAULT_PARAMS))}`,
);
for (const piles of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
  const order = orderOf(once('pile', 52, { ...DEFAULT_PARAMS, piles }));
  console.log(`${piles} piles, fixed pick-up: back in order after ${order}`);
}

title('4. Floors from counting the orders a shuffle can reach, 52 cards');
const random = { ...DEFAULT_PARAMS, randomPickup: true };
for (const k of [6, 12, 22, 23, 24]) {
  console.log(
    `6 piles, random pick-up, ${k} shuffles: at least ${f(countingBound('pile', N, k, random), 4)}`,
  );
}
for (const k of [4, 5]) {
  console.log(
    `riffle, ${k} shuffles: at least ${f(countingBound('riffle', N, k, DEFAULT_PARAMS), 6)}`,
  );
}
for (const k of [21, 22]) {
  console.log(
    `random swaps, ${k}: at least ${f(countingBound('transpose', N, k, DEFAULT_PARAMS), 4)}`,
  );
}
