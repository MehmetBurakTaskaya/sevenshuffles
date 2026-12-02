import type { Deck } from './shuffles';

/**
 * Rising sequences: the deck splits into maximal runs of cards k, k+1, k+2, ... that are
 * met in that order when reading from the top. A fresh deck has one, a reversed deck n.
 */
export function risingSequences(deck: Deck, scratch?: Uint8Array): number {
  const n = deck.length;
  const where = scratch ?? new Uint8Array(n);
  for (let i = 0; i < n; i++) where[deck[i]] = i;
  let count = n > 0 ? 1 : 0;
  for (let card = 1; card < n; card++) if (where[card] < where[card - 1]) count++;
  return count;
}

/** Pairs that were neighbours in the fresh deck and still lie together, in the same order. */
export function neighboursKept(deck: Deck): number {
  let kept = 0;
  for (let i = 1; i < deck.length; i++) if (deck[i] === deck[i - 1] + 1) kept++;
  return kept;
}

/** Half the L1 distance between two distributions on the same set. */
export function totalVariation(p: ArrayLike<number>, q: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i]);
  return sum / 2;
}

/** Complementary error function, Abramowitz and Stegun 7.1.26 (absolute error below 2e-7). */
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    t *
    (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const value = poly * Math.exp(-z * z);
  return x >= 0 ? value : 2 - value;
}

/**
 * P(chi-square with df degrees of freedom > x), by the Wilson-Hilferty cube-root
 * approximation. Good to about three decimals for df of 3 or more, which is all it is used for.
 */
export function chiSquareTail(x: number, df: number): number {
  if (x <= 0) return 1;
  const spread = 2 / (9 * df);
  const z = (Math.cbrt(x / df) - (1 - spread)) / Math.sqrt(spread);
  return 0.5 * erfc(z / Math.SQRT2);
}

function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** How many times a fixed rearrangement must be repeated before the deck is back in order. */
export function orderOf(perm: Deck): bigint {
  const n = perm.length;
  const seen = new Uint8Array(n);
  let order = 1n;
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    let length = 0n;
    for (let j = i; !seen[j]; j = perm[j]) {
      seen[j] = 1;
      length++;
    }
    order = (order * length) / gcd(order, length);
  }
  return order;
}
