import './styles.css';
import {
  checkpointsFor,
  countingBound,
  createRng,
  cutoffShuffles,
  isDeterministic,
  METHODS,
  orderOf,
  riffleDistance,
  shuffleHistory,
  shufflesToReach,
  type Deck,
  type Method,
  type Summary,
} from './sim';
import { buildControls } from './ui/controls';
import { drawCurve } from './ui/curveview';
import { EnsembleView } from './ui/ensembleview';
import { DECK_NAME, METHOD_NAME, cardName, count, distance, percent, plural } from './ui/format';
import { LaneView, type Meter } from './ui/laneview';
import { Runner } from './ui/runner';
import {
  DEFAULTS,
  PRESETS,
  RATES,
  parseSettings,
  serializeSettings,
  shuffleParams,
  type Settings,
} from './ui/state';
import { cardColours, initTheme, readPalette, type Palette, type Rgb } from './ui/theme';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Decks behind the meters in the lanes. Few enough to be there within a moment. */
const METER_DECKS = 2000;
/** Beyond this many riffles the exact distance is below 1e-20 for any deck size offered. */
const EXACT_LIMIT = 90;

interface Run {
  method: Method;
  rows: Deck[];
  /** For a shuffle without chance: after how many repeats the deck is back in order. */
  period: bigint | null;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let settings: Settings = parseSettings(window.location.search);
let palette: Palette = readPalette();
let colours: Rgb[] = [];
let runs: Run[] = [];
let exact: number[] = [];
let landmarks = { half: 0, twentieth: 0 };
let time = 0;
let playing = false;
let stepTarget: number | null = null;
let shown = -1;
let frame = 0;
let lastTick = 0;
let panelSeen = false;
let panelTimer = 0;
let view = 0;

const lanesRoot = $('lanes');
const lanes = [0, 1, 2].map(
  (index) =>
    new LaneView(
      index,
      (method) => {
        settings.methods[index] = method;
        apply();
      },
      (shuffle) => seek(shuffle),
    ),
);
lanes.forEach((lane) => lanesRoot.append(lane.root));

const ensembleView = new EnsembleView($('heat-grid'), $('stat-table'), $('find-grid'), (card) =>
  pickCard(card),
);

const meterRunner = new Runner(() => {
  shown = -1;
  invalidate();
});
const panelRunner = new Runner(() => {
  renderPanel();
  invalidate();
});

// Playback

const shuffles = () => settings.shuffles;
const whole = () => Math.min(shuffles(), Math.floor(time + 1e-9));

function invalidate(): void {
  if (!frame) frame = requestAnimationFrame(tick);
}

function tick(now: number): void {
  frame = 0;
  // A frame's timestamp can lie slightly before the moment play was pressed.
  const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
  if (stepTarget !== null) {
    time = Math.min(stepTarget, time + dt * 2.5);
    if (time >= stepTarget) stepTarget = null;
  } else if (playing) {
    time += dt * settings.rate;
    if (time >= shuffles()) {
      time = shuffles();
      playing = false;
      renderTransport();
    }
  }
  // Without motion, and when shuffles go by faster than the eye follows, cards jump.
  const slide = !reduced && (stepTarget !== null || settings.rate <= 8);
  const drawn = slide ? time : whole();
  lanes.forEach((lane) => lane.draw(drawn, palette));
  if (whole() !== shown) renderReadouts();
  if (playing || stepTarget !== null) invalidate();
}

function play(): void {
  if (time >= shuffles()) time = 0;
  stepTarget = null;
  playing = true;
  lastTick = performance.now();
  renderTransport();
  invalidate();
}

function pause(): void {
  playing = false;
  renderTransport();
}

function seek(shuffle: number): void {
  pause();
  stepTarget = null;
  time = Math.min(shuffles(), Math.max(0, shuffle));
  invalidate();
}

function step(direction: 1 | -1): void {
  pause();
  if (direction < 0) return seek(Math.ceil(time - 1e-9) - 1);
  if (whole() >= shuffles()) return;
  if (reduced) return seek(whole() + 1);
  stepTarget = whole() + 1;
  time = whole();
  lastTick = performance.now();
  invalidate();
}

// The model behind the page

function exactAt(shuffle: number): number {
  return shuffle < exact.length ? exact[shuffle] : 0;
}

function rebuild(): void {
  const n = settings.cards;
  const params = shuffleParams(settings);
  colours = cardColours(n);
  runs = settings.methods.map((method) => {
    // Stream 0 in every lane: lanes set to the same shuffle show the same deck.
    const rows = shuffleHistory(method, n, shuffles(), createRng(settings.seed, 0), params);
    const period = isDeterministic(method, params) ? orderOf(rows[1]) : null;
    return { method, rows, period };
  });
  exact = [];
  for (let k = 0; k <= Math.min(shuffles(), EXACT_LIMIT); k++) exact.push(riffleDistance(n, k));
  landmarks = { half: shufflesToReach(n, 0.5), twentieth: shufflesToReach(n, 0.05) };
  runs.forEach((run, index) => lanes[index].setRun(run.method, run.rows, colours));
  meterRunner.start({
    n,
    methods: [...settings.methods, 'uniform'],
    params,
    seed: settings.seed,
    decks: METER_DECKS,
    checkpoints: checkpointsFor(shuffles(), 200),
    view: -1,
  });
  shown = -1;
  ensembleView.clear(settings.methods);
  if (panelSeen) {
    window.clearTimeout(panelTimer);
    panelTimer = window.setTimeout(startPanel, 300);
  }
}

function startPanel(): void {
  const checkpoints = checkpointsFor(shuffles(), 40);
  view = checkpoints.length - 1;
  const slider = $<HTMLInputElement>('view');
  slider.max = String(view);
  slider.value = String(view);
  panelRunner.start({
    n: settings.cards,
    methods: [...settings.methods, 'uniform'],
    params: shuffleParams(settings),
    seed: settings.seed,
    decks: settings.decks,
    checkpoints,
    view,
  });
  $('ens-status').textContent = 'Shuffling…';
  $('ens-summary').textContent = '';
}

function nearestIndex(checkpoints: number[], shuffle: number): number {
  let best = 0;
  for (let i = 1; i < checkpoints.length; i++) {
    if (Math.abs(checkpoints[i] - shuffle) < Math.abs(checkpoints[best] - shuffle)) best = i;
  }
  return best;
}

/**
 * Whether a measured distance stands clear of what fair decks give through the same
 * measurement. The fair deck is measured at every checkpoint, and its largest value over
 * all of them, with a margin, is the bar to clear.
 */
function findings(summaries: Summary[], lane: number, index: number) {
  const fair = summaries[3];
  const s = summaries[lane];
  const rising = s.risingDistance[index];
  const position = s.positionDistance[index];
  return {
    rising,
    position,
    risingFound: rising > 1.5 * Math.max(...fair.risingDistance) + 0.005,
    positionFound: position > 1.25 * Math.max(...fair.positionDistance) + 0.005,
    chiFound: s.chiSquareP[index] < 0.001,
  };
}

interface Standing {
  kind: 'exact' | 'fixed' | 'bound' | 'test' | 'none' | 'pending';
  value: number;
}

function standing(lane: number, shuffle: number): Standing {
  const run = runs[lane];
  const n = settings.cards;
  if (shuffle === 0) return { kind: 'exact', value: exact[0] };
  if (run.period !== null) return { kind: 'fixed', value: exact[0] };
  if (run.method === 'riffle') return { kind: 'exact', value: exactAt(shuffle) };
  const counted = countingBound(run.method, n, shuffle, shuffleParams(settings));
  const progress = meterRunner.latest;
  if (!progress || progress.done < Math.min(500, progress.total)) {
    return counted > 0 ? { kind: 'bound', value: counted } : { kind: 'pending', value: 0 };
  }
  const index = nearestIndex(progress.summaries[lane].checkpoints, shuffle);
  const f = findings(progress.summaries, lane, index);
  const value = Math.max(counted, f.risingFound ? f.rising : 0, f.positionFound ? f.position : 0);
  if (value > 0) return { kind: 'bound', value };
  if (f.chiFound) return { kind: 'test', value: Math.max(f.rising, f.position) };
  return { kind: 'none', value: 0 };
}

function meterFor(lane: number, shuffle: number): Meter {
  const s = standing(lane, shuffle);
  const run = runs[lane];
  switch (s.kind) {
    case 'exact':
      return {
        mixed: 1 - s.value,
        word: s.value >= 0.5 ? 'No' : s.value >= 0.05 ? 'Partly' : 'Yes',
        text: `${distance(s.value)} from a fair shuffle, exactly`,
        state: 'exact',
      };
    case 'fixed':
      return {
        mixed: 0,
        word: 'Never',
        text:
          shuffle > 0 && BigInt(shuffle) % run.period! === 0n
            ? 'back in its starting order'
            : `one fixed order, back to the start every ${run.period} shuffles`,
        state: 'fixed',
      };
    case 'bound':
      return {
        mixed: 1 - s.value,
        word: s.value >= 0.5 ? 'No' : 'Not fully',
        text: `at least ${distance(s.value)} from a fair shuffle`,
        state: 'bound',
      };
    case 'test':
      return {
        mixed: 1 - s.value,
        word: 'Not quite',
        text: `the card map of ${count(METER_DECKS)} decks still fails a chi-square test`,
        state: 'bound',
      };
    case 'none':
      return {
        mixed: 1,
        word: 'Cannot tell',
        text: `nothing found in ${count(METER_DECKS)} decks, which is not proof`,
        state: 'none',
      };
    case 'pending':
      return { mixed: 0, word: '', text: 'measuring…', state: 'pending' };
  }
}

function phrase(lane: number, shuffle: number): string {
  const s = standing(lane, shuffle);
  const run = runs[lane];
  const name = DECK_NAME[run.method];
  switch (s.kind) {
    case 'exact':
      return `the ${name} is ${distance(s.value)} from a fair shuffle`;
    case 'fixed':
      return BigInt(shuffle) % run.period! === 0n
        ? `the ${name} is back in its starting order`
        : `the ${name} is in an order that was settled before the first card moved`;
    case 'bound':
      return `the ${name} is at least ${distance(s.value)} away`;
    case 'test':
      return `the ${name} still fails a chi-square test`;
    case 'none':
      return `the ${name} shows nothing in ${count(METER_DECKS)} trial decks`;
    case 'pending':
      return `the ${name} is still being measured`;
  }
}

function renderReadouts(): void {
  const t = whole();
  shown = t;
  const n = settings.cards;
  lanes.forEach((lane, index) => lane.setReadout(t, meterFor(index, t)));
  $('clock').innerHTML = `Shuffle <b>${t}</b> of ${shuffles()}`;
  const slider = $<HTMLInputElement>('timeline');
  slider.max = String(shuffles());
  slider.value = String(t);

  const line = $('verdict-line');
  const detail = $('verdict-detail');
  if (t === 0) {
    line.textContent = `Three decks of ${n} cards, all in the same order.`;
    detail.textContent =
      'Each lane shuffles its own copy, one shuffle at a time. The colour of a card is its place in the fresh deck, so order is a smooth band and a mixed deck is noise.';
    return;
  }
  const parts = [0, 1, 2].map((lane) => phrase(lane, t));
  const sentence = `After ${plural(t, 'shuffle')} ${parts[0]}, ${parts[1]} and ${parts[2]}.`;
  line.textContent = sentence;

  const notes: string[] = [];
  notes.push(
    `For ${n} cards the exact distance of the riffle first drops below 0.5 at shuffle ${landmarks.half} and below 0.05 at shuffle ${landmarks.twentieth}; (3/2) log₂ ${n} is ${cutoffShuffles(n).toFixed(1)}.`,
  );
  const fixedRun = runs.find((run) => run.period !== null);
  if (fixedRun) {
    notes.push(
      `${METHOD_NAME[fixedRun.method]} uses no chance at all here and repeats every ${fixedRun.period} shuffles.`,
    );
  }
  const kinds = [0, 1, 2].map((lane) => standing(lane, t).kind);
  if (kinds.includes('none')) {
    notes.push(
      'Finding nothing is not the same as being fair: the trial decks are only looked at through their rising sequences and the places of single cards.',
    );
  } else if (kinds.includes('bound')) {
    notes.push('“At least” is a floor: only the riffle has an exact figure.');
  }
  detail.textContent = notes.join(' ');
}

function renderTransport(): void {
  const button = $('play');
  button.textContent = playing ? 'Pause' : time >= shuffles() ? 'Replay' : 'Play';
  $('rate').textContent = `${settings.rate}/s`;
}

// The many-decks panel

function renderPanel(): void {
  const progress = panelRunner.latest;
  if (!progress) return;
  const n = settings.cards;
  const params = shuffleParams(settings);
  const checkpoints = progress.summaries[0].checkpoints;
  const at = Math.min(view, checkpoints.length - 1);
  const shuffle = checkpoints[at];
  $('view-label').textContent = `after ${plural(shuffle, 'shuffle')}`;
  $('ens-status').textContent = progress.finished
    ? `${count(progress.total)} decks per shuffle, seed ${settings.seed}.`
    : `${count(progress.done)} of ${count(progress.total)} decks…`;
  if (progress.done === 0 || progress.view !== at) return;

  const found = [0, 1, 2].map((lane) => {
    const f = findings(progress.summaries, lane, at);
    return { rising: f.risingFound, position: f.positionFound };
  });
  ensembleView.update({
    cards: n,
    methods: settings.methods,
    summaries: progress.summaries,
    tables: progress.tables,
    view: at,
    exact: runs.map((run) =>
      shuffle === 0 || run.period !== null
        ? exact[0]
        : run.method === 'riffle'
          ? exactAt(shuffle)
          : null,
    ),
    counting: runs.map((run) => countingBound(run.method, n, shuffle, params)),
    found,
  });
  ensembleView.draw(palette);

  const rates = [0, 1, 2].map(
    (lane) =>
      `${percent(progress.summaries[lane].findRate[at], 1)} of the time in ${settings.methods[lane] === 'overhand' ? 'an' : 'a'} ${DECK_NAME[settings.methods[lane]]}`,
  );
  $('find-summary').textContent =
    `Name any card. A guesser who knows only the method and the number of shuffles, and points at the place where that card turned up most often in the other half of the decks, is right ${rates[0]}, ${rates[1]} and ${rates[2]} after ${plural(shuffle, 'shuffle')}. Pointing blindly is right ${percent(1 / n, 1)} of the time; the same guesser on fair decks scored ${percent(progress.summaries[3].findRate[at], 1)}.`;
  $('find-card-label').textContent = cardName(ensembleView.card, n);

  if (progress.finished) {
    const unseen = [0, 1, 2].filter((lane) => {
      const f = findings(progress.summaries, lane, at);
      const run = runs[lane];
      return (
        run.method !== 'riffle' &&
        run.period === null &&
        !f.risingFound &&
        !f.positionFound &&
        !f.chiFound &&
        shuffle > 0
      );
    });
    const stillCounted = unseen.filter(
      (lane) => countingBound(runs[lane].method, n, shuffle, params) > 0,
    );
    let text: string;
    if (stillCounted.length > 0) {
      const lane = stillCounted[0];
      text = `${METHOD_NAME[runs[lane].method]} is the case to remember: after ${plural(shuffle, 'shuffle')} none of the measurements on ${count(progress.total)} decks can tell it from a fair shuffle, and yet it has reached so few of the possible orders that it is at least ${distance(countingBound(runs[lane].method, n, shuffle, params))} away from one.`;
    } else if (unseen.length > 0) {
      text = `After ${plural(shuffle, 'shuffle')} nothing here tells ${unseen.map((lane) => METHOD_NAME[runs[lane].method].toLowerCase()).join(' or ')} from a fair shuffle. That is a statement about these measurements and ${count(progress.total)} decks, not about the shuffle.`;
    } else {
      text = `After ${plural(shuffle, 'shuffle')} every lane is still told apart from a fair shuffle by at least one row of the table.`;
    }
    $('ens-summary').textContent = text;
  }
  renderCurve();
}

function renderCurve(): void {
  const n = settings.cards;
  const params = shuffleParams(settings);
  const progress = panelRunner.latest;
  const ready = progress !== null && progress.done > 0;
  const fair = ready ? progress.summaries[3] : null;
  drawCurve(
    $<HTMLCanvasElement>('curve-canvas'),
    {
      cards: n,
      shuffles: shuffles(),
      exact,
      cutoff: cutoffShuffles(n),
      lanes: runs.map((run, lane) => {
        if (!ready) return { checkpoints: [], floor: [] };
        const s = progress.summaries[lane];
        return {
          checkpoints: s.checkpoints,
          floor: s.checkpoints.map((k, i) =>
            Math.max(
              countingBound(run.method, n, k, params),
              s.risingDistance[i],
              s.positionDistance[i],
            ),
          ),
        };
      }),
      noise: fair ? Math.max(...fair.risingDistance, ...fair.positionDistance) : 0,
      current: whole(),
    },
    palette,
  );
  const values: string[] = [];
  for (let k = 1; k < exact.length && values.length < 8; k++) {
    if (exact[k] > 0.9995) continue;
    values.push(`${exact[k].toFixed(3)} after ${k}`);
    if (exact[k] < 0.02) break;
  }
  $('curve-summary').textContent =
    values.length > 0
      ? `Exact distance for ${n} cards: ${values.join(', ')}. Each further shuffle halves it.`
      : `With ${plural(shuffles(), 'shuffle')} of ${n} cards the riffle has not left 1.000 yet.`;
}

function pickCard(card: number): void {
  ensembleView.card = Math.min(settings.cards - 1, Math.max(0, card));
  const slider = $<HTMLInputElement>('find-card');
  slider.max = String(settings.cards - 1);
  slider.value = String(ensembleView.card);
  $('find-card-label').textContent = cardName(ensembleView.card, settings.cards);
  ensembleView.draw(palette);
}

// Settings

const syncControls = buildControls($<HTMLFormElement>('settings'), (key, value) => {
  settings = { ...settings, [key]: value };
  apply();
});

function apply(restart = true): void {
  window.history.replaceState(null, '', window.location.pathname + serializeSettings(settings));
  syncControls(settings);
  $<HTMLInputElement>('seed').value = String(settings.seed);
  $<HTMLSelectElement>('decks').value = String(settings.decks);
  pickCard(ensembleView.card);
  rebuild();
  if (restart) {
    stepTarget = null;
    // Without motion the page shows the finished run; otherwise it starts over and plays.
    time = reduced ? shuffles() : 0;
    playing = !reduced;
    lastTick = performance.now();
  }
  time = Math.min(time, shuffles());
  renderTransport();
  renderCurve();
  redrawAll();
}

function redrawAll(): void {
  shown = -1;
  ensembleView.draw(palette);
  renderCurve();
  invalidate();
}

$('play').addEventListener('click', () => (playing ? pause() : play()));
$('back').addEventListener('click', () => step(-1));
$('forward').addEventListener('click', () => step(1));
$('restart').addEventListener('click', () => {
  seek(0);
  if (!reduced) play();
});
$('finish').addEventListener('click', () => seek(shuffles()));
$('timeline').addEventListener('input', (event) =>
  seek(Number((event.target as HTMLInputElement).value)),
);

function changeRate(direction: 1 | -1): void {
  const index = RATES.indexOf(settings.rate) + direction;
  if (index < 0 || index >= RATES.length) return;
  settings.rate = RATES[index];
  window.history.replaceState(null, '', window.location.pathname + serializeSettings(settings));
  renderTransport();
}
$('slower').addEventListener('click', () => changeRate(-1));
$('faster').addEventListener('click', () => changeRate(1));

$('seed').addEventListener('change', (event) => {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  settings.seed = Math.min(999999, Math.max(0, Math.round(value)));
  apply();
});
function reseed(): void {
  settings.seed = Math.floor(Math.random() * 1000000);
  apply();
}
$('reseed').addEventListener('click', reseed);

document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
  button.addEventListener('click', () => {
    const preset = PRESETS.find((p) => p.id === button.dataset.preset);
    if (!preset) return;
    settings = {
      ...DEFAULTS,
      methods: [...DEFAULTS.methods],
      seed: settings.seed,
      decks: settings.decks,
      ...preset.change,
    };
    if (preset.change.methods) settings.methods = [...preset.change.methods];
    apply();
  });
});

