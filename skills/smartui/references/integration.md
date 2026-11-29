# SmartUI integration examples

## Install the runtime

From the consuming app, use its existing package manager. For npm:

```sh
npm install git+https://github.com/mingnatthakitt/SmartUI.git
```

Pin the tested SmartUI revision with `#<commit-or-tag>` once you select it. Allow the dependency's build step when your package manager asks. The import name is `@mingnatthakitt/smartui`. The runtime builds from Git and does not require a registry release. On React Native, install and link `react-native-webview` using your framework's instructions (for example, `npx expo install react-native-webview` in an Expo app).

Use the recipe that matches the app's renderer. A desktop shell with a web frontend can use the same web components, with link handling adapted to the shell. For Electron, see the [Electron recipe](electron.md).

## Prompt and Markdown

```ts
import { FIGURE_FENCE_LANGUAGE, FIGURE_GUIDE } from "@mingnatthakitt/smartui";

const instructions = enabled
  ? [existingInstructions, FIGURE_GUIDE].filter(Boolean).join("\n\n")
  : existingInstructions;
```

Send `instructions` with the model request using the app's existing API. Use your Markdown library's fenced-code callback or token/AST hook and match its language to `FIGURE_FENCE_LANGUAGE`. Give SmartUI only the code node's original string value. A parser may turn an unfinished CommonMark fence into a valid code node, so check the parser's source ranges or wait for message completion and verify a closing fence in the source. Keep regular Markdown in the app's normal renderer.

## Plain web

```ts
import { defaultTheme } from "@mingnatthakitt/smartui";
import { defineSmartUi } from "@mingnatthakitt/smartui/web";

defineSmartUi();
const figure = document.createElement("smart-ui");
figure.title = "Choose what to explore next";
figure.theme = defaultTheme(appearance);
figure.fragment = completedFenceContent;
figure.addEventListener("smartui-reply", (event) => setDraft(event.detail));
figure.addEventListener("smartui-link", (event) => confirmAndOpen(event.detail));
figureSlot.replaceChildren(figure);
```

Update `figure.theme` when the app theme changes. Omit an explicit theme to follow the browser preference. Use one element per fence and remove it when its message unmounts.

## React and React Native

```tsx
import { SmartUiFigure } from "@mingnatthakitt/smartui/react";
// For a React Native app, import from "@mingnatthakitt/smartui/react-native".

<SmartUiFigure
  fragment={completedFenceContent}
  title="Choose what to explore next"
  theme={theme}
  onReply={setDraft}
  onLink={confirmAndOpen}
/>
```

In apps with server components, put the renderer and its event handlers in a client component. Use stable keys from the app's message and fenced-block identities. On platforms without a sandboxed renderer, keep the original code or provide a text fallback.

## Custom desktop or web renderers

Use the core exports if the app already manages its own iframe or runs a web frontend inside a desktop shell. The same approach works with a server-rendered app in any language. Import SmartUI in the browser-side module that mounts the figure.

```ts
import {
  buildFigureDocument, readContentHeight, readFigureReply, readLinkRequest,
} from "@mingnatthakitt/smartui";

const frame = document.createElement("iframe");
frame.title = "Interactive figure";
frame.setAttribute("sandbox", "allow-scripts");
frame.style.width = "100%";

const receive = (event: MessageEvent) => {
  if (event.source !== frame.contentWindow) return;
  const height = readContentHeight(event.data);
  if (height) frame.style.height = `${Math.min(height, 10_000)}px`;
  const reply = readFigureReply(event.data);
  if (reply) setDraft(reply);
  const url = readLinkRequest(event.data);
  if (url) confirmAndOpen(url);
};

window.addEventListener("message", receive);
frame.srcdoc = buildFigureDocument(completedFenceContent, theme);
figureSlot.append(frame);
// On unmount, remove the message listener and the iframe.
```

For a native WebView outside React Native, put the sandboxed iframe in a small host page and relay its validated events using the framework's native bridge. Grant bridge access to the host page only and restrict WebView navigation. If the host has no way to embed a sandboxed document, keep its regular text output.

## Test the host

Feed this assistant message into the real Markdown path with the model bypassed:

~~~~markdown
Start here.

```figure
<div class="card">
  <div class="heading">Next steps</div>
  <details><summary>More information</summary>This is inside a figure.</details>
  <button data-reply="Give me an example.">Give me an example</button>
  <a href="https://example.com/">Example link</a>
</div>
```

Continue here.
~~~~

- Both paragraphs stay in the normal Markdown renderer. Other code block languages and user-authored fences remain code.
- An unfinished figure does not mount. Multiple completed figures resize independently, including when a disclosure opens and closes.
- A button updates the draft without sending it. A link shows its URL and opens only if confirmed.
- Light and dark styles update without losing selections. Narrow screens keep labels and controls readable.
- The app can request a chart, diagram, or choice from its actual model and render the resulting figure on the same path.

Treat generated figure HTML as untrusted. Keep iframe sandbox permissions to `allow-scripts` without `allow-same-origin`. SmartUI uses hashes for its inline runtime scripts. The host page's CSP is inherited by `srcdoc` frames, so it must also permit the runtime's scripts and inline styles. If the host cannot permit those inside its own page, serve figures from a dedicated isolated renderer with a suitable CSP and keep the frame sandbox. Wikipedia photos are optional and need the Wikimedia hosts allowed by the built-in policy. Review the [SmartUI security notes](https://github.com/mingnatthakitt/SmartUI#security).
