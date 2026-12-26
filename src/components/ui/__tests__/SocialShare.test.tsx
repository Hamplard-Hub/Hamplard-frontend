import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SocialShare } from "../SocialShare";

describe("SocialShare WhatsApp action", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens WhatsApp with the share text and URL prefilled", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);

    render(
      <SocialShare
        url="https://hamplard.app/courses/baking"
        courseTitle="Baking Basics"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Share on WhatsApp" }));

    expect(open).toHaveBeenCalledWith(
      expect.stringContaining("https://wa.me/?text="),
      "_blank",
      "noopener,noreferrer",
    );
    const whatsappUrl = open.mock.calls[0][0] as string;
    expect(decodeURIComponent(whatsappUrl)).toContain(
      "I just completed Baking Basics on Hamplard!",
    );
    expect(decodeURIComponent(whatsappUrl)).toContain(
      "https://hamplard.app/courses/baking",
    );
  });
});
