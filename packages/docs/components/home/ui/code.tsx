import { highlight } from "fumadocs-core/highlight";

const theme = (type: "light" | "dark", [ink, soft, text, word]: string[]) => ({
  name: `plico-${type}`,
  type,
  colors: { "editor.foreground": ink },
  settings: [
    { settings: { foreground: ink } },
    { scope: ["string", "markup.inline.raw"], settings: { foreground: text } },
    { scope: ["comment", "punctuation", "meta.brace"], settings: { foreground: soft } },
    { scope: ["keyword", "storage", "constant.language"], settings: { foreground: word } },
    { scope: ["markup.heading", "entity.name.section"], settings: { foreground: word } },
  ],
});
const themes = {
  light: theme("light", ["#0a1613", "#475751", "#0b6452", "#8a3410"]),
  dark: theme("dark", ["#edf5f2", "#9aaca5", "#7fdcc4", "#ffb08c"]),
};

/** Highlighted at build time, for both themes */
export function Code({ code, lang }: { code: string; lang: string }) {
  return highlight(code, {
    lang,
    themes,
    defaultColor: false,
    components: { pre: ({ children }) => <pre className="pl-code">{children}</pre> },
  });
}
