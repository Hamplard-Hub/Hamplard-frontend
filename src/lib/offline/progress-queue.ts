/**
 * Offline queue for lesson-progress and lesson-completion writes.
 *
 * When a save fails because the device is offline the write is kept in
 * `localStorage` and replayed automatically once connectivity returns, so the
 * learner never silently loses progress.
 */

/** A single write waiting to be delivered to the API. */
export interface QueuedProgress {
  /** Lesson the write belongs to. */
  lessonId: string;
  /** Enrollment the write belongs to. */
  enrollmentId: string;
  /** Seconds watched — present for watch-progress pings. */
  watchedSecs?: number;
  /** `true` when the lesson was marked complete. */
  completed?: boolean;
  /** ISO timestamp of when the write was queued. */
  queuedAt: string;
}

/** Input for {@link enqueueProgress} — the timestamp is added automatically. */
export type QueuedProgressInput = Omit<QueuedProgress, 'queuedAt'>;

/** Sends one queued write to the API. Throwing means "keep it queued". */
export type ProgressSender = (entry: QueuedProgress) => Promise<void>;

/** localStorage key holding the queued writes. */
export const PROGRESS_QUEUE_KEY = 'hamplard:progress-queue';

const isBrowser = typeof window !== 'undefined';

function readQueue(): QueuedProgress[] {
  if (!isBrowser) return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedProgress[]) : [];
  } catch {
    // Corrupt value or storage blocked (private browsing) — treat as empty.
    return [];
  }
}

function writeQueue(entries: QueuedProgress[]): void {
  if (!isBrowser) return;
  try {
    window.localStorage.setItem(PROGRESS_QUEUE_KEY, JSON.stringify(entries));
  } catch {
    // Quota exceeded or storage blocked — the write simply is not queued.
  }
}

function entryKey(entry: Pick<QueuedProgress, 'lessonId' | 'enrollmentId'>): string {
  return `${entry.enrollmentId}::${entry.lessonId}`;
}

/**
 * Queues a progress or completion write.
 *
 * Writes are deduplicated per lesson and enrollment: re-queuing keeps only the
 * latest watch position, while a completion is sticky and supersedes an
 * earlier watch-progress ping — so a stale ping can never undo a completion.
 */
export function enqueueProgress(input: QueuedProgressInput): QueuedProgress {
  const entry: QueuedProgress = { ...input, queuedAt: new Date().toISOString() };
  const queue = readQueue();
  const index = queue.findIndex((item) => entryKey(item) === entryKey(entry));

  if (index === -1) {
    queue.push(entry);
    writeQueue(queue);
    return entry;
  }

  const merged: QueuedProgress = {
    ...entry,
    completed: queue[index].completed || entry.completed,
    watchedSecs: entry.watchedSecs ?? queue[index].watchedSecs,
  };
  queue[index] = merged;
  writeQueue(queue);
  return merged;
}

/** Every write still waiting to be delivered, oldest first. */
export function getQueuedProgress(): QueuedProgress[] {
  return readQueue();
}

/** Whether any write is waiting to be delivered. */
export function hasQueuedProgress(): boolean {
  return readQueue().length > 0;
}

/** Drops every queued write without sending it. */
export function clearProgressQueue(): void {
  writeQueue([]);
}

/** Delivers a single queued write to the lessons API. */
export const defaultProgressSender: ProgressSender = async (entry) => {
  // Imported lazily so the queue module stays free of heavy dependencies.
  const { lessonsApi } = await import('@/lib/api/services');
  if (entry.completed) {
    await lessonsApi.markComplete(entry.lessonId, entry.enrollmentId, entry.watchedSecs);
    return;
  }
  if (typeof entry.watchedSecs === 'number') {
    await lessonsApi.updateProgress(entry.lessonId, entry.enrollmentId, entry.watchedSecs);
  }
};

/**
 * Sends every queued write, removing each entry only after it succeeds.
 * Entries that fail stay queued so they are retried on the next flush.
 *
 * @returns the number of writes delivered.
 */
export async function flushProgressQueue(
  send: ProgressSender = defaultProgressSender,
): Promise<number> {
  const queue = readQueue();
  if (queue.length === 0) return 0;

  const remaining: QueuedProgress[] = [];
  let delivered = 0;

  for (const entry of queue) {
    try {
      await send(entry);
      delivered += 1;
    } catch {
      remaining.push(entry);
    }
  }

  writeQueue(remaining);
  return delivered;
}

/**
 * Flushes the queue whenever the browser regains connectivity.
 *
 * The `online` event is the single, well-supported trigger across browsers
 * (Background Sync is best-effort and unavailable in several of them).
 *
 * @param onFlushed called with the number of writes delivered.
 * @returns an unsubscribe function.
 */
export function flushProgressQueueOnReconnect(
  onFlushed?: (delivered: number) => void,
): () => void {
  if (!isBrowser) return () => {};
  const handler = () => {
    void flushProgressQueue().then((delivered) => onFlushed?.(delivered));
  };
  window.addEventListener('online', handler);
  return () => window.removeEventListener('online', handler);
}
