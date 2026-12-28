// The stored preference mirrored for the script that runs before first paint.
export const themeKey = "galeeuz:theme";

// Must stay self-contained: its source is inlined into the page below.
export const resolveTheme = (
  preference: string | null | undefined,
  prefersDark: boolean,
) =>
  preference === "dark" || (preference === "system" && prefersDark)
    ? "dark"
    : "light";

export const themeScript = `try{document.documentElement.dataset.theme=(${resolveTheme})(localStorage.getItem("${themeKey}"),matchMedia("(prefers-color-scheme: dark)").matches)}catch{}`;
