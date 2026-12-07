import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

import { LanguageProvider } from "@/components/i18n/LanguageProvider";

export function renderWithLanguage(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
) {
  return render(ui, {
    wrapper: ({ children }) => <LanguageProvider>{children}</LanguageProvider>,
    ...options,
  });
}
