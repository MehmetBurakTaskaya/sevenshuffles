import { MAX_CARDS } from '../sim';
import { MIN_CARDS, SHUFFLE_STOPS, type Settings } from './state';

type Key = keyof Settings;

interface RangeField {
  kind: 'range';
  key: Key;
  label: string;
  min: number;
  max: number;
  step: number;
  /** When set, the slider moves through these values instead of an even scale. */
  stops?: number[];
  show: (value: number) => string;
  hint?: string;
}

interface SelectField {
  kind: 'select';
  key: Key;
  label: string;
  options: [string, string][];
  hint?: string;
}

interface ToggleField {
  kind: 'toggle';
  key: Key;
  label: string;
  on: unknown;
  off: unknown;
  hint?: string;
}

type Field = RangeField | SelectField | ToggleField;

const GROUPS: { legend: string; note?: string; fields: Field[] }[] = [
  {
    legend: 'Deck',
    fields: [
      {
        kind: 'range',
        key: 'cards',
        label: 'Cards',
        min: MIN_CARDS,
        max: MAX_CARDS,
        step: 1,
        show: (v) => String(v),
      },
      {
        kind: 'range',
        key: 'shuffles',
        label: 'Shuffles',
        min: 0,
        max: SHUFFLE_STOPS.length - 1,
        step: 1,
        stops: SHUFFLE_STOPS,
        show: (v) => String(v),
      },
    ],
  },
  {
    legend: 'Sloppy riffle',
    fields: [
      {
        kind: 'range',
        key: 'sloppiness',
        label: 'Stickiness',
        min: 0,
        max: 0.9,
        step: 0.05,
        show: (v) => v.toFixed(2),
        hint: 'Chance that a card falls from the same hand as the one before it. At 0 it is the fair riffle.',
      },
    ],
  },
  {
    legend: 'Overhand',
    fields: [
      {
        kind: 'range',
        key: 'packetMean',
        label: 'Cards per throw',
        min: 1,
        max: 13,
        step: 0.5,
        show: (v) => `${v} on average`,
      },
      {
        kind: 'select',
        key: 'packetLaw',
        label: 'Packet sizes',
        options: [
          ['geometric', 'Any gap may be a cut'],
          ['uniform', 'Evenly spread'],
        ],
        hint: 'The first is the model in the literature. The second draws each packet evenly between one card and twice the average.',
      },
    ],
  },
  {
    legend: 'Pile dealing',
    fields: [
      {
        kind: 'range',
        key: 'piles',
        label: 'Piles',
        min: 2,
        max: 13,
        step: 1,
        show: (v) => String(v),
      },
      {
        kind: 'toggle',
        key: 'randomPickup',
        label: 'Pick the piles up in a random order',
        on: true,
        off: false,
      },
    ],
  },
];

/** Builds the settings form and returns a function that shows a new set of values in it. */
export function buildControls(
  form: HTMLFormElement,
  onChange: (key: Key, value: unknown) => void,
): (settings: Settings) => void {
  const sync: ((settings: Settings) => void)[] = [];
  for (const group of GROUPS) {
    const fieldset = document.createElement('fieldset');
    fieldset.innerHTML = `<legend>${group.legend}</legend>`;
    for (const field of group.fields) {
      const id = `set-${field.key}`;
      const row = document.createElement('div');
      row.className = field.kind === 'toggle' ? 'field field-toggle' : 'field';
      const hint = field.hint ? `<p class="hint">${field.hint}</p>` : '';
      if (field.kind === 'range') {
        row.innerHTML = `<label for="${id}">${field.label}</label><output for="${id}"></output>
          <input id="${id}" type="range" min="${field.min}" max="${field.max}" step="${field.step}" />${hint}`;
        const input = row.querySelector('input')!;
        const output = row.querySelector('output')!;
        const read = () => (field.stops ? field.stops[Number(input.value)] : Number(input.value));
        input.addEventListener('input', () => {
          output.textContent = field.show(read());
          onChange(field.key, read());
        });
        sync.push((s) => {
          const value = s[field.key] as number;
          input.value = String(field.stops ? field.stops.indexOf(value) : value);
          output.textContent = field.show(value);
        });
      } else if (field.kind === 'select') {
        row.innerHTML = `<label for="${id}">${field.label}</label>
          <select id="${id}">${field.options.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>${hint}`;
        const select = row.querySelector('select')!;
        select.addEventListener('change', () => onChange(field.key, select.value));
        sync.push((s) => (select.value = String(s[field.key])));
      } else {
        row.innerHTML = `<input id="${id}" type="checkbox" /><label for="${id}">${field.label}</label>${hint}`;
        const input = row.querySelector('input')!;
        input.addEventListener('change', () =>
          onChange(field.key, input.checked ? field.on : field.off),
        );
        sync.push((s) => (input.checked = s[field.key] === field.on));
      }
      fieldset.append(row);
    }
    form.append(fieldset);
  }
  return (settings) => sync.forEach((apply) => apply(settings));
}
