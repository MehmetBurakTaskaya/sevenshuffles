import type { Rng } from './rng';

/** deck[position] = the card's place in the unshuffled deck. Position 0 is the top. */
export type Deck = Uint8Array<ArrayBuffer>;

export const METHODS = [
  'riffle',
  'overhand',
  'pile',
  'faro',
  'sloppy',
  'transpose',
  'cut',
] as const;
export type Method = (typeof METHODS)[number];

/** `uniform` is a fresh fair deck every time. It is the yardstick, not a way to shuffle. */
export type AnyMethod = Method | 'uniform';

export type PacketLaw = 'geometric' | 'uniform';

export interface ShuffleParams {
  /** Chance that the next card of a sloppy riffle falls from the same hand as the last. */
  sloppiness: number;
  /** Mean number of cards the thumb slides off in one overhand throw. */
  packetMean: number;
  packetLaw: PacketLaw;
  piles: number;
  /** Stack the piles in a random order instead of left to right. */
  randomPickup: boolean;
}

export const DEFAULT_PARAMS: ShuffleParams = {
  sloppiness: 0.5,
  packetMean: 5,
  packetLaw: 'geometric',
  piles: 6,
  randomPickup: false,
};

export const MAX_CARDS = 104;

export function freshDeck(n: number): Deck {
  const deck = new Uint8Array(n);
  for (let i = 0; i < n; i++) deck[i] = i;
  return deck;
}