$('reset').addEventListener('click', () => {
  settings = { ...DEFAULTS, methods: [...DEFAULTS.methods] };
  apply();
});

$('copy-link').addEventListener('click', async () => {
  const button = $('copy-link');
  try {
    await navigator.clipboard.writeText(window.location.href);
    button.textContent = 'Link copied';
  } catch {
    button.textContent = 'Copy it from the address bar';
  }
  window.setTimeout(() => (button.textContent = 'Copy link to this setup'), 1800);
});

$('decks').addEventListener('change', (event) => {
  settings.decks = Number((event.target as HTMLSelectElement).value);
  window.history.replaceState(null, '', window.location.pathname + serializeSettings(settings));
  startPanel();
});
$('ens-run').addEventListener('click', () => {
  panelSeen = true;
  startPanel();
});
$('view').addEventListener('input', (event) => {
  view = Number((event.target as HTMLInputElement).value);
  const checkpoints = panelRunner.job?.checkpoints ?? [];
  if (checkpoints.length > 0) {
    $('view-label').textContent = `after ${plural(checkpoints[view], 'shuffle')}`;
  }
  panelRunner.view(view);
});
$('find-card').addEventListener('input', (event) =>
  pickCard(Number((event.target as HTMLInputElement).value)),
);

// The analysis only starts once somebody scrolls down to it.
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    panelSeen = true;
    startPanel();
  },
  { rootMargin: '200px' },
).observe($('ensemble'));

