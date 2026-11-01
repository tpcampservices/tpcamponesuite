import type { Theme } from "./theme.core";

/** Presentation only: never coerce untrusted input or put it in a ticket. */
export function validatedLaunchTheme(value: unknown): Theme | undefined {
  return value === "light" || value === "dark" ? value : undefined;
}

/** Decorate only the already-authorized URL; missing/invalid values are a no-op. */
export function withLaunchTheme(authorizedUrl: string, value: unknown): string {
  const theme = validatedLaunchTheme(value);
  if (!theme) return authorizedUrl;
  const url = new URL(authorizedUrl);
  url.searchParams.set("theme", theme);
  return url.toString();
}