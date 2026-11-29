// How a figure page talks to the app around it: theme in, height and link requests out.

export interface SmartUiTheme {
  readonly appearance: "light" | "dark";
  /** CSS custom properties, such as `--background`. Any you leave out keep their default. */
  readonly variables: Readonly<Record<string, string>>;
}

const THEME_METHOD = "ui/notifications/host-context-changed";
const SIZE_METHOD = "ui/notifications/size-changed";
const OPEN_LINK_METHOD = "ui/open-link";

const FONTS = {
  "--font-sans": 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  "--font-mono": 'ui-monospace, Menlo, Consolas, "Liberation Mono", monospace',
};

const DEFAULT_VARIABLES = {
  dark: {
    "--background": "#0b0b0c",
    "--foreground": "#f4f4f5",
    "--muted-foreground": "#a1a1aa",
    "--primary": "#346bf1",
    "--primary-foreground": "#ffffff",
    "--ring": "#3b82f6",
    "--info": "#3b82f6",
    "--success": "#10b981",
    "--warning": "#f59e0b",
    "--destructive": "#ef4444",
    ...FONTS,
  },
  light: {
    "--background": "#ffffff",
    "--foreground": "#18181b",
    "--muted-foreground": "#62626b",
    "--primary": "#1b4ed8",
    "--primary-foreground": "#ffffff",
    "--ring": "#1b4ed8",
    "--info": "#3b82f6",
    "--success": "#10b981",
    "--warning": "#d97706",
    "--destructive": "#dc2626",
    ...FONTS,
  },
};

export function defaultTheme(appearance: "light" | "dark"): SmartUiTheme {
  return { appearance, variables: { ...DEFAULT_VARIABLES[appearance] } };
}

const withDefaults = (theme: SmartUiTheme): SmartUiTheme => ({
  appearance: theme.appearance,
  variables: { ...DEFAULT_VARIABLES[theme.appearance], ...theme.variables },
});

/** Post this to a loaded figure frame to change its theme without reloading it. */
export function themeMessage(theme?: SmartUiTheme) {
  const resolved = theme && withDefaults(theme);
  return {
    jsonrpc: "2.0",
    method: THEME_METHOD,
    params: { theme: resolved?.appearance, styles: { variables: resolved?.variables } },
  } as const;
}

function readMessage(data: unknown, method: string): Record<string, unknown> | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const message = data as Record<string, unknown>;
  if (message.jsonrpc !== "2.0" || message.method !== method) return undefined;
  return typeof message.params === "object" && message.params !== null
    ? (message.params as Record<string, unknown>)
    : undefined;
}

/** The content height a figure frame reports, so the host can size it. */
export function readContentHeight(data: unknown): number | undefined {
  const height = readMessage(data, SIZE_METHOD)?.height;
  return typeof height === "number" && Number.isFinite(height) && height > 0 ? height : undefined;
}

/** The web address a tapped link asks the host to open. Only http and https are returned. */
export function readLinkRequest(data: unknown): string | undefined {
  const url = readMessage(data, OPEN_LINK_METHOD)?.url;
  return typeof url === "string" && /^https?:\/\/[^\s/?#]+/i.test(url) ? url : undefined;
}

// Figure pages use a minimal document layout. A flow root keeps content margins inside the
// body, so its measured height can shrink after a disclosure closes or the viewport widens.
const DOCUMENT_CSS = `
  html { background: var(--background); color: var(--foreground); }
  body { display: flow-root; margin: 0; font: 14px/1.5 var(--font-sans); }
  :where(pre, code, kbd, samp) { font-family: var(--font-mono); }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: -2px; }
`;

function themeRule(theme: SmartUiTheme): string {
  const declarations = Object.entries(theme.variables)
    .filter(([name]) => /^--[a-z0-9-]+$/.test(name))
    .map(([name, value]) => `${name}:${value.replace(/[;{}<>]/g, "")};`)
    .join("");
  return `:root{color-scheme:${theme.appearance === "light" ? "light" : "dark"};${declarations}}`;
}

/** The source of the runtime script that sends figure events and applies host theme changes. */
const FRAME_SCRIPT = `(() => {
  const themeStyle = document.getElementById("smartui-host-theme");

  function send(method, params) {
    const message = { jsonrpc: "2.0", method, params };
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    } else if (parent !== window) {
      parent.postMessage(message, "*");
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== parent) return;
    const message = event.data;
    if (message?.jsonrpc !== "2.0" || message.method !== "${THEME_METHOD}") return;
    const params = message.params;
    if (params?.theme === undefined) {
      themeStyle.textContent = "";
      return;
    }
    const variables = params.styles?.variables;
    if (params.theme !== "light" && params.theme !== "dark") return;
    if (!variables || typeof variables !== "object") return;
    const declarations = Object.entries(variables)
      .filter(([name, value]) => /^--[a-z0-9-]+$/.test(name) && typeof value === "string")
      .map(([name, value]) => name + ":" + value.replace(/[;{}<>]/g, "") + ";")
      .join("");
    themeStyle.textContent = ":root{color-scheme:" + params.theme + ";" + declarations + "}";
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || (parent === window && !window.ReactNativeWebView)) return;
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#")) return;
    event.preventDefault();
    if (!event.isTrusted) return;
    try {
      const url = new URL(href, document.baseURI);
      if (url.protocol === "https:" || url.protocol === "http:") {
        send("${OPEN_LINK_METHOD}", { url: url.href });
      }
    } catch {
      // Ignore invalid destinations.
    }
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    let lastHeight = 0;
    const measure = () => {
      const body = document.body;
      const root = document.documentElement;
      const padding = parseFloat(getComputedStyle(root).paddingBottom) || 0;
      const height = Math.ceil(body.getBoundingClientRect().top + window.scrollY + body.scrollHeight + padding);
      if (height <= 0 || height === lastHeight) return;
      lastHeight = height;
      send("${SIZE_METHOD}", { height });
    };
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(measure);
      observer.observe(document.body);
    }
    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    measure();
  });
})();`;

/** The theme stylesheet and script that go in a figure page's head. */
export function bootstrapMarkup(theme?: SmartUiTheme): string {
  const system = `${themeRule(defaultTheme("dark"))}@media (prefers-color-scheme: light){${themeRule(defaultTheme("light"))}}`;
  const initial = theme ? themeRule(withDefaults(theme)) : "";
  return `<style>${system}${DOCUMENT_CSS}</style><style id="smartui-host-theme">${initial}</style><script>${FRAME_SCRIPT}</script>`;
}