const dialog = $<HTMLDialogElement>('shortcuts');
$('shortcuts-open').addEventListener('click', () => dialog.showModal());

const toggleTheme = initTheme(() => {
  palette = readPalette();
  $('theme-label').textContent = palette.dark ? 'Light' : 'Dark';
  redrawAll();
});
$('theme-toggle').addEventListener('click', toggleTheme);

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement;
  if (target.matches('input[type="number"], select, textarea') || dialog.open) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === ' ' && target.matches('button, input')) return;
  const cycle = (lane: number) => {
    const next = (METHODS.indexOf(settings.methods[lane]) + 1) % METHODS.length;
    settings.methods[lane] = METHODS[next];
    apply();
  };
  const actions: Record<string, () => void> = {
    ' ': () => (playing ? pause() : play()),
    '.': () => step(1),
    ',': () => step(-1),
    r: () => $('restart').click(),
    s: () => seek(shuffles()),
    '[': () => changeRate(-1),
    ']': () => changeRate(1),
    n: reseed,
    m: () => $('ens-run').click(),
    t: toggleTheme,
    '?': () => dialog.showModal(),
    '1': () => cycle(0),
    '2': () => cycle(1),
    '3': () => cycle(2),
  };
  const action = actions[key];
  if (!action) return;
  event.preventDefault();
  action();
});

new ResizeObserver(() => redrawAll()).observe(lanesRoot);
new ResizeObserver(() => redrawAll()).observe($('heat-grid'));

// On a phone the settings start folded away; beside the stage they are always open.
const wide = window.matchMedia('(min-width: 62rem)');
const details = $<HTMLDetailsElement>('settings-details');
const fold = () => (details.open = wide.matches);
wide.addEventListener('change', fold);
fold();

apply();
void document.fonts.ready.then(redrawAll);
