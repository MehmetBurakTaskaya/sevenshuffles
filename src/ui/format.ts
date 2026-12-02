import type { Method } from '../sim';

export const METHOD_NAME: Record<Method, string> = {
  riffle: 'Riffle',
  overhand: 'Overhand',
  pile: 'Pile dealing',
  faro: 'Perfect faro',
  sloppy: 'Sloppy riffle',
  transpose: 'Random swaps',
  cut: 'Cut only',
};

/** How the deck of a lane is called inside a sentence. */
export const DECK_NAME: Record<Method, string> = {
  riffle: 'riffled deck',
  overhand: 'overhand deck',
  pile: 'pile-dealt deck',
  faro: 'faro deck',
  sloppy: 'sloppily riffled deck',
  transpose: 'swapped deck',
  cut: 'cut deck',
};

const grouped = new Intl.NumberFormat('en-US');

export const count = (x: number) => grouped.format(Math.round(x));
export const fixed = (x: number, digits = 3) => x.toFixed(digits);
export const percent = (x: number, digits = 1) => `${(100 * x).toFixed(digits)}%`;
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${count(n)} ${n === 1 ? one : many}`;

/** A distance to three places, without pretending that 0.9999 is 1. */
export function distance(x: number): string {
  if (x > 0.9995 && x < 1) return '>0.999';
  if (x > 0 && x < 0.0005) return '<0.001';
  return x.toFixed(3);
}

export function pValue(p: number): string {
  if (p < 0.001) return 'p < 0.001';
  return `p = ${p.toFixed(p < 0.1 ? 3 : 2)}`;
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];

/** Rank and suit of a card in a fresh 52-card deck, or null for any other deck size. */
export function face(card: number, cards: number): { rank: string; suit: string } | null {
  if (cards !== 52) return null;
  return { rank: RANKS[card % 13], suit: SUITS[Math.floor(card / 13)] };
}

export function cardName(card: number, cards: number): string {
  const f = face(card, cards);
  const place = `card ${card + 1}`;
  if (!f) return place;
  const rank = { A: 'ace', J: 'jack', Q: 'queen', K: 'king' }[f.rank] ?? f.rank;
  return `${place}, the ${rank} of ${SUIT_NAMES[Math.floor(card / 13)]}`;
}
