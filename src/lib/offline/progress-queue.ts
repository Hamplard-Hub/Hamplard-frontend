export interface ProgressUpdate {
  id: string;
  courseId: string;
  lessonId: string;
  completed?: boolean;
  progressSeconds?: number;
  updatedAt: number;
}

const STORAGE_KEY = 'hamplard_offline_progress_queue_v1';

export function getQueuedProgressUpdates(): ProgressUpdate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueProgressUpdate(
  update: Omit<ProgressUpdate, 'id' | 'updatedAt'>,
): ProgressUpdate[] {
  if (typeof window === 'undefined') return [];
  const queue = getQueuedProgressUpdates();
  const nextItem: ProgressUpdate = {
    ...update,
    id: `${update.courseId}:${update.lessonId}`,
    updatedAt: Date.now(),
  };

  // Deduplicate by courseId:lessonId so only the latest state is synced
  const filtered = queue.filter((item) => item.id !== nextItem.id);
  const nextQueue = [...filtered, nextItem];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextQueue));
  return nextQueue;
}

export async function flushProgressQueue(
  syncFn: (item: ProgressUpdate) => Promise<void>,
): Promise<{ synced: number; remaining: number }> {
  if (typeof window === 'undefined') return { synced: 0, remaining: 0 };
  const queue = getQueuedProgressUpdates();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: ProgressUpdate[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      await syncFn(item);
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }

  if (remaining.length === 0) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
  }

  return { synced, remaining: remaining.length };
}
