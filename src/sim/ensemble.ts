import { risingLawUniform } from './exact';
import { createRng } from './rng';
import { freshDeck, shuffleInto, type AnyMethod, type ShuffleParams } from './shuffles';
import { chiSquareTail, neighboursKept, risingSequences } from './stats';

/**
 * Many decks, shuffled by one method, counted at a list of shuffle numbers.
 *
 * None of this measures the distance from a fair shuffle. Each figure looks at the deck
 * through one keyhole (where single cards are, how many rising sequences there are), and a
 * shuffle can look fair through every keyhole here and still be far from fair. The figures
 * can show that a shuffle is not random. They cannot show that it is.
 */
export interface EnsembleSetup {
  method: AnyMethod;
  n: number;
  params: ShuffleParams;
  seed: number;
  /** Shuffle counts at which the decks are counted, increasing. */
  checkpoints: number[];
}

export interface Ensemble {
  setup: EnsembleSetup;
  decks: number;
  /**
   * Position counts, [half][checkpoint][card][position]. Decks alternate between the two
   * halves, so that a guess learned from one half can be tested on the other.
   */
  where: [Uint32Array, Uint32Array];
  /** Decks with r rising sequences, [checkpoint][r]. */
  rising: Uint32Array;
  neighbours: Float64Array;
}

/** At most `limit` + 1 shuffle counts from 0 to `shuffles`, evenly spaced, both ends included. */
export function checkpointsFor(shuffles: number, limit = 40): number[] {
  const stride = Math.max(1, Math.ceil(shuffles / limit));
  const list: number[] = [];
  for (let t = 0; t < shuffles; t += stride) list.push(t);
  list.push(shuffles);
  return list;
}

export function createEnsemble(setup: EnsembleSetup): Ensemble {
  const cells = setup.checkpoints.length * setup.n * setup.n;
  return {
    setup,
    decks: 0,
    where: [new Uint32Array(cells), new Uint32Array(cells)],
    rising: new Uint32Array(setup.checkpoints.length * (setup.n + 1)),
    neighbours: new Float64Array(setup.checkpoints.length),
  };
}

const scratch = new Uint8Array(256);

/** Shuffles deck number `index` from fresh and adds it to the counts. */
export function addDeck(ensemble: Ensemble, index: number): void {
  const { method, n, params, seed, checkpoints } = ensemble.setup;
  // Stream 0 belongs to the deck shown in the lanes.
  const rng = createRng(seed, index + 1);
  let deck = freshDeck(n);
  let spare = new Uint8Array(n);
  const counts = ensemble.where[index & 1];
  let done = 0;
  for (let c = 0; c < checkpoints.length; c++) {
    for (; done < checkpoints[c]; done++) {
      shuffleInto(method, deck, spare, rng, params);
      const t = deck;
      deck = spare;
      spare = t;
    }
    if (method === 'uniform') {
      // The yardstick is a fair deck at every count, including before the first shuffle.
      shuffleInto(method, deck, spare, rng, params);
      const t = deck;
      deck = spare;
      spare = t;
    }
    const base = c * n * n;
    for (let position = 0; position < n; position++) counts[base + deck[position] * n + position]++;
    ensemble.rising[c * (n + 1) + risingSequences(deck, scratch)]++;
    ensemble.neighbours[c] += neighboursKept(deck);
  }
  ensemble.decks++;
}

export interface Summary {
  decks: number;
  checkpoints: number[];
  /** Mean number of rising sequences. A fair deck averages (n + 1) / 2. */
  meanRising: number[];
  /** Share of the n - 1 original neighbours still together. A fair deck keeps 1 / n of them. */
  neighbourShare: number[];
  /**
   * Total-variation distance between the observed number of rising sequences and its exact
   * law in a fair deck. A lower bound on the true distance, plus sampling noise.
   */
  risingDistance: number[];
  /**
   * Largest total-variation distance between where one card is found and the flat
   * distribution, over all cards. Also a lower bound, plus sampling noise.
   */
  positionDistance: number[];
  /** Chi-square of the whole card-by-position table, scaled to (n - 1)^2 degrees of freedom. */
  chiSquare: number[];
  chiSquareP: number[];
  /**
   * How often a guesser finds a named card when pointing at the position where that card
   * turned up most often in the other half of the decks. A fair deck gives 1 / n.
   */
  findRate: number[];
}

export function summarise(ensemble: Ensemble): Summary {
  const { n, checkpoints } = ensemble.setup;
  const decks = ensemble.decks;
  const fair = risingLawUniform(n);
  const [first, second] = ensemble.where;
  const summary: Summary = {
    decks,
    checkpoints,
    meanRising: [],
    neighbourShare: [],
    risingDistance: [],
    positionDistance: [],
    chiSquare: [],
    chiSquareP: [],
    findRate: [],
  };
  if (decks === 0) return summary;
  const expected = decks / n;
  const df = (n - 1) * (n - 1);
  const firstDecks = Math.ceil(decks / 2);
  const secondDecks = decks - firstDecks;
  for (let c = 0; c < checkpoints.length; c++) {
    let mean = 0;
    let distance = 0;
    for (let r = 0; r <= n; r++) {
      const share = ensemble.rising[c * (n + 1) + r] / decks;
      mean += r * share;
      distance += Math.abs(share - fair[r]);
    }
    summary.meanRising.push(mean);
    summary.risingDistance.push(distance / 2);
    summary.neighbourShare.push(n > 1 ? ensemble.neighbours[c] / decks / (n - 1) : 0);

    const base = c * n * n;
    let chi = 0;
    let worst = 0;
    let hits = 0;
    let tried = 0;
    for (let card = 0; card < n; card++) {
      const row = base + card * n;
      let off = 0;
      let bestA = 0;
      let bestB = 0;
      for (let position = 0; position < n; position++) {
        const a = first[row + position];
        const b = second[row + position];
        const diff = a + b - expected;
        chi += diff * diff;
        off += Math.abs(diff);
        if (a > first[row + bestA]) bestA = position;
        if (b > second[row + bestB]) bestB = position;
      }
      worst = Math.max(worst, off / decks / 2);
      // Each half is tested with the guess learned from the other.
      hits += second[row + bestA] + first[row + bestB];
      tried += secondDecks + firstDecks;
    }
    // The rows and columns of the table are tied together (every deck puts one card in each
    // place), which makes the plain sum n / (n - 1) times a chi-square with (n - 1)^2
    // degrees of freedom. The factor is checked against fair decks in the tests.
    const scaled = ((chi / expected) * (n - 1)) / n;
    summary.chiSquare.push(scaled);
    summary.chiSquareP.push(chiSquareTail(scaled, df));
    summary.positionDistance.push(worst);
    summary.findRate.push(secondDecks > 0 ? hits / tried : 0);
  }
  return summary;
}

/** Position counts of both halves together at one checkpoint, [card][position]. */
export function tableAt(ensemble: Ensemble, checkpoint: number): Uint32Array {
  const size = ensemble.setup.n * ensemble.setup.n;
  const table = new Uint32Array(size);
  const base = checkpoint * size;
  for (let i = 0; i < size; i++)
    table[i] = ensemble.where[0][base + i] + ensemble.where[1][base + i];
  return table;
}

export function runEnsemble(setup: EnsembleSetup, decks: number): Ensemble {
  const ensemble = createEnsemble(setup);
  for (let i = 0; i < decks; i++) addDeck(ensemble, i);
  return ensemble;
}
