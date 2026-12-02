import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  METHODS,
  createRng,
  freshDeck,
  neighboursKept,
  orderOf,
  risingSequences,
  shuffleHistory,
  shuffleInto,
  type AnyMethod,
  type Deck,
  type ShuffleParams,
} from '../src/sim';

const ALL: AnyMethod[] = [...METHODS, 'uniform'];

function once(method: AnyMethod, deck: Deck, seed: number, params: ShuffleParams = DEFAULT_PARAMS) {
  const out = new Uint8Array(deck.length);
  shuffleInto(method, deck, out, createRng(seed), params);
  return out;
}

function isPermutation(deck: Deck): boolean {
  const seen = new Uint8Array(deck.length);
  for (const card of deck) {
    if (card >= deck.length || seen[card]) return false;
    seen[card] = 1;
  }
  return true;
}

describe('every shuffle', () => {
  it('returns each card exactly once, for every method and deck size', () => {
    for (const method of ALL) {
      for (const n of [2, 3, 7, 10, 51, 52, 53, 104]) {
        for (const packetLaw of ['geometric', 'uniform'] as const) {
          for (const randomPickup of [false, true]) {
            const params = { ...DEFAULT_PARAMS, packetLaw, randomPickup, piles: 1 + (n % 9) };
            const rows = shuffleHistory(method, n, 25, createRng(n * 7 + 1), params);
            for (const row of rows) expect(isPermutation(row)).toBe(true);
          }
        }
      }
    }
  });

  it('is the same for the same seed and differs for another', () => {
    for (const method of ALL) {
      const a = shuffleHistory(method, 52, 30, createRng(11), DEFAULT_PARAMS);
      const b = shuffleHistory(method, 52, 30, createRng(11), DEFAULT_PARAMS);
      expect(b).toEqual(a);
      if (method === 'faro' || method === 'pile') continue;
      const c = shuffleHistory(method, 52, 30, createRng(12), DEFAULT_PARAMS);
      expect(c[30]).not.toEqual(a[30]);
    }
  });

  it('does not let a longer run change the early shuffles', () => {
    const short = shuffleHistory('riffle', 52, 5, createRng(3), DEFAULT_PARAMS);
    const long = shuffleHistory('riffle', 52, 50, createRng(3), DEFAULT_PARAMS);
    expect(long.slice(0, 6)).toEqual(short);
  });
});

describe('riffle', () => {
  it('has at most 2^k rising sequences after k shuffles', () => {
    for (let seed = 0; seed < 300; seed++) {
      const rows = shuffleHistory('riffle', 52, 6, createRng(seed), DEFAULT_PARAMS);
      for (let k = 0; k <= 6; k++) {
        expect(risingSequences(rows[k])).toBeLessThanOrEqual(Math.min(52, 2 ** k));
      }
    }
  });

  it('keeps both halves in their original order', () => {
    for (let seed = 0; seed < 200; seed++) {
      const deck = once('riffle', freshDeck(52), seed);
      expect(risingSequences(deck)).toBeLessThanOrEqual(2);
      const sloppy = once('sloppy', freshDeck(52), seed, { ...DEFAULT_PARAMS, sloppiness: 0.8 });
      expect(risingSequences(sloppy)).toBeLessThanOrEqual(2);
    }
  });

  it('cuts binomially: the mean cut is n/2 and its variance n/4', () => {
    let sum = 0;
    let squares = 0;
    const runs = 20000;
    for (let seed = 0; seed < runs; seed++) {
      const deck = once('riffle', freshDeck(52), seed);
      // The second packet starts at the first card that is not card 0, 1, 2, ... in order.
      let cut = 52;
      for (let card = 1; card < 52; card++) {
        if (deck.indexOf(card) < deck.indexOf(card - 1)) cut = card;
      }
      sum += cut;
      squares += cut * cut;
    }
    const mean = sum / runs;
    // A riffle that happens to leave the deck untouched reads as a cut of 52, which is rare
    // enough (53 orders in 2^52) not to matter here.
    expect(mean).toBeCloseTo(26, 0);
    expect(squares / runs - mean * mean).toBeGreaterThan(12);
    expect(squares / runs - mean * mean).toBeLessThan(14);
  });

  it('is the plain riffle when the sloppiness is zero', () => {
    const params = { ...DEFAULT_PARAMS, sloppiness: 0 };
    expect(once('sloppy', freshDeck(52), 5, params)).toEqual(once('riffle', freshDeck(52), 5));
  });

  it('leaves longer clumps when it is sloppy', () => {
    let clean = 0;
    let sloppy = 0;
    for (let seed = 0; seed < 2000; seed++) {
      clean += neighboursKept(once('riffle', freshDeck(52), seed));
      sloppy += neighboursKept(once('sloppy', freshDeck(52), seed));
    }
    // A fair riffle keeps about half of the neighbours; stickiness 0.5 about three quarters.
    expect(clean / 2000 / 51).toBeGreaterThan(0.47);
    expect(clean / 2000 / 51).toBeLessThan(0.53);
    expect(sloppy).toBeGreaterThan(clean * 1.3);
  });
});

