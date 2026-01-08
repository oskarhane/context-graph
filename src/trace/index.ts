import { traceCapture } from './capture.ts';
import { tracePersister } from './persister.ts';

// Wire up trace capture to persister
traceCapture.onFlush(async (trace) => {
  await tracePersister.ingest(trace);
});

export { traceCapture, tracePersister };
export type { TraceData, DecisionData, ActionData } from './capture.ts';
export type { PersisterConfig } from './persister.ts';
