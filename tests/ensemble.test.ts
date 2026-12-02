import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  checkpointsFor,
  chiSquareTail,
  riffleDistance,
  runEnsemble,
  summarise,
  tableAt,
  totalVariation,
  type AnyMethod,
} from '../src/sim';

function run(method: AnyMethod, decks: number, checkpoints: number[], n = 52, seed = 1992) {
  return runEnsemble({ method, n, params: DEFAULT_PARAMS, seed, checkpoints }, decks);
}

describe('helpers', () => {
  it('chooses checkpoints that include both ends', () => {
    expect(checkpointsFor(5)).toEqual([0, 1, 2, 3, 4, 5]);
    const long = checkpointsFor(1000);
    expect(long[0]).toBe(0);
    expect(long.at(-1)).toBe(1000);
    expect(long.length).toBeLessThanOrEqual(41);
  });

  it('approximates the chi-square tail', () => {
    expect(chiSquareTail(18.307, 10)).toBeCloseTo(0.05, 2);
    expect(chiSquareTail(124.342, 100)).toBeCloseTo(0.05, 2);
    expect(chiSquareTail(2601, 2601)).toBeCloseTo(0.5, 1);
    expect(totalVariation([1, 0], [0.5, 0.5])).toBe(0.5);
  });
});

describe('many decks', () => {
  it('gives the same counts for the same seed', () => {
    const a = summarise(run('overhand', 300, [0, 3, 9]));
    const b = summarise(run('overhand', 300, [0, 3, 9]));
    expect(b).toEqual(a);
  });

  it('puts every card in one place and every place under one card', () => {
    const ensemble = run('riffle', 500, [0, 4]);
    const table = tableAt(ensemble, 1);
    for (let i = 0; i < 52; i++) {
      let row = 0;
      let column = 0;
      for (let j = 0; j < 52; j++) {
        row += table[i * 52 + j];
        column += table[j * 52 + i];
      }
      expect(row).toBe(500);
      expect(column).toBe(500);
    }
  });

  it('sees nothing wrong with fair decks', () => {
    // 30 independent batches: the scaled chi-square should average (n - 1)^2 = 2601.
    let chi = 0;
    let find = 0;
    let rising = 0;
    let neighbours = 0;
    const batches = 30;
    for (let seed = 0; seed < batches; seed++) {
      const s = summarise(run('uniform', 2000, [1], 52, seed));
      chi += s.chiSquare[0];
      find += s.findRate[0];
      rising += s.meanRising[0];
      neighbours += s.neighbourShare[0];
    }
    // Standard deviation of the mean of 30: sqrt(2 * 2601 / 30) = 13.
    expect(Math.abs(chi / batches - 2601)).toBeLessThan(45);
    expect(find / batches).toBeCloseTo(1 / 52, 3);
    expect(rising / batches).toBeCloseTo(26.5, 1);
    expect(neighbours / batches).toBeCloseTo(1 / 52, 3);
  });

  it('recovers the exact riffle distance from the rising sequences alone', () => {
    const s = summarise(run('riffle', 40000, [5, 6, 7, 8]));
    [5, 6, 7, 8].forEach((k, i) => {
      expect(Math.abs(s.risingDistance[i] - riffleDistance(52, k))).toBeLessThan(0.02);
    });
  });

  it('never claims more distance from single cards than the riffle really has', () => {
    const s = summarise(run('riffle', 20000, [4, 5, 6]));
    [4, 5, 6].forEach((k, i) => {
      expect(s.positionDistance[i]).toBeLessThan(riffleDistance(52, k));
    });
    // Five riffles: the deck is 0.92 from random and the single cards barely show it.
    expect(s.positionDistance[1]).toBeLessThan(0.25);
  });

  it('finds every card after pile dealing in a fixed pattern', () => {
    const s = summarise(run('pile', 200, [0, 1, 7, 50]));
    expect(s.findRate).toEqual([1, 1, 1, 1]);
    expect(s.positionDistance.every((d) => Math.abs(d - (1 - 1 / 52)) < 1e-12)).toBe(true);
    expect(s.chiSquareP.every((p) => p < 1e-12)).toBe(true);
  });

  it('ranks the default three after ten shuffles', () => {
    const riffle = summarise(run('riffle', 4000, [10]));
    const overhand = summarise(run('overhand', 4000, [10]));
    expect(overhand.neighbourShare[0]).toBeGreaterThan(5 * riffle.neighbourShare[0]);
    expect(overhand.findRate[0]).toBeGreaterThan(1.5 * riffle.findRate[0]);
    expect(overhand.chiSquareP[0]).toBeLessThan(1e-6);
  });
});
