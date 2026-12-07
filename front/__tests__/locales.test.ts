import { describe, expect, it } from "vitest";

import { translations } from "@/locales";

function collectKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value).flatMap(([key, nested]) =>
    collectKeys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

describe("locales", () => {
  it("keeps English and Myanmar translation keys in sync", () => {
    expect(collectKeys(translations.my).sort()).toEqual(
      collectKeys(translations.en).sort(),
    );
  });

  it("provides a non-empty string for every translation key", () => {
    for (const language of Object.values(translations)) {
      for (const key of collectKeys(language)) {
        const value = key
          .split(".")
          .reduce<unknown>((current, part) => {
            if (current && typeof current === "object" && part in current) {
              return (current as Record<string, unknown>)[part];
            }

            return undefined;
          }, language);

        expect(typeof value).toBe("string");
        expect((value as string).trim().length).toBeGreaterThan(0);
      }
    }
  });
});
