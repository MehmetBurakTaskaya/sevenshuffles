import type { EnsembleJob, EnsembleProgress, ViewRequest } from '../worker/ensemble.worker';

/** One worker and the job it is on. Starting a new job makes the old one's messages stale. */
export class Runner {
  private readonly worker = new Worker(new URL('../worker/ensemble.worker.ts', import.meta.url), {
    type: 'module',
  });
  private id = 0;
  latest: EnsembleProgress | null = null;
  job: EnsembleJob | null = null;

  constructor(onProgress: (progress: EnsembleProgress) => void) {
    this.worker.onmessage = (event: MessageEvent<EnsembleProgress>) => {
      if (event.data.id !== this.id) return;
      this.latest = event.data;
      onProgress(event.data);
    };
  }

  start(job: Omit<EnsembleJob, 'type' | 'id'>): void {
    this.id += 1;
    this.latest = null;
    this.job = { ...job, type: 'run', id: this.id };
    this.worker.postMessage(this.job);
  }

  view(checkpoint: number): void {
    if (!this.job) return;
    this.job.view = checkpoint;
    const request: ViewRequest = { type: 'view', id: this.id, view: checkpoint };
    this.worker.postMessage(request);
  }
}
