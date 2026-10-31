export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "tpcamp-onesuite-theme";

export function resolveTheme(preference: string | null): Theme {
  return preference === "light" ? "light" : "dark";
}

// Runs before styles/visible content. Storage is optional (e.g. private browsing).
export const THEME_BOOTSTRAP = `(function(){var t="dark";try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="light")t="light"}catch(e){}var r=document.documentElement;r.classList.remove("light","dark");r.classList.add(t);r.style.colorScheme=t})()`;