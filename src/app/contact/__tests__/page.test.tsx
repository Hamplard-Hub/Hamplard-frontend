import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { submitContactForm } = vi.hoisted(() => ({
  submitContactForm: vi.fn(),
}));

vi.mock("@/components/layout/TopBar", () => ({
  TopBar: () => <div data-testid="topbar" />,
}));

vi.mock("@/components/ui/ToastProvider", () => ({
  useToastContext: () => ({
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock("@/lib/api/services", () => ({
  contactApi: {
    submitContactForm,
  },
}));

import ContactPage from "../page";

function fillValidForm() {
  fireEvent.change(screen.getByLabelText(/name/i), {
    target: { value: "Jane Doe" },
  });
  fireEvent.change(screen.getByLabelText(/email/i), {
    target: { value: "jane@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/message/i), {
    target: { value: "Hello, I have a question about a course." },
  });
}

describe("ContactPage reset timer cleanup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    submitContactForm.mockReset().mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("clears the pending reset timer on unmount so no state updates fire after unmount", async () => {
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
    const { unmount } = render(<ContactPage />);

    fillValidForm();

    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: /send message/i }).closest("form")!);
    });

    expect(submitContactForm).toHaveBeenCalledTimes(1);

    const clearedBeforeUnmount = clearTimeoutSpy.mock.calls.length;
    unmount();
    expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThan(clearedBeforeUnmount);

    clearTimeoutSpy.mockRestore();
  });
});
