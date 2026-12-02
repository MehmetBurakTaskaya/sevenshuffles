import {
  addDeck,
  createEnsemble,
  summarise,
  tableAt,
  type AnyMethod,
  type Ensemble,
  type ShuffleParams,
  type Summary,
} from '../sim';

export interface EnsembleJob {
  type: 'run';
  id: number;
  n: number;
  /** The lanes, and after them the fair deck that serves as the yardstick. */
  methods: AnyMethod[];
  params: ShuffleParams;
  seed: number;
  decks: number;
  checkpoints: number[];
  /** Checkpoint whose position tables are sent back, or -1 for none. */
  view: number;
}

export interface ViewRequest {
  type: 'view';
  id: number;
  view: number;
}

export interface EnsembleProgress {
  id: number;
  done: number;
  total: number;
  finished: boolean;
  summaries: Summary[];
  view: number;
  tables: Uint32Array[];
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<EnsembleJob | ViewRequest>) => void) | null;
  postMessage(message: EnsembleProgress, transfer?: Transferable[]): void;
};

let job: EnsembleJob | null = null;
let ensembles: Ensemble[] = [];
let view = -1;
let done = 0;

function report(): void {
  if (!job) return;
  const tables = view >= 0 ? ensembles.map((e) => tableAt(e, view)) : [];
  scope.postMessage(
    {
      id: job.id,
      done,
      total: job.decks,
      finished: done >= job.decks,
      summaries: ensembles.map(summarise),
      view,
      tables,
    },
    tables.map((t) => t.buffer as ArrayBuffer),
  );
}

// The loop gives way between slices so that a new job or a change of view gets through.
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function run(current: EnsembleJob): Promise<void> {
  let lastReport = performance.now();
  while (done < current.decks) {
    const started = performance.now();
    while (done < current.decks && performance.now() - started < 30) {
      // Deck number `done` gets the same random stream in every lane.
      for (const ensemble of ensembles) addDeck(ensemble, done);
      done++;
    }
    await breathe();
    if (job !== current) return;
    if (done >= current.decks || performance.now() - lastReport > 200) {
      report();
      lastReport = performance.now();
    }
  }
}

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === 'run') {
    job = message;
    view = message.view;
    done = 0;
    ensembles = message.methods.map((method) =>
      createEnsemble({
        method,
        n: message.n,
        params: message.params,
        seed: message.seed,
        checkpoints: message.checkpoints,
      }),
    );
    void run(message);
  } else if (job && message.id === job.id) {
    view = message.view;
    report();
  }
};
