import { describe, expect, it } from "vitest";

import { bilingualCopy, bilingualText, uiCopy } from "@/lib/bilingual";

describe("bilingual labels", () => {
  it("shows Myanmar text with English in parentheses", () => {
    expect(bilingualText("မြို့", "City")).toBe("မြို့ (City)");
    expect(bilingualText("Royal Chgs", "Royal Chgs")).toBe("Royal Chgs");
  });

  it("builds bilingual copy only for Myanmar", () => {
    const copy = {
      en: { city: "City", township: "Township" },
      my: { city: "မြို့", township: "မြို့နယ်" },
    };

    expect(uiCopy("my", copy)).toEqual({
      city: "မြို့ (City)",
      township: "မြို့နယ် (Township)",
    });
    expect(uiCopy("en", copy)).toEqual(copy.en);
    expect(bilingualCopy(copy.my, copy.en).city).toBe("မြို့ (City)");
  });
});
