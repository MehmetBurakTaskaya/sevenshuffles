import type { Method, Summary } from '../sim';
import { METHOD_NAME, cardName, count, distance, fixed, pValue, percent } from './format';
import { css, fitCanvas, mixRgb, rgb, withAlpha, type Palette, type Rgb } from './theme';

export interface EnsembleData {
  cards: number;
  methods: Method[];
  /** Three lanes and then the fair deck. */
  summaries: Summary[];
  /** Position counts at the viewed checkpoint, one table per lane. */
  tables: Uint32Array[];
  view: number;
  /** Exact distance for a lane at the viewed checkpoint, where one is known. */
  exact: (number | null)[];
  counting: number[];
  /** Which of the two measured distances stand clear of the fair deck's noise. */
  found: { rising: boolean; position: boolean }[];
}

/** The heat maps, the table of measurements and the search for one card. */
export class EnsembleView {
  private readonly heat: HTMLCanvasElement[] = [];
  private readonly heatTitles: HTMLElement[] = [];
  private readonly bars: HTMLCanvasElement[] = [];
  private readonly barNotes: HTMLElement[] = [];
  private data: EnsembleData | null = null;
  card = 0;

  constructor(
    heatGrid: HTMLElement,
    private readonly table: HTMLElement,
    findGrid: HTMLElement,
    onCard: (card: number) => void,
  ) {
    for (let lane = 0; lane < 3; lane++) {
      const figure = document.createElement('figure');
      figure.className = 'heat';
      figure.style.setProperty('--lane', `var(--lane-${lane + 1})`);
      figure.innerHTML = `<figcaption><span class="lane-number" aria-hidden="true">${lane + 1}</span><span></span></figcaption><canvas role="img"></canvas>`;
      const canvas = figure.querySelector('canvas')!;
      canvas.addEventListener('click', (event) => {
        if (!this.data) return;
        const box = canvas.getBoundingClientRect();
        const row = Math.floor(((event.clientY - box.top) / box.height) * this.data.cards);
        onCard(Math.min(this.data.cards - 1, Math.max(0, row)));
      });
      this.heat.push(canvas);
      this.heatTitles.push(figure.querySelector('figcaption span:last-child')!);
      heatGrid.append(figure);

      const find = document.createElement('figure');
      find.className = 'find-lane';
      find.style.setProperty('--lane', `var(--lane-${lane + 1})`);
      find.innerHTML = `<canvas role="img"></canvas><figcaption></figcaption>`;
      this.bars.push(find.querySelector('canvas')!);
      this.barNotes.push(find.querySelector('figcaption')!);
      findGrid.append(find);
    }
  }

  clear(methods: Method[]): void {
    this.data = null;
    methods.forEach((method, lane) => (this.heatTitles[lane].textContent = METHOD_NAME[method]));
    this.table.innerHTML = '';
    this.barNotes.forEach((note) => (note.textContent = ''));
  }

  update(data: EnsembleData): void {
    this.data = data;
    this.card = Math.min(this.card, data.cards - 1);
    data.methods.forEach(
      (method, lane) => (this.heatTitles[lane].textContent = METHOD_NAME[method]),
    );
    this.renderTable(data);
  }

