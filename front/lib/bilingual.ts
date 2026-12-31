export function bilingualText(myanmar: string, english: string): string {
  const my = myanmar.trim();
  const en = english.trim();

  if (!my) {
    return en;
  }
  if (!en || my === en || my.includes(`(${en})`)) {
    return my;
  }

  return `${my} (${en})`;
}

export function bilingualCopy<T>(myanmar: T, english: T): T {
  if (typeof myanmar === "string" && typeof english === "string") {
    return bilingualText(myanmar, english) as T;
  }

  if (
    myanmar &&
    english &&
    typeof myanmar === "object" &&
    typeof english === "object" &&
    !Array.isArray(myanmar) &&
    !Array.isArray(english)
  ) {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(myanmar as Record<string, unknown>)) {
      result[key] = bilingualCopy(
        (myanmar as Record<string, unknown>)[key],
        (english as Record<string, unknown>)[key],
      );
    }
    return result as T;
  }

  return myanmar;
}

export function uiCopy<T>(
  language: "en" | "my",
  copy: { en: T; my: T },
): T {
  return language === "my" ? bilingualCopy(copy.my, copy.en) : copy.en;
}
