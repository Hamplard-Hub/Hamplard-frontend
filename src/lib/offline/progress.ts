/**
 * Back-compatibility layer over {@link ./progress-queue}.
 *
 * The queue's implementation lives in `progress-queue.ts`. This module keeps
 * the historical names that the offline barrel, the providers and the learn
 * page import, and simply delegates to the new helpers.
 */
import type { PendingProgress } from './types';
import {
  PROGRESS_QUEUE_KEY,
  clearProgressQueue,
  defaultProgressSender,
  enqueueProgress,
  flushProgressQueue,
  getQueuedProgress,
  type ProgressSender,
} from './progress-queue';

export type { ProgressSender };

/** localStorage key holding the queued updates. */
export const PENDING_PROGRESS_KEY = PROGRESS_QUEUE_KEY;

/** Queues a lesson-progress or lesson-completion update for later delivery. */
export function queueProgressUpdate(
  entry: Omit<PendingProgress, 'queuedAt'>,
): PendingProgress {
  return enqueueProgress(entry);
}

/** Updates still waiting to be delivered. */
export function getPendingProgress(): PendingProgress[] {
  return getQueuedProgress();
}

/** How many updates are waiting to be delivered. */
export function pendingProgressCount(): number {
  return getQueuedProgress().length;
}

/** Delivers every queued update, returning how many were sent successfully. */
export function flushPendingProgress(
  send: ProgressSender = defaultProgressSender,
): Promise<number> {
  return flushProgressQueue(send);
}

/** Drops every queued update without sending it. */
export function clearPendingProgress(): void {
  clearProgressQueue();
}
