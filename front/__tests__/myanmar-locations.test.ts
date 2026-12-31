import { describe, expect, it } from "vitest";

import {
  cityOptions,
  defaultTownshipForCity,
  displayLocationName,
  townshipsForCity,
} from "@/lib/myanmarLocations";

describe("myanmar location options", () => {
  it("defaults Yangon city and includes searchable Yangon townships", () => {
    expect(cityOptions()[0]).toBe("Yangon");
    expect(townshipsForCity("Yangon")).toContain("Sanchaung");
    expect(townshipsForCity("Yangon")).toContain("Yangon");
    expect(defaultTownshipForCity("Yangon")).toBe("Yangon");
  });

  it("uses the selected city's townships", () => {
    expect(townshipsForCity("Mandalay")).toContain("Chanayethazan");
    expect(townshipsForCity("Mandalay")).not.toContain("Sanchaung");
    expect(defaultTownshipForCity("Mandalay")).toBe("Mandalay");
  });

  it("keeps a custom current value in the option list", () => {
    expect(cityOptions("Custom City")).toContain("Custom City");
    expect(townshipsForCity("Yangon", "Custom Township")).toContain(
      "Custom Township",
    );
  });

  it("shows Myanmar location names with English in parentheses", () => {
    expect(displayLocationName("Sanchaung", "my")).toBe(
      "စမ်းချောင်း (Sanchaung)",
    );
    expect(displayLocationName("Sanchaung", "en")).toBe("Sanchaung");
    expect(displayLocationName("Custom Township", "my")).toBe(
      "Custom Township",
    );
  });
});
