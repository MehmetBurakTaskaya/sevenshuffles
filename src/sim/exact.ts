/**
 * Exact results for the Gilbert-Shannon-Reeds riffle, after Bayer and Diaconis (1992).
 * Everything is computed in integers and only turned into a float at the very end: the
 * terms involved differ by more than sixty orders of magnitude for a 52-card deck.
 */

function toNumber(numerator: bigint, denominator: bigint): number {
  const scale = 10n ** 18n;
  return Number((numerator * scale) / denominator) / 1e18;
}

export function factorial(n: number): bigint {
  let f = 1n;
  for (let i = 2n; i <= BigInt(n); i++) f *= i;
  return f;
}

const eulerianCache = new Map<number, bigint[]>();

/**
 * Entry r (1..n) is the number of orders of n cards with exactly r rising sequences.
 * Entry 0 is zero and only keeps the index equal to r.
 */
export function eulerian(n: number): bigint[] {
  const cached = eulerianCache.get(n);
  if (cached) return cached;
  // row[d] counts permutations of m cards with d descents; r = d + 1.
  let row: bigint[] = [1n];
  for (let m = 2; m <= n; m++) {
    const next: bigint[] = new Array(m).fill(0n);
    for (let d = 0; d < m; d++) {
      const stay = d < m - 1 ? BigInt(d + 1) * row[d] : 0n;
      const rise = d > 0 ? BigInt(m - d) * row[d - 1] : 0n;
      next[d] = stay + rise;
    }
    row = next;
  }
  const result = [0n, ...row];
  eulerianCache.set(n, result);
  return result;
}

/**
 * n! times the probability that an a-shuffle produces one particular order with r rising
 * sequences, times a^n: the product (a + n - r)(a + n - r - 1)...(a - r + 1), which is
 * C(a + n - r, n) n!. It is zero when a < r, as it must be.
 */
function weight(n: number, a: bigint, r: number): bigint {
  let product = 1n;
  const top = a + BigInt(n - r);
  for (let i = 0n; i < BigInt(n); i++) product *= top - i;
  return product;
}

/** Total-variation distance from uniform after an a-shuffle of n cards. */
export function aShuffleDistance(n: number, a: bigint): number {
  const counts = eulerian(n);
  const even = a ** BigInt(n);
  let sum = 0n;
  for (let r = 1; r <= n; r++) {
    const diff = weight(n, a, r) - even;
    sum += counts[r] * (diff < 0n ? -diff : diff);
  }
  return toNumber(sum, 2n * even * factorial(n));
}

/** Total-variation distance from uniform after k riffle shuffles of n cards. */
export function riffleDistance(n: number, k: number): number {
  if (n < 2) return 0;
  return aShuffleDistance(n, 2n ** BigInt(k));
}

/** P(r rising sequences) in a uniformly random order of n cards, indexed by r = 0..n. */
export function risingLawUniform(n: number): Float64Array {
  const counts = eulerian(n);
  const total = factorial(n);
  return Float64Array.from(counts, (c) => toNumber(c, total));
}

/** P(r rising sequences) after k riffle shuffles, indexed by r = 0..n. */
export function risingLawRiffle(n: number, k: number): Float64Array {
  const counts = eulerian(n);
  const a = 2n ** BigInt(k);
  const denominator = a ** BigInt(n) * factorial(n);
  return Float64Array.from(counts, (c, r) =>
    r === 0 ? 0 : toNumber(c * weight(n, a, r), denominator),
  );
}

/** Probability of one particular order with r rising sequences after an a-shuffle. */
export function aShuffleProbability(n: number, a: number, r: number): number {
  const big = BigInt(a);
  return toNumber(weight(n, big, r), big ** BigInt(n) * factorial(n));
}

/** Where Bayer and Diaconis put the cutoff for large decks: (3/2) log2 n shuffles. */
export function cutoffShuffles(n: number): number {
  return 1.5 * Math.log2(n);
}

/** The first number of riffle shuffles at which the distance is below the threshold. */
export function shufflesToReach(n: number, threshold: number, limit = 200): number {
  for (let k = 0; k <= limit; k++) if (riffleDistance(n, k) < threshold) return k;
  return Infinity;
}
