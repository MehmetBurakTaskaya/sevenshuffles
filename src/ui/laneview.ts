import { METHODS, neighboursKept, type Deck, type Method } from '../sim';
import { METHOD_NAME, face } from './format';
import { css, fitCanvas, withAlpha, type Palette, type Rgb } from './theme';

export interface Meter {
  /** How much of the bar is filled: 1 is a fair deck. */
  mixed: number;
  word: string;
  text: string;
  state: 'exact' | 'bound' | 'none' | 'pending' | 'fixed';
}

const NICE_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const ease = (x: number) => x * x * (3 - 2 * x);

export class LaneView {
  readonly root: HTMLElement;
  private readonly select: HTMLSelectElement;
  private readonly facts: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly fill: HTMLElement;
  private readonly word: HTMLElement;
  private readonly text: HTMLElement;
  private rows: Deck[] = [];
  private colours: Rgb[] = [];
  private tape: HTMLCanvasElement | null = null;
  private where = new Uint8Array(0);
  private whereNext = new Uint8Array(0);
  private layout = { gutter: 0, card: 0, tapeTop: 0, tapeHeight: 0 };

  constructor(
    index: number,
    onMethod: (method: Method) => void,
    onSeek: (shuffle: number) => void,
  ) {
    this.root = document.createElement('article');
    this.root.className = 'lane';
    this.root.innerHTML = `
      <div class="lane-head">
        <span class="lane-number" aria-hidden="true">${index + 1}</span>
        <label class="lane-pick">
          <span class="visually-hidden">Shuffle used in lane ${index + 1}</span>
          <select>${METHODS.map((m) => `<option value="${m}">${METHOD_NAME[m]}</option>`).join('')}</select>
        </label>
        <p class="lane-facts"></p>
      </div>
      <canvas class="lane-canvas" role="img"></canvas>
      <div class="meter">
        <span class="meter-label">Mixed yet?</span>
        <span class="meter-track"><span class="meter-fill"></span></span>
        <strong class="meter-word"></strong>
        <span class="meter-text"></span>
      </div>`;
    this.select = this.root.querySelector('select')!;
    this.facts = this.root.querySelector('.lane-facts')!;
    this.canvas = this.root.querySelector('canvas')!;
    this.fill = this.root.querySelector('.meter-fill')!;
    this.word = this.root.querySelector('.meter-word')!;
    this.text = this.root.querySelector('.meter-text')!;
    this.root.style.setProperty('--lane', `var(--lane-${index + 1})`);
    this.select.addEventListener('change', () => onMethod(this.select.value as Method));
    this.canvas.addEventListener('click', (event) => {
      const { tapeTop, tapeHeight } = this.layout;
      const y = event.clientY - this.canvas.getBoundingClientRect().top - tapeTop;
      if (y < 0 || y > tapeHeight || this.rows.length < 2) return;
      onSeek(Math.min(this.rows.length - 1, Math.floor((y / tapeHeight) * this.rows.length)));
    });
  }

  setRun(method: Method, rows: Deck[], colours: Rgb[]): void {
    this.select.value = method;
    this.rows = rows;
    this.colours = colours;
    const n = rows[0].length;
    this.where = new Uint8Array(n);
    this.whereNext = new Uint8Array(n);
    // The whole run as a bitmap, one pixel per card and one row per shuffle.
    const tape = document.createElement('canvas');
    tape.width = n;
    tape.height = rows.length;
    const ctx = tape.getContext('2d')!;
    const image = ctx.createImageData(n, rows.length);
    rows.forEach((row, t) => {
      for (let p = 0; p < n; p++) {
        const [r, g, b] = colours[row[p]];
        image.data.set([r, g, b, 255], 4 * (t * n + p));
      }
    });
    ctx.putImageData(image, 0, 0);
    this.tape = tape;
  }

  setReadout(shuffle: number, meter: Meter): void {
    const deck = this.rows[shuffle];
    if (!deck) return;
    const n = deck.length;
    let rising = 1;
    for (let i = 0; i < n; i++) this.where[deck[i]] = i;
    for (let card = 1; card < n; card++) if (this.where[card] < this.where[card - 1]) rising++;
    const kept = neighboursKept(deck);
    this.facts.innerHTML =
      `<span><b>${rising}</b> rising ${rising === 1 ? 'sequence' : 'sequences'}</span>` +
      `<span><b>${kept}</b> of ${n - 1} neighbours still together</span>`;
    this.fill.style.width = `${(100 * Math.min(1, Math.max(0, meter.mixed))).toFixed(1)}%`;
    this.fill.dataset.state = meter.state;
    this.word.textContent = meter.word;
    this.text.textContent = meter.text;
    this.canvas.setAttribute(
      'aria-label',
      `${METHOD_NAME[this.select.value as Method]}, after ${shuffle} shuffles: ${rising} rising sequences, ${kept} of ${n - 1} neighbours still together.`,
    );
  }