  private renderTable(data: EnsembleData): void {
    const c = data.view;
    const n = data.cards;
    const df = (n - 1) * (n - 1);
    const fair = data.summaries[3];
    const lanes = [0, 1, 2];
    const mark = (text: string, strong: boolean) => (strong ? `<b>${text}</b>` : text);
    const rows: [string, string[]][] = [
      ['Rising sequences, on average', data.summaries.map((s) => fixed(s.meanRising[c], 1))],
      ['Neighbours still together', data.summaries.map((s) => percent(s.neighbourShare[c]))],
      ['A named card is found', data.summaries.map((s) => percent(s.findRate[c], 2))],
      [
        'Chi-square of the map ÷ its degrees of freedom',
        data.summaries.map(
          (s) => `${fixed(s.chiSquare[c] / df, 2)} <small>${pValue(s.chiSquareP[c])}</small>`,
        ),
      ],
      [
        'Distance seen in the rising sequences',
        [
          ...lanes.map((l) =>
            mark(`≥ ${distance(data.summaries[l].risingDistance[c])}`, data.found[l].rising),
          ),
          distance(fair.risingDistance[c]),
        ],
      ],
      [
        'Distance seen in single cards',
        [
          ...lanes.map((l) =>
            mark(`≥ ${distance(data.summaries[l].positionDistance[c])}`, data.found[l].position),
          ),
          distance(fair.positionDistance[c]),
        ],
      ],
      [
        'Distance from counting reachable orders',
        [...lanes.map((l) => mark(`≥ ${distance(data.counting[l])}`, data.counting[l] > 0)), '0'],
      ],
      [
        'Exact distance from a fair shuffle',
        [
          ...lanes.map((l) =>
            data.exact[l] === null
              ? '<span class="unknown">not known</span>'
              : `<b>${distance(data.exact[l]!)}</b>`,
          ),
          '0',
        ],
      ],
    ];
    this.table.innerHTML =
      `<thead><tr><th scope="col">${count(fair.decks)} decks each</th>` +
      data.methods
        .map(
          (m, l) =>
            `<th scope="col"><span class="lane-number" style="--lane: var(--lane-${l + 1})" aria-hidden="true">${l + 1}</span> ${METHOD_NAME[m]}</th>`,
        )
        .join('') +
      `<th scope="col">Fair deck</th></tr></thead><tbody>` +
      rows
        .map(
          ([label, cells]) =>
            `<tr><th scope="row">${label}</th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`,
        )
        .join('') +
      `</tbody>`;
  }

  draw(palette: Palette): void {
    const data = this.data;
    const surface = rgb(palette.surface);
    const ink = rgb(palette.ink);
    this.heat.forEach((canvas, lane) => {
      const size = canvas.clientWidth;
      if (size === 0) return;
      const ctx = fitCanvas(canvas, size, size);
      ctx.clearRect(0, 0, size, size);
      const table = data?.tables[lane];
      if (!data || !table) return;
      const n = data.cards;
      const decks = data.summaries[lane].decks;
      const expected = decks / n;
      const bitmap = document.createElement('canvas');
      bitmap.width = n;
      bitmap.height = n;
      const bctx = bitmap.getContext('2d')!;
      const image = bctx.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        // Square root so that a flat table is a readable mid-tone and a card that is
        // always in one place still fits on the scale.
        const t = Math.min(1, Math.sqrt(table[i] / expected / 6));
        const [r, g, b] = mixRgb(surface, ink, t);
        image.data.set([r, g, b, 255], 4 * i);
      }
      bctx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bitmap, 0, 0, size, size);
      const cell = size / n;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, this.card * cell, 3, Math.max(cell, 2));
      ctx.fillRect(size - 3, this.card * cell, 3, Math.max(cell, 2));
      canvas.setAttribute(
        'aria-label',
        `${METHOD_NAME[data.methods[lane]]}: where each card of the fresh deck is found after ${data.summaries[lane].checkpoints[data.view]} shuffles, over ${count(decks)} decks.`,
      );
    });

    this.bars.forEach((canvas, lane) => {
      const width = canvas.clientWidth;
      if (width === 0) return;
      const height = 84;
      const ctx = fitCanvas(canvas, width, height);
      ctx.clearRect(0, 0, width, height);
      const table = data?.tables[lane];
      if (!data || !table) return;
      const n = data.cards;
      const decks = data.summaries[lane].decks;
      const row = table.subarray(this.card * n, (this.card + 1) * n);
      let best = 0;
      for (let p = 1; p < n; p++) if (row[p] > row[best]) best = p;
      const top = Math.max(row[best] / decks, 3 / n);
      const bar = width / n;
      const plot = height - 6;
      const colour: Rgb = rgb(palette.lanes[lane]);
      ctx.fillStyle = css(colour);
      for (let p = 0; p < n; p++) {
        const h = (row[p] / decks / top) * plot;
        ctx.fillRect(p * bar, height - h, Math.max(bar - (bar > 4 ? 1 : 0), 1), h);
      }
      const even = height - (1 / n / top) * plot;
      ctx.strokeStyle = withAlpha(palette.ink, 0.75);
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(0, even);
      ctx.lineTo(width, even);
      ctx.stroke();
      ctx.setLineDash([]);
      this.barNotes[lane].textContent =
        `${METHOD_NAME[data.methods[lane]]}: likeliest place ${best + 1}, in ${percent(row[best] / decks)} of these decks.`;
      canvas.setAttribute(
        'aria-label',
        `${METHOD_NAME[data.methods[lane]]}: where ${cardName(this.card, n)} is found, by position.`,
      );
    });
  }
}
