import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { resolveTheme, THEME_BOOTSTRAP, THEME_STORAGE_KEY } from "./theme.core";

describe("OneSuite local theme preference", () => {
  it("defaults to dark when no preference was chosen", () => {
    expect(resolveTheme(null)).toBe("dark");
  });
  it("retains the chosen light preference", () => {
    expect(resolveTheme("light")).toBe("light");
  });
  it("retains dark and ignores unsupported preferences", () => {
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("system")).toBe("dark");
  });
  for (const value of [null, "light", "dark", "invalid", "unavailable"]) {
    it(`initializes before paint with storage ${value}`, () => {
      const classes = new Set(["unrelated"]);
      const root = { classList: { remove: (...names: string[]) => names.forEach(n => classes.delete(n)), add: (name: string) => classes.add(name) }, style: { colorScheme: "" } };
      runInNewContext(THEME_BOOTSTRAP, {
        document: { documentElement: root },
        localStorage: { getItem: (key: string) => {
          expect(key).toBe(THEME_STORAGE_KEY);
          if (value === "unavailable") throw new Error("Storage blocked");
          return value;
        } },
      });
      const expected = value === "light" ? "light" : "dark";
      expect(classes.has(expected)).toBe(true);
      expect(classes.has(expected === "light" ? "dark" : "light")).toBe(false);
      expect(classes.has("unrelated")).toBe(true);
      expect(root.style.colorScheme).toBe(expected);
    });
  }
});