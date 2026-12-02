import type { AnyMethod, ShuffleParams } from './shuffles';

function log2Factorial(n: number): number {
  let sum = 0;
  for (let i = 2; i <= n; i++) sum += Math.log2(i);
  return sum;
}

/** log2 of an upper bound on the number of different results one shuffle can have. */
export function log2Outcomes(method: AnyMethod, n: number, params: ShuffleParams): number {
  switch (method) {
    case 'riffle':
    case 'sloppy':
      // A cut and an interleaving: one bit per card says which hand it fell from.
      return n;
    case 'overhand':
      return n - 1;
    case 'pile':
      return params.randomPickup ? log2Factorial(Math.min(params.piles, n)) : 0;
    case 'faro':
      return 0;
    case 'transpose':
      return Math.log2((n * (n - 1)) / 2 + 1);
    case 'cut':
      return Math.log2(Math.max(1, n - 1));
    case 'uniform':
      return log2Factorial(n);
  }
}

/**
 * A floor on the total-variation distance from uniform that needs no simulation: t shuffles
 * with at most M results each reach at most M^t of the n! orders, and a distribution that
 * sits on a share s of the orders is at least 1 - s away from uniform.
 */
export function countingBound(
  method: AnyMethod,
  n: number,
  shuffles: number,
  params: ShuffleParams,
): number {
  if (method === 'uniform') return 0;
  let reach = shuffles * log2Outcomes(method, n, params);
  // However often it is cut, a deck only ever shows its n rotations.
  if (method === 'cut') reach = Math.min(reach, Math.log2(n));
  const gap = reach - log2Factorial(n);
  return gap >= 0 ? 0 : 1 - 2 ** gap;
}
