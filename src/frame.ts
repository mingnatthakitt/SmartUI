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
  return { appearance, variables: DEFAULT_VARIABLES[appearance] };
}

const withDefaults = (theme: SmartUiTheme): SmartUiTheme => ({
  appearance: theme.appearance,
  variables: { ...DEFAULT_VARIABLES[theme.appearance], ...theme.variables },
});

/** Post this to a loaded figure frame to change its theme without reloading it. */
export function themeMessage(theme: SmartUiTheme) {
  const { appearance, variables } = withDefaults(theme);
  return {
    jsonrpc: "2.0",
    method: THEME_METHOD,
    params: { theme: appearance, styles: { variables } },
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
  return typeof url === "string" && /^https?:\/\//i.test(url) ? url : undefined;
}

const BASE_CSS =
  "html{box-sizing:border-box;padding:8px;background:var(--background);color:var(--foreground);font-family:var(--font-sans);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;scrollbar-width:none}" +
  "html::-webkit-scrollbar{display:none}body{margin:0}code,kbd,pre,samp{font-family:var(--font-mono)}" +
  // Focus outlines paint inside the element, so the frame edge never clips them.
  ":where(:focus-visible){outline:2px solid var(--ring)}:focus-visible{outline-width:2px!important;outline-offset:-2px!important}";

const rootRule = ({ appearance, variables }: SmartUiTheme): string =>
  `:root{color-scheme:${appearance};${Object.entries(variables)
    .map(([name, value]) => `${name}:${value};`)
    .join("")}}`;

// In a WebView there is no parent frame, so links keep their normal behavior and no height is posted.
const BOOTSTRAP_SCRIPT = `(function(){var s=document.getElementById("smartui-theme"),n=0,b=${JSON.stringify(BASE_CSS)};function a(t){if(!t||typeof t!=="object"||!t.variables||typeof t.variables!=="object")return;var c=":root{color-scheme:"+(t.appearance==="light"?"light":"dark")+";";for(var k in t.variables){if(/^--[a-z0-9-]+$/.test(k))c+=k+":"+String(t.variables[k]).replace(/[;{}<>]/g,"")+";";}s.textContent=c+"}"+b;}window.addEventListener("message",function(e){var d=e.data,p=d&&d.params;if(d&&d.jsonrpc==="2.0"&&d.method===${JSON.stringify(THEME_METHOD)}&&p&&p.styles)a({appearance:p.theme,variables:p.styles.variables});});document.addEventListener("click",function(e){var l=e.isTrusted?e.composedPath().find(function(t){return t&&t.matches&&t.matches("a[href]");}):null,u;if(!l)return;try{u=new URL(l.getAttribute("href"),document.baseURI);}catch(x){return;}if(!/^https?:$/.test(u.protocol)||u.href.split("#")[0]===location.href.split("#")[0])return;if(window.parent!==window){e.preventDefault();window.parent.postMessage({jsonrpc:"2.0",id:"smartui-link-"+(++n),method:${JSON.stringify(OPEN_LINK_METHOD)},params:{url:u.href}},"*");}else{l.setAttribute("target","_blank");l.setAttribute("rel","noopener");}},true);if(window.parent!==window){var h,o,z=function(){var r=document.documentElement,v=Math.ceil(r.scrollHeight>r.clientHeight?r.scrollHeight:r.getBoundingClientRect().height);if(v===h)return;h=v;window.parent.postMessage({jsonrpc:"2.0",method:${JSON.stringify(SIZE_METHOD)},params:{height:v}},"*");};if(window.ResizeObserver){o=new ResizeObserver(z);o.observe(document.documentElement);}document.addEventListener("DOMContentLoaded",function(){if(o&&document.body)o.observe(document.body);z();});window.addEventListener("load",z);}})();`;

/** The theme stylesheet and script that go in a figure page's head. */
export function bootstrapMarkup(theme?: SmartUiTheme): string {
  const css = theme
    ? `${rootRule(withDefaults(theme))}${BASE_CSS}`
    : `${rootRule(defaultTheme("dark"))}@media (prefers-color-scheme: light){${rootRule(defaultTheme("light"))}}${BASE_CSS}`;
  return `<style id="smartui-theme">${css}</style><script>${BOOTSTRAP_SCRIPT}</script>`;
}