describe('faro', () => {
  it('brings 52 cards back after 8 out-shuffles and not before', () => {
    const rows = shuffleHistory('faro', 52, 8, createRng(1), DEFAULT_PARAMS);
    for (let k = 1; k < 8; k++) expect(rows[k]).not.toEqual(rows[0]);
    expect(rows[8]).toEqual(rows[0]);
    expect(orderOf(rows[1])).toBe(8n);
  });

  it('keeps the top and bottom cards of an even deck in place', () => {
    const deck = once('faro', freshDeck(52), 1);
    expect([deck[0], deck[1], deck[2], deck[51]]).toEqual([0, 26, 1, 51]);
  });

  it('has the order of 2 modulo n - 1 for an even deck', () => {
    for (const n of [4, 8, 10, 20, 52, 64, 104]) {
      let order = 1;
      for (let x = 2 % (n - 1); x !== 1; x = (x * 2) % (n - 1)) order++;
      expect(orderOf(once('faro', freshDeck(n), 1))).toBe(BigInt(order));
    }
  });
});

describe('overhand', () => {
  it('reverses the deck when every packet is a single card', () => {
    const deck = once('overhand', freshDeck(20), 1, { ...DEFAULT_PARAMS, packetMean: 1 });
    expect(Array.from(deck)).toEqual(Array.from({ length: 20 }, (_, i) => 19 - i));
  });

  it('reverses the order of the packets and nothing inside them', () => {
    for (const packetLaw of ['geometric', 'uniform'] as const) {
      for (let seed = 0; seed < 200; seed++) {
        const deck = once('overhand', freshDeck(52), seed, { ...DEFAULT_PARAMS, packetLaw });
        // Reading up from the bottom, each packet starts where the previous one ended.
        let expected = 0;
        let end = 52;
        while (end > 0) {
          let start = end - 1;
          while (start > 0 && deck[start - 1] === deck[start] - 1) start--;
          expect(deck[start]).toBe(expected);
          expected = deck[end - 1] + 1;
          end = start;
        }
        expect(expected).toBe(52);
      }
    }
  });

  it('makes packets of the chosen mean size', () => {
    for (const packetLaw of ['geometric', 'uniform'] as const) {
      let packets = 0;
      const runs = 4000;
      for (let seed = 0; seed < runs; seed++) {
        const deck = once('overhand', freshDeck(104), seed, { ...DEFAULT_PARAMS, packetLaw });
        packets += 104 - neighboursKept(deck);
      }
      // 104 cards in packets of mean 5; the last packet is cut short, hence the slack.
      expect(104 / (packets / runs)).toBeGreaterThan(4.6);
      expect(104 / (packets / runs)).toBeLessThan(5.2);
    }
  });
});

describe('pile dealing', () => {
  it('is one fixed rearrangement when the piles are picked up in order', () => {
    const a = once('pile', freshDeck(52), 1);
    const b = once('pile', freshDeck(52), 999);
    expect(b).toEqual(a);
    // Six piles: the first pile holds cards 0, 6, ..., 48, dealt face down, so 48 is on top.
    expect(Array.from(a.slice(0, 9))).toEqual([48, 42, 36, 30, 24, 18, 12, 6, 0]);
  });

  it('returns to the start after as many shuffles as the order of that rearrangement', () => {
    const order = Number(orderOf(once('pile', freshDeck(52), 1)));
    const rows = shuffleHistory('pile', 52, order, createRng(1), DEFAULT_PARAMS);
    expect(rows[order]).toEqual(rows[0]);
    for (let t = 1; t < order; t++) expect(rows[t]).not.toEqual(rows[0]);
  });

  it('can only reach k! orders in one shuffle with a random pick-up', () => {
    const seen = new Set<string>();
    const params = { ...DEFAULT_PARAMS, piles: 3, randomPickup: true };
    for (let seed = 0; seed < 500; seed++)
      seen.add(once('pile', freshDeck(52), seed, params).join());
    expect(seen.size).toBe(6);
  });
});

describe('cut and transposition', () => {
  it('a cut only rotates the deck', () => {
    for (let seed = 0; seed < 100; seed++) {
      const rows = shuffleHistory('cut', 52, 20, createRng(seed), DEFAULT_PARAMS);
      const deck = rows[20];
      for (let i = 0; i < 52; i++) expect(deck[(i + 1) % 52]).toBe((deck[i] + 1) % 52);
      expect(rows[1]).not.toEqual(rows[0]);
    }
  });

  it('a random transposition moves two cards or none', () => {
    let untouched = 0;
    for (let seed = 0; seed < 5200; seed++) {
      const deck = once('transpose', freshDeck(52), seed);
      let moved = 0;
      for (let i = 0; i < 52; i++) if (deck[i] !== i) moved++;
      expect(moved === 0 || moved === 2).toBe(true);
      if (moved === 0) untouched++;
    }
    // The two picks coincide once in 52 times.
    expect(untouched).toBeGreaterThan(60);
    expect(untouched).toBeLessThan(145);
  });
});

describe('rising sequences and neighbours', () => {
  it('counts the extremes', () => {
    expect(risingSequences(freshDeck(52))).toBe(1);
    expect(risingSequences(freshDeck(52).reverse())).toBe(52);
    expect(risingSequences(Uint8Array.from([2, 0, 3, 1]))).toBe(2);
    expect(neighboursKept(freshDeck(52))).toBe(51);
    expect(neighboursKept(freshDeck(52).reverse())).toBe(0);
  });
});