/** Binomial(n, 1/2), one coin per card. */
function fairCut(n: number, rng: Rng): number {
  let heads = 0;
  let left = n;
  while (left > 0) {
    const take = Math.min(32, left);
    let bits = rng.uint32();
    if (take < 32) bits &= (1 << take) - 1;
    bits -= (bits >>> 1) & 0x55555555;
    bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
    heads += (Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
    left -= take;
  }
  return heads;
}

/**
 * Gilbert-Shannon-Reeds riffle. The cut is binomial, and a card falls from a hand with
 * probability proportional to the cards that hand still holds. `sticky` is the sloppy
 * variant: with that probability the next card follows the last one out of the same hand.
 */
function riffle(src: Deck, dst: Deck, rng: Rng, sticky: number): void {
  const n = src.length;
  const cut = fairCut(n, rng);
  let i = 0;
  let j = cut;
  let lastLeft = false;
  for (let out = 0; out < n; out++) {
    const a = cut - i;
    const b = n - j;
    let left: boolean;
    if (a === 0) left = false;
    else if (b === 0) left = true;
    else if (sticky > 0 && out > 0 && rng.next() < sticky) left = lastLeft;
    else left = rng.next() * (a + b) < a;
    dst[out] = left ? src[i++] : src[j++];
    lastLeft = left;
  }
}

/**
 * The riffle run backwards: every card gets a fair bit, and the cards marked 0 are pulled
 * out, in order, and put on top. It reaches the inverse of a permutation exactly as often
 * as the forward riffle reaches the permutation itself.
 */
export function inverseRiffle(src: Deck, dst: Deck, rng: Rng): void {
  const n = src.length;
  const bits = new Uint8Array(n);
  let out = 0;
  for (let i = 0; i < n; i++) {
    bits[i] = rng.uint32() & 1;
    if (bits[i] === 0) dst[out++] = src[i];
  }
  for (let i = 0; i < n; i++) if (bits[i] === 1) dst[out++] = src[i];
}

/** Perfect out-shuffle: the top card stays on top. An odd deck gives the top half the extra card. */
function faro(src: Deck, dst: Deck): void {
  const n = src.length;
  const half = (n + 1) >> 1;
  for (let i = 0; i < half; i++) dst[2 * i] = src[i];
  for (let i = half; i < n; i++) dst[2 * (i - half) + 1] = src[i];
}

/**
 * Overhand: packets are slid off the top and dropped onto each other, so the packets end
 * up in reverse order while the cards inside each packet keep theirs.
 */
function overhand(src: Deck, dst: Deck, rng: Rng, mean: number, law: PacketLaw): void {
  const n = src.length;
  let start = 0;
  let write = n;
  const p = 1 / Math.max(1, mean);
  const widest = Math.max(1, Math.round(2 * mean - 1));
  while (start < n) {
    let size = 1;
    if (law === 'geometric') {
      // Pemantle's model: every gap between two cards is a cut with probability p.
      while (start + size < n && rng.next() >= p) size++;
    } else {
      size = Math.min(n - start, 1 + rng.below(widest));
    }
    write -= size;
    dst.set(src.subarray(start, start + size), write);
    start += size;
  }
}

/**
 * Pile dealing: cards go one at a time onto k piles in rotation, which reverses each pile,
 * and the piles are then stacked.
 */
function pile(src: Deck, dst: Deck, rng: Rng, piles: number, randomPickup: boolean): void {
  const n = src.length;
  const k = Math.max(1, Math.min(piles, n));
  const order = new Uint8Array(k);
  for (let p = 0; p < k; p++) order[p] = p;
  if (randomPickup) {
    for (let p = k - 1; p > 0; p--) {
      const q = rng.below(p + 1);
      const t = order[p];
      order[p] = order[q];
      order[q] = t;
    }
  }
  let out = 0;
  for (let slot = 0; slot < k; slot++) {
    const p = order[slot];
    const last = p + k * Math.floor((n - 1 - p) / k);
    for (let i = last; i >= 0; i -= k) dst[out++] = src[i];
  }
}

function transpose(src: Deck, dst: Deck, rng: Rng): void {
  dst.set(src);
  const i = rng.below(src.length);
  const j = rng.below(src.length);
  dst[i] = src[j];
  dst[j] = src[i];
}

function cut(src: Deck, dst: Deck, rng: Rng): void {
  const n = src.length;
  const at = n > 1 ? 1 + rng.below(n - 1) : 0;
  dst.set(src.subarray(at), 0);
  dst.set(src.subarray(0, at), n - at);
}

/** Fisher-Yates. The source order is irrelevant; it only supplies the cards. */
function uniform(src: Deck, dst: Deck, rng: Rng): void {
  dst.set(src);
  for (let i = dst.length - 1; i > 0; i--) {
    const j = rng.below(i + 1);
    const t = dst[i];
    dst[i] = dst[j];
    dst[j] = t;
  }
}

/** One shuffle of `src` written to `dst`. The two must be different arrays of one length. */
export function shuffleInto(
  method: AnyMethod,
  src: Deck,
  dst: Deck,
  rng: Rng,
  params: ShuffleParams,
): void {
  switch (method) {
    case 'riffle':
      return riffle(src, dst, rng, 0);
    case 'sloppy':
      return riffle(src, dst, rng, params.sloppiness);
    case 'overhand':
      return overhand(src, dst, rng, params.packetMean, params.packetLaw);
    case 'pile':
      return pile(src, dst, rng, params.piles, params.randomPickup);
    case 'faro':
      return faro(src, dst);
    case 'transpose':
      return transpose(src, dst, rng);
    case 'cut':
      return cut(src, dst, rng);
    case 'uniform':
      return uniform(src, dst, rng);
  }
}

/** True if the method uses no randomness with these settings, so the result is one fixed order. */
export function isDeterministic(method: AnyMethod, params: ShuffleParams): boolean {
  return method === 'faro' || (method === 'pile' && !params.randomPickup);
}

/**
 * The whole run of one deck: row t is the deck after t shuffles, row 0 the fresh deck.
 * The generator is consumed in order, so the first rows do not depend on how many follow.
 */
export function shuffleHistory(
  method: AnyMethod,
  n: number,
  shuffles: number,
  rng: Rng,
  params: ShuffleParams,
): Deck[] {
  const rows: Deck[] = [freshDeck(n)];
  for (let t = 1; t <= shuffles; t++) {
    const next = new Uint8Array(n);
    shuffleInto(method, rows[t - 1], next, rng, params);
    rows.push(next);
  }
  return rows;
}
