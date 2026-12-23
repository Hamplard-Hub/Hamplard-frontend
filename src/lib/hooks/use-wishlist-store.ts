'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const STORAGE_KEY = 'hamplard_wishlist';

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!(key in record)) return record;
  const rest = { ...record };
  delete rest[key];
  return rest;
}

interface WishlistStore {
  courseIds: string[];
  /** Per-course price-drop alert toggle. */
  priceAlerts: Record<string, boolean>;
  /** Price each course had when the learner last saw it — the baseline for drops. */
  savedPrices: Record<string, number>;
  setPriceAlert:    (courseId: string, enabled: boolean) => void;
  /** Merge server-side alert settings for courses that are still wishlisted. */
  mergePriceAlerts: (alerts: Record<string, boolean>) => void;
  /** Store a baseline price for a course if it has none yet. */
  recordPrice:      (courseId: string, price: number) => void;
  /** Accept the current price as the new baseline (dismisses a price drop). */
  acknowledgePrice: (courseId: string, price: number) => void;
  toggle:       (courseId: string) => void;
  add:          (courseId: string) => void;
  remove:       (courseId: string) => void;
  isWishlisted: (courseId: string) => boolean;
  clear:        () => void;
  /** Turns the price-drop alert for a saved course on or off. */
  setPriceAlert: (courseId: string, enabled: boolean, currentPrice?: number | null) => void;
  /** Records the first price seen for a saved course, so later drops can be detected. */
  recordPrice: (courseId: string, price: number) => void;
  /** Accepts the current price as the new baseline, dismissing the drop. */
  acknowledgePriceDrop: (courseId: string, price: number) => void;
}

const validPrice = (price: unknown): number | null =>
  typeof price === 'number' && Number.isFinite(price) && price >= 0 ? price : null;

const withoutAlert = (alerts: Record<string, PriceAlert>, courseId: string) => {
  if (!(courseId in alerts)) return alerts;
  const next = { ...alerts };
  delete next[courseId];
  return next;
};

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      courseIds: [],
      priceAlerts: {},
      savedPrices: {},

      toggle: (courseId) => {
        if (get().courseIds.includes(courseId)) {
          get().remove(courseId);
        } else {
          get().add(courseId);
        }
      },

      add: (courseId) => {
        set((state) => (
          state.courseIds.includes(courseId)
            ? state
            : { courseIds: [...state.courseIds, courseId] }
        ));
      },

      remove: (courseId) => {
        set((state) => ({
          courseIds:   state.courseIds.filter((id) => id !== courseId),
          priceAlerts: omit(state.priceAlerts, courseId),
          savedPrices: omit(state.savedPrices, courseId),
        }));
      },

      isWishlisted: (courseId) => get().courseIds.includes(courseId),

      clear: () => set({ courseIds: [], priceAlerts: {}, savedPrices: {} }),

      setPriceAlert: (courseId, enabled) => {
        set((state) => ({ priceAlerts: { ...state.priceAlerts, [courseId]: enabled } }));
      },

      mergePriceAlerts: (alerts) => {
        set((state) => {
          const next = { ...state.priceAlerts };
          Object.entries(alerts).forEach(([id, enabled]) => {
            if (state.courseIds.includes(id)) next[id] = Boolean(enabled);
          });
          return { priceAlerts: next };
        });
      },

      recordPrice: (courseId, price) => {
        if (!Number.isFinite(price)) return;
        set((state) => (
          courseId in state.savedPrices
            ? state
            : { savedPrices: { ...state.savedPrices, [courseId]: price } }
        ));
      },

      acknowledgePrice: (courseId, price) => {
        if (!Number.isFinite(price)) return;
        set((state) => ({ savedPrices: { ...state.savedPrices, [courseId]: price } }));
      },
    }),
    {
      name: STORAGE_KEY,
      // createJSONStorage swallows the ReferenceError on the server, so persistence
      // simply stays inert until the store reaches the browser.
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        courseIds:   state.courseIds,
        priceAlerts: state.priceAlerts,
        savedPrices: state.savedPrices,
      }),
    },
  ),
);

/**
 * True once the persisted wishlist has been read back from localStorage.
 *
 * Server-rendered markup can never know what is in localStorage, so anything
 * driven by the wishlist must render its empty state first and fill in after
 * hydration — otherwise React discards the mismatched client render.
 */
export function useWishlistHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const unsubscribe = useWishlistStore.persist.onFinishHydration(() => setHydrated(true));
    // Hydration is synchronous for localStorage, so it has usually already
    // finished by the time this effect runs and the subscription above missed it.
    if (useWishlistStore.persist.hasHydrated()) setHydrated(true);
    return unsubscribe;
  }, []);

  return hydrated;
}

/** Hydration-safe read of a single course's wishlist state. */
export function useIsWishlisted(courseId: string): boolean {
  const hydrated = useWishlistHydrated();
  const wishlisted = useWishlistStore((state) => state.courseIds.includes(courseId));
  return hydrated && wishlisted;
}

/** Hydration-safe wishlist size, for badges and counters. */
export function useWishlistCount(): number {
  const hydrated = useWishlistHydrated();
  const count = useWishlistStore((state) => state.courseIds.length);
  return hydrated ? count : 0;
}
