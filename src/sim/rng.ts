export interface Rng {
  /** Uniform on [0, 1) with 53 random bits. */
  next(): number;
  /** Uniform integer on [0, 2^32). */
  uint32(): number;
  /** Uniform integer on [0, n). */
  below(n: number): number;
}

function scramble(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * sfc32. Each (seed, stream) pair gives its own sequence. The stream is the number of the
 * deck being shuffled and never the lane, so two lanes set to the same method shuffle the
 * same deck in the same way.
 */
export function createRng(seed: number, stream = 0): Rng {
  let a = scramble(seed >>> 0);
  let b = scramble((stream >>> 0) ^ 0x9e3779b9);
  let c = scramble(a ^ Math.imul(b, 0x27d4eb2f) ^ 0x165667b1);
  let d = 1;
  const uint32 = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) uint32();
  const next = () => (uint32() * 2097152 + (uint32() >>> 11)) / 9007199254740992;
  return {
    next,
    uint32,
    // Rejection keeps the draw exactly uniform; a plain modulo would favour small values.
    below: (n: number) => {
      const limit = 4294967296 - (4294967296 % n);
      let x = uint32();
      while (x >= limit) x = uint32();
      return x % n;
    },
  };
}
