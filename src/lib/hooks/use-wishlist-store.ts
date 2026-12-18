'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const STORAGE_KEY = 'hamplard_wishlist';

/** Per-course price-drop alert state (Issue #489). */
export interface PriceAlert {
  /** Whether the learner wants to hear about price drops for this course. */
  enabled: boolean;
  /** The price the learner last saw; a drop is any current price below it. */
  baselinePrice: number | null;
}

interface WishlistStore {
  courseIds: string[];
  priceAlerts: Record<string, PriceAlert>;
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

      toggle: (courseId) => {
        set((state) => (
          state.courseIds.includes(courseId)
            ? {
              courseIds: state.courseIds.filter((id) => id !== courseId),
              priceAlerts: withoutAlert(state.priceAlerts, courseId),
            }
            : { courseIds: [...state.courseIds, courseId] }
        ));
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
          courseIds: state.courseIds.filter((id) => id !== courseId),
          priceAlerts: withoutAlert(state.priceAlerts, courseId),
        }));
      },

      isWishlisted: (courseId) => get().courseIds.includes(courseId),

      clear: () => set({ courseIds: [], priceAlerts: {} }),

      setPriceAlert: (courseId, enabled, currentPrice) => {
        set((state) => {
          const existing = state.priceAlerts[courseId];
          return {
            priceAlerts: {
              ...state.priceAlerts,
              [courseId]: {
                enabled,
                baselinePrice: existing?.baselinePrice ?? validPrice(currentPrice),
              },
            },
          };
        });
      },

      recordPrice: (courseId, price) => {
        const value = validPrice(price);
        if (value === null) return;
        set((state) => {
          const existing = state.priceAlerts[courseId];
          if (existing?.baselinePrice != null) return state;
          return {
            priceAlerts: {
              ...state.priceAlerts,
              [courseId]: { enabled: existing?.enabled ?? false, baselinePrice: value },
            },
          };
        });
      },

      acknowledgePriceDrop: (courseId, price) => {
        const value = validPrice(price);
        if (value === null) return;
        set((state) => ({
          priceAlerts: {
            ...state.priceAlerts,
            [courseId]: {
              enabled: state.priceAlerts[courseId]?.enabled ?? false,
              baselinePrice: value,
            },
          },
        }));
      },
    }),
    {
      name: STORAGE_KEY,
      // createJSONStorage swallows the ReferenceError on the server, so persistence
      // simply stays inert until the store reaches the browser.
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ courseIds: state.courseIds, priceAlerts: state.priceAlerts }),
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
