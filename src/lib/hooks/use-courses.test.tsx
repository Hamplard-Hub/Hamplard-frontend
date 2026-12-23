import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCourses } from "./use-courses";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
}));

vi.mock("@/lib/api/services", () => ({
  coursesApi: { list: mocks.list },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useCourses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes React Query abort signal through to coursesApi.list", async () => {
    mocks.list.mockResolvedValue({ data: [], meta: {} });

    const { result } = renderHook(() => useCourses({ search: "baking" }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith(
      { search: "baking" },
      expect.any(AbortSignal),
    );
  });

  it("aborts the in-flight request when the search query changes", async () => {
    const signals: AbortSignal[] = [];
    mocks.list.mockImplementation((_options: unknown, signal: AbortSignal) => {
      signals.push(signal);
      // First request never resolves; the superseding one does.
      return signals.length === 1
        ? new Promise(() => {})
        : Promise.resolve({ data: [], meta: {} });
    });

    const { result, rerender } = renderHook(
      ({ search }: { search: string }) => useCourses({ search }),
      { wrapper, initialProps: { search: "bak" } },
    );

    await waitFor(() => expect(signals).toHaveLength(1));
    rerender({ search: "baking" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(signals).toHaveLength(2);
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });
});