  /** `time` counts shuffles; its fractional part is how far the next one has got. */
  draw(time: number, palette: Palette): void {
    const rows = this.rows;
    if (rows.length === 0 || !this.tape) return;
    const n = rows[0].length;
    const last = rows.length - 1;
    const width = this.canvas.clientWidth;
    if (width === 0) return;

    const gutter = width < 520 ? 24 : 32;
    const card = (width - gutter - 2) / n;
    const stripHeight = Math.min(62, Math.max(34, card * 3.4));
    const lift = Math.min(12, stripHeight * 0.22);
    const top = lift + 2;
    const tickY = top + stripHeight + lift + 3;
    const tapeTop = tickY + 9;
    const rowHeight = Math.min(10, Math.max(240 / rows.length, 1));
    const tapeHeight = Math.min(240, Math.max(rows.length * rowHeight, 48));
    const height = Math.ceil(tapeTop + tapeHeight + 4);
    this.layout = { gutter, card, tapeTop, tapeHeight };

    const ctx = fitCanvas(this.canvas, width, height);
    ctx.clearRect(0, 0, width, height);

    const from = Math.min(last, Math.floor(time));
    const fraction = from === last ? 0 : time - from;
    const moving = fraction > 0;
    const deck = rows[from];
    const gap = card >= 6 ? 1 : 0;
    const radius = Math.min(3, card / 3);
    const labelled = n === 52 && card >= 15;

    const drawCard = (which: number, x: number, y: number) => {
      const colour = this.colours[which];
      ctx.fillStyle = css(colour);
      ctx.beginPath();
      ctx.roundRect(x, y, card - gap, stripHeight, radius);
      ctx.fill();
      if (!labelled) return;
      const f = face(which, n)!;
      // The ramp runs from dark to light, so the lettering has to switch sides half way.
      ctx.fillStyle = which < n * 0.42 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(12, 16, 14, 0.85)';
      ctx.font = `600 10px ${palette.fontSans}`;
      ctx.textAlign = 'center';
      ctx.fillText(f.rank, x + (card - gap) / 2, y + 13);
      ctx.fillText(f.suit, x + (card - gap) / 2, y + 25);
    };

    if (!moving) {
      for (let p = 0; p < n; p++) drawCard(deck[p], gutter + p * card, top);
    } else {
      const next = rows[from + 1];
      for (let p = 0; p < n; p++) {
        this.where[deck[p]] = p;
        this.whereNext[next[p]] = p;
      }
      // The slide takes the first two thirds of the interval; the rest is a look at the result.
      const s = ease(Math.min(1, fraction / 0.66));
      const arc = Math.sin(Math.PI * s) * lift;
      // Cards on their way up the deck pass below the strip and are drawn first, so the
      // ones going down the deck cross over them.
      for (const upward of [true, false]) {
        for (let which = 0; which < n; which++) {
          const a = this.where[which];
          const b = this.whereNext[which];
          if (b < a !== upward) continue;
          const x = gutter + (a + (b - a) * s) * card;
          drawCard(which, x, top + (b === a ? 0 : upward ? arc : -arc));
        }
      }
    }

    // Marks under pairs that were neighbours in the fresh deck and still are.
    const settled = moving && fraction > 0.66 ? rows[from + 1] : moving ? null : deck;
    if (settled) {
      ctx.strokeStyle = withAlpha(palette.ink, 0.7);
      ctx.lineWidth = card >= 6 ? 2 : 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let p = 0; p + 1 < n; p++) {
        if (settled[p + 1] !== settled[p] + 1) continue;
        ctx.moveTo(gutter + (p + 0.5) * card, tickY);
        ctx.lineTo(gutter + (p + 1.5) * card - gap, tickY);
      }
      ctx.stroke();
    }

    const scale = tapeHeight / rows.length;
    const shown = from + 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.tape, 0, 0, n, shown, gutter, tapeTop, n * card, shown * scale);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(gutter + 0.5, tapeTop + 0.5, n * card - 1, tapeHeight - 1);

    const spacing = NICE_STEPS.find((step) => step * scale >= 16) ?? 1000;
    ctx.fillStyle = palette.muted;
    ctx.font = `500 10px ${palette.fontSans}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let t = 0; t <= last; t += spacing) {
      if (t === from) continue;
      ctx.fillText(String(t), gutter - 8, tapeTop + (t + 0.5) * scale);
    }
    ctx.fillStyle = palette.ink;
    ctx.font = `700 10px ${palette.fontSans}`;
    ctx.fillText(String(from), gutter - 8, tapeTop + (from + 0.5) * scale);
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    const y = tapeTop + (from + 0.5) * scale;
    ctx.moveTo(gutter - 1, y);
    ctx.lineTo(gutter - 6, y - 3.5);
    ctx.lineTo(gutter - 6, y + 3.5);
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
  }
}
