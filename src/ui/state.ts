import { DEFAULT_PARAMS, MAX_CARDS, METHODS, type Method, type PacketLaw } from '../sim';

export interface Settings {
  cards: number;
  shuffles: number;
  methods: [Method, Method, Method];
  sloppiness: number;
  packetMean: number;
  packetLaw: PacketLaw;
  piles: number;
  randomPickup: boolean;
  seed: number;
  /** Decks per method in the analysis panel. */
  decks: number;
  /** Shuffles per second during playback. */
  rate: number;
}

export const RATES = [0.5, 1, 2, 4, 8, 16, 32, 64];
export const DECK_COUNTS = [2000, 10000, 40000];
/** The shuffle counts the slider stops at: every one up to 30, then wider steps. */
export const SHUFFLE_STOPS = [
  ...Array.from({ length: 30 }, (_, i) => i + 1),
  35,
  40,
  50,
  60,
  80,
  100,
  150,
  200,
  300,
  400,
  600,
  800,
  1000,
];
export const MAX_SHUFFLES = 1000;
export const MIN_CARDS = 4;

export const DEFAULTS: Settings = {
  cards: 52,
  shuffles: 12,
  methods: ['riffle', 'overhand', 'pile'],
  sloppiness: DEFAULT_PARAMS.sloppiness,
  packetMean: DEFAULT_PARAMS.packetMean,
  packetLaw: DEFAULT_PARAMS.packetLaw,
  piles: DEFAULT_PARAMS.piles,
  randomPickup: DEFAULT_PARAMS.randomPickup,
  seed: 1992,
  decks: 10000,
  rate: 1,
};

export interface Preset {
  id: string;
  label: string;
  change: Partial<Settings>;
}

export const PRESETS: Preset[] = [
  { id: 'default', label: 'Riffle, overhand, piles', change: {} },
  {
    id: 'faro',
    label: 'Eight perfect faros',
    change: { methods: ['faro', 'riffle', 'cut'], shuffles: 8 },
  },
  {
    id: 'sloppy',
    label: 'A riffle with clumps',
    change: { methods: ['riffle', 'sloppy', 'overhand'], shuffles: 24 },
  },
  {
    id: 'pickup',
    label: 'Piles picked up at random',
    change: { methods: ['pile', 'riffle', 'overhand'], randomPickup: true, shuffles: 12 },
  },
  {
    id: 'patience',
    label: 'Give overhand 150 shuffles',
    change: { methods: ['overhand', 'transpose', 'riffle'], shuffles: 150, rate: 16 },
  },
  {
    id: 'small',
    label: 'A hand of thirteen',
    change: { cards: 13, shuffles: 8 },
  },
  {
    id: 'double',
    label: 'Two decks together',
    change: { cards: 104, shuffles: 16 },
  },
];

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

function number(query: URLSearchParams, key: string, fallback: number, lo: number, hi: number) {
  const raw = query.get(key);
  if (raw === null || raw.trim() === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? clamp(value, lo, hi) : fallback;
}

function nearest(value: number, options: number[]): number {
  return options.reduce((best, x) => (Math.abs(x - value) < Math.abs(best - value) ? x : best));
}

export function parseSettings(search: string): Settings {
  const query = new URLSearchParams(search);
  const methods = (query.get('m') ?? '')
    .split('-')
    .filter((m): m is Method => (METHODS as readonly string[]).includes(m));
  return {
    cards: Math.round(number(query, 'n', DEFAULTS.cards, MIN_CARDS, MAX_CARDS)),
    shuffles: nearest(number(query, 'k', DEFAULTS.shuffles, 1, MAX_SHUFFLES), SHUFFLE_STOPS),
    methods: methods.length === 3 ? (methods as [Method, Method, Method]) : [...DEFAULTS.methods],
    sloppiness: Math.round(number(query, 'slop', DEFAULTS.sloppiness, 0, 0.9) * 20) / 20,
    packetMean: Math.round(number(query, 'packet', DEFAULTS.packetMean, 1, 13) * 2) / 2,
    packetLaw: query.get('law') === 'uniform' ? 'uniform' : 'geometric',
    piles: Math.round(number(query, 'piles', DEFAULTS.piles, 2, 13)),
    randomPickup: query.get('pickup') === 'random',
    seed: Math.round(number(query, 'seed', DEFAULTS.seed, 0, 999999)),
    decks: nearest(number(query, 'decks', DEFAULTS.decks, 1, 1e6), DECK_COUNTS),
    rate: nearest(number(query, 'rate', DEFAULTS.rate, 0.1, 100), RATES),
  };
}

/** Only what differs from the defaults goes into the address, so a plain link stays plain. */
export function serializeSettings(s: Settings): string {
  const query = new URLSearchParams();
  if (s.cards !== DEFAULTS.cards) query.set('n', String(s.cards));
  if (s.shuffles !== DEFAULTS.shuffles) query.set('k', String(s.shuffles));
  if (s.methods.join('-') !== DEFAULTS.methods.join('-')) query.set('m', s.methods.join('-'));
  if (s.sloppiness !== DEFAULTS.sloppiness) query.set('slop', String(s.sloppiness));
  if (s.packetMean !== DEFAULTS.packetMean) query.set('packet', String(s.packetMean));
  if (s.packetLaw !== DEFAULTS.packetLaw) query.set('law', s.packetLaw);
  if (s.piles !== DEFAULTS.piles) query.set('piles', String(s.piles));
  if (s.randomPickup) query.set('pickup', 'random');
  if (s.seed !== DEFAULTS.seed) query.set('seed', String(s.seed));
  if (s.decks !== DEFAULTS.decks) query.set('decks', String(s.decks));
  if (s.rate !== DEFAULTS.rate) query.set('rate', String(s.rate));
  const text = query.toString();
  return text ? `?${text}` : '';
}

export function shuffleParams(s: Settings) {
  return {
    sloppiness: s.sloppiness,
    packetMean: s.packetMean,
    packetLaw: s.packetLaw,
    piles: s.piles,
    randomPickup: s.randomPickup,
  };
}
