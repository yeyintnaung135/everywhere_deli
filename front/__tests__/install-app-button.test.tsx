import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import InstallAppButton from "@/components/pwa/InstallAppButton";

describe("InstallAppButton", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hides when the app is already in standalone mode", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("display-mode: standalone"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
        onchange: null,
      })),
    );

    const { container } = render(<InstallAppButton />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText("Install app")).not.toBeInTheDocument();
  });

  it("stays hidden when beforeinstallprompt never fires", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
        onchange: null,
      })),
    );

    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    });

    const { container } = render(<InstallAppButton />);
    expect(container).toBeEmptyDOMElement();
  });
});
