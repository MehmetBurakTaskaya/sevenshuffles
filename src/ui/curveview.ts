import { fitCanvas, withAlpha, type Palette } from './theme';

export interface CurveData {
  cards: number;
  shuffles: number;
  /** Exact riffle distance after 0, 1, 2, ... shuffles. */
  exact: number[];
  cutoff: number;
  /** What was measured for each lane, as a floor on its distance; empty until the decks are in. */
  lanes: { checkpoints: number[]; floor: number[] }[];
  /** The largest value the same measurement gives on fair decks. */
  noise: number;
  current: number;
}

const X_STEPS = [1, 2, 5, 10, 20, 50, 100, 200];

export function drawCurve(canvas: HTMLCanvasElement, data: CurveData, palette: Palette): void {
  const width = canvas.clientWidth;
  if (width === 0) return;
  const height = Math.round(Math.min(380, Math.max(240, width * 0.42)));
  const ctx = fitCanvas(canvas, width, height);
  ctx.clearRect(0, 0, width, height);

  const left = 38;
  const right = 14;
  const top = 28;
  const bottom = 38;
  const span = Math.max(12, data.shuffles);
  const x = (k: number) => left + (k / span) * (width - left - right);
  const y = (d: number) => top + (1 - d) * (height - top - bottom);

  ctx.font = `500 11px ${palette.fontSans}`;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (const d of [0, 0.25, 0.5, 0.75, 1]) {
    ctx.strokeStyle = palette.line;
    ctx.beginPath();
    ctx.moveTo(left, y(d) + 0.5);
    ctx.lineTo(width - right, y(d) + 0.5);
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'right';
    ctx.fillText(d.toFixed(2), left - 6, y(d));
  }
  const step = X_STEPS.find((s) => (s / span) * (width - left - right) >= 34) ?? 500;
  ctx.textAlign = 'center';
  for (let k = 0; k <= span; k += step) ctx.fillText(String(k), x(k), height - bottom + 17);
  ctx.fillText('shuffles', (left + width - right) / 2, height - 8);

  if (data.noise > 0) {
    ctx.fillStyle = withAlpha(palette.muted, 0.16);
    ctx.fillRect(left, y(data.noise), width - left - right, y(0) - y(data.noise));
  }

  if (data.cutoff <= span) {
    ctx.strokeStyle = palette.muted;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(x(data.cutoff), top - 10);
    ctx.lineTo(x(data.cutoff), y(0));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.muted;
    ctx.textAlign = x(data.cutoff) > width - 130 ? 'right' : 'left';
    ctx.fillText(
      `(3/2) log₂ ${data.cards} = ${data.cutoff.toFixed(1)}`,
      x(data.cutoff) + (ctx.textAlign === 'left' ? 6 : -6),
      top - 16,
    );
  }

  ctx.lineJoin = 'round';
  data.lanes.forEach((lane, index) => {
    if (lane.floor.length === 0) return;
    ctx.strokeStyle = palette.lanes[index];
    ctx.fillStyle = palette.lanes[index];
    ctx.lineWidth = 2;
    ctx.beginPath();
    lane.checkpoints.forEach((k, i) => {
      if (i === 0) ctx.moveTo(x(k), y(lane.floor[i]));
      else ctx.lineTo(x(k), y(lane.floor[i]));
    });
    ctx.stroke();
    if (lane.checkpoints.length <= 45) {
      lane.checkpoints.forEach((k, i) => {
        ctx.beginPath();
        ctx.arc(x(k), y(lane.floor[i]), 3, 0, 2 * Math.PI);
        ctx.fill();
      });
    }
    // The lane number sits where its line ends, staggered so that three can share a corner.
    const end = lane.floor.length - 1;
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      String(index + 1),
      x(lane.checkpoints[end]) + 8,
      y(lane.floor[end]) - 9 - index * 11,
    );
  });

  // The exact curve goes on top, as a fine line of its own.
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const upTo = Math.min(span, data.exact.length - 1);
  for (let k = 0; k <= upTo; k++) {
    if (k === 0) ctx.moveTo(x(k), y(data.exact[k]));
    else ctx.lineTo(x(k), y(data.exact[k]));
  }
  if (upTo < span) ctx.lineTo(x(span), y(0));
  ctx.stroke();
  if (span <= 40) {
    for (let k = 0; k <= upTo; k++) {
      ctx.fillStyle = palette.surface;
      ctx.beginPath();
      ctx.arc(x(k), y(data.exact[k]), 3.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(x(data.current), y(0) + 2);
  ctx.lineTo(x(data.current) - 4, y(0) + 8);
  ctx.lineTo(x(data.current) + 4, y(0) + 8);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
}
