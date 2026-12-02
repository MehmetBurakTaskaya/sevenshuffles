import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  aShuffleDistance,
  aShuffleProbability,
  countingBound,
  createRng,
  cutoffShuffles,
  eulerian,
  factorial,
  freshDeck,
  inverseRiffle,
  riffleDistance,
  risingLawRiffle,
  risingLawUniform,
  risingSequences,
  shuffleInto,
  shufflesToReach,
} from '../src/sim';

// Bayer and Diaconis (1992), Table 1: 52 cards, 1 to 10 shuffles.
const PUBLISHED = [1.0, 1.0, 1.0, 1.0, 0.924, 0.614, 0.334, 0.167, 0.085, 0.043];

describe('Eulerian numbers', () => {
  it('match the small cases', () => {
    expect(eulerian(1)).toEqual([0n, 1n]);
    expect(eulerian(4)).toEqual([0n, 1n, 11n, 11n, 1n]);
    expect(eulerian(6)).toEqual([0n, 1n, 57n, 302n, 302n, 57n, 1n]);
  });

  it('sum to n! and are symmetric', () => {
    for (const n of [5, 10, 52, 104]) {
      const row = eulerian(n);
      expect(row.reduce((a, b) => a + b)).toBe(factorial(n));
      for (let r = 1; r <= n; r++) expect(row[r]).toBe(row[n + 1 - r]);
    }
  });
});

describe('distance of the riffle shuffle from uniform', () => {
  it('reproduces the published table for 52 cards', () => {
    PUBLISHED.forEach((value, i) => {
      expect(riffleDistance(52, i + 1).toFixed(3)).toBe(value.toFixed(3));
    });
  });

  it('starts at 1 - 1/n!, never rises and goes to zero', () => {
    expect(riffleDistance(4, 0)).toBeCloseTo(1 - 1 / 24, 12);
    let previous = 1;
    for (let k = 0; k <= 40; k++) {
      const d = riffleDistance(52, k);
      expect(d).toBeLessThanOrEqual(previous);
      previous = d;
    }
    expect(previous).toBeLessThan(1e-9);
  });

  it('agrees with a direct sum over all 24 orders of four cards', () => {
    // One riffle of 4 cards: C(6 - r, 4) / 16 per order, with 1, 11, 11, 1 orders for r = 1..4.
    const p = [5 / 16, 1 / 16, 0, 0];
    const counts = [1, 11, 11, 1];
    let sum = 0;
    for (let i = 0; i < 4; i++) sum += counts[i] * Math.abs(p[i] - 1 / 24);
    expect(riffleDistance(4, 1)).toBeCloseTo(sum / 2, 12);
    expect(aShuffleProbability(4, 2, 1)).toBeCloseTo(5 / 16, 12);
    expect(aShuffleProbability(4, 2, 2)).toBeCloseTo(1 / 16, 12);
  });

  it('treats two riffles as one 4-shuffle', () => {
    expect(aShuffleDistance(52, 4n)).toBe(riffleDistance(52, 2));
  });

  it('gives rising-sequence laws that sum to one', () => {
    for (const k of [1, 5, 7, 12]) {
      expect(risingLawRiffle(52, k).reduce((a, b) => a + b)).toBeCloseTo(1, 12);
    }
    expect(risingLawUniform(52).reduce((a, b) => a + b)).toBeCloseTo(1, 12);
  });

  it('is the distance between the rising-sequence laws, which lose nothing', () => {
    const fair = risingLawUniform(52);
    for (const k of [5, 7, 9]) {
      const law = risingLawRiffle(52, k);
      let sum = 0;
      for (let r = 0; r <= 52; r++) sum += Math.abs(law[r] - fair[r]);
      expect(sum / 2).toBeCloseTo(riffleDistance(52, k), 10);
    }
  });

  it('puts the cutoff of a 52-card deck between 8 and 9 shuffles', () => {
    expect(cutoffShuffles(52)).toBeCloseTo(8.55, 2);
    expect(shufflesToReach(52, 0.5)).toBe(7);
  });
});

function permutationsOf(n: number): number[][] {
  if (n === 0) return [[]];
  return permutationsOf(n - 1).flatMap((rest) =>
    Array.from({ length: n }, (_, at) => [...rest.slice(0, at), n - 1, ...rest.slice(at)]),
  );
}

