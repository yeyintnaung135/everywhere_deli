import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  LanguageProvider,
  useLanguage,
} from "@/components/i18n/LanguageProvider";

function LanguageProbe() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div>
      <p>{language}</p>
      <p>{t.common.orders}</p>
      <button type="button" onClick={() => setLanguage("en")}>
        Switch to English
      </button>
      <button type="button" onClick={() => setLanguage("my")}>
        Switch to Myanmar
      </button>
    </div>
  );
}

describe("LanguageProvider", () => {
  it("defaults to Myanmar", () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByText("my")).toBeInTheDocument();
    expect(screen.getByText(/အော်ဒါများ \(Orders\)/)).toBeInTheDocument();
  });

  it("switches language and persists the choice", async () => {
    const user = userEvent.setup();

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Switch to English" }));

    expect(screen.getByText("en")).toBeInTheDocument();
    expect(screen.getByText("Orders")).toBeInTheDocument();
    expect(localStorage.getItem("everywheredeli-language")).toBe("en");
  });

  it("restores a saved language from localStorage", async () => {
    localStorage.setItem("everywheredeli-language", "en");

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("en")).toBeInTheDocument();
    });
    expect(screen.getByText("Orders")).toBeInTheDocument();
  });

  it("throws when useLanguage is used outside the provider", () => {
    expect(() => render(<LanguageProbe />)).toThrow(
      "useLanguage must be used inside LanguageProvider",
    );
  });
});