describe('the simulated riffle against the formula', () => {
  const n = 5;
  const orders = permutationsOf(n);

  function frequencies(shuffles: number, runs: number, shuffle: (seed: number) => Uint8Array) {
    const counts = new Map<string, number>();
    for (let seed = 0; seed < runs; seed++) {
      const key = shuffle(seed).join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let chi = 0;
    let cells = 0;
    for (const order of orders) {
      const r = risingSequences(Uint8Array.from(order));
      const expected = runs * aShuffleProbability(n, 2 ** shuffles, r);
      const seen = counts.get(order.join()) ?? 0;
      if (expected === 0) {
        expect(seen).toBe(0);
        continue;
      }
      chi += (seen - expected) ** 2 / expected;
      cells++;
    }
    return { chi, cells };
  }

  it('reaches each order of five cards as often as Bayer and Diaconis say', () => {
    for (const shuffles of [1, 2, 3]) {
      const { chi, cells } = frequencies(shuffles, 60000, (seed) => {
        let deck = freshDeck(n);
        let spare = new Uint8Array(n);
        const rng = createRng(seed, shuffles);
        for (let k = 0; k < shuffles; k++) {
          shuffleInto('riffle', deck, spare, rng, DEFAULT_PARAMS);
          [deck, spare] = [spare, deck];
        }
        return deck;
      });
      // Mean cells - 1, standard deviation sqrt(2 (cells - 1)); six of those is a loose bound.
      expect(chi).toBeLessThan(cells - 1 + 6 * Math.sqrt(2 * (cells - 1)));
    }
  });

  it('is matched by the inverse shuffle run backwards', () => {
    const { chi, cells } = frequencies(2, 60000, (seed) => {
      let deck = freshDeck(n);
      let spare = new Uint8Array(n);
      const rng = createRng(seed, 77);
      for (let k = 0; k < 2; k++) {
        inverseRiffle(deck, spare, rng);
        [deck, spare] = [spare, deck];
      }
      const inverse = new Uint8Array(n);
      deck.forEach((card, position) => (inverse[card] = position));
      return inverse;
    });
    expect(chi).toBeLessThan(cells - 1 + 6 * Math.sqrt(2 * (cells - 1)));
  });

  it('is matched exactly by listing every way to run the inverse shuffle', () => {
    // Every card gets a digit below a; cards are pulled out digit by digit, order kept.
    for (const a of [2, 3, 4]) {
      const counts = new Map<string, number>();
      const total = a ** n;
      for (let code = 0; code < total; code++) {
        const digits = Array.from({ length: n }, (_, i) => Math.floor(code / a ** i) % a);
        const pulled = Array.from({ length: n }, (_, i) => i).sort(
          (x, y) => digits[x] - digits[y] || x - y,
        );
        const inverse = new Array<number>(n);
        pulled.forEach((card, position) => (inverse[card] = position));
        counts.set(inverse.join(), (counts.get(inverse.join()) ?? 0) + 1);
      }
      for (const order of orders) {
        const r = risingSequences(Uint8Array.from(order));
        expect((counts.get(order.join()) ?? 0) / total).toBeCloseTo(
          aShuffleProbability(n, a, r),
          12,
        );
      }
    }
  });
});

describe('the counting bound', () => {
  it('never exceeds the exact riffle distance', () => {
    for (let k = 0; k <= 12; k++) {
      expect(countingBound('riffle', 52, k, DEFAULT_PARAMS)).toBeLessThanOrEqual(
        riffleDistance(52, k) + 1e-12,
      );
    }
    expect(countingBound('riffle', 52, 4, DEFAULT_PARAMS)).toBeGreaterThan(0.9999);
    expect(countingBound('riffle', 52, 5, DEFAULT_PARAMS)).toBe(0);
  });

  it('keeps a randomly stacked pile shuffle away from uniform for 23 shuffles of six piles', () => {
    // 720^t orders at most, against 52! of them.
    const params = { ...DEFAULT_PARAMS, randomPickup: true };
    expect(countingBound('pile', 52, 23, params)).toBeGreaterThan(0.99);
    expect(countingBound('pile', 52, 24, params)).toBe(0);
  });

  it('never lets go of fixed patterns and cuts', () => {
    expect(countingBound('faro', 52, 1000, DEFAULT_PARAMS)).toBe(1);
    expect(countingBound('pile', 52, 1000, DEFAULT_PARAMS)).toBe(1);
    expect(countingBound('cut', 52, 1000, DEFAULT_PARAMS)).toBe(1);
    expect(countingBound('cut', 4, 1000, DEFAULT_PARAMS)).toBeCloseTo(1 - 4 / 24, 12);
  });
});
