# SmartUI in Electron

## Connect the renderer

1. Add `@mingnatthakitt/smartui` to the Electron renderer workspace using the [runtime install instructions](integration.md#install-the-runtime). Let the existing renderer bundler include SmartUI in the packaged app. If there is no bundler, ship the compiled ESM modules as renderer assets and import them with relative paths.
2. In the process or service that builds the model request, add `FIGURE_GUIDE` for responses that the renderer can display. If the app delegates model requests to a backend, add the guide at that backend's existing prompt assembly point.
3. In the renderer's Markdown code-block hook, mount SmartUI for completed assistant `figure` fences. Use `@mingnatthakitt/smartui/react` in a React renderer, `@mingnatthakitt/smartui/web` in another browser renderer, or the [custom iframe recipe](integration.md#custom-desktop-or-web-renderers) if the app manages its own frames. Wire replies to the renderer's draft action. Keep normal Markdown and incomplete fences on the existing render path.
4. Keep the figure in an iframe with `sandbox="allow-scripts"`. Keep the BrowserWindow sandbox and context isolation enabled, with Node integration disabled. The figure uses the renderer layer's ordinary web APIs. Reuse the app's trusted link-opening flow if it already validates the sender, restricts URLs to HTTP(S), and asks before opening the link.

## Add a link handler if the app needs one

Use one narrowly scoped preload API and register its handler once in the main process. Add the method to the existing preload bridge, or set `webPreferences.preload` to the absolute path of your preload file when creating the chat window. Keep Node integration in subframes disabled. The figure iframe communicates with the top-level renderer through SmartUI's events.

**Renderer (web element)**

```ts
import { defineSmartUi } from "@mingnatthakitt/smartui/web";

defineSmartUi();
const figure = document.createElement("smart-ui");
figure.title = "SmartUI figure";
figure.fragment = completedFenceContent;
figure.addEventListener("smartui-reply", ({ detail }) => setDraft(detail));
figure.addEventListener("smartui-link", ({ detail }) => {
  void window.smartUiLinks.confirmAndOpen(detail).catch(reportError);
});
figureSlot.append(figure);
```

With the React component, pass the same callbacks as `onReply` and `onLink`. In TypeScript, add the `smartUiLinks` API to the renderer's existing `Window` declaration. Use the host's existing error handler for `reportError`.

**Preload (CommonJS)**

```js
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("smartUiLinks", {
  confirmAndOpen: (url) => ipcRenderer.invoke("smartui:open-link", url),
});
```

**Main process (CommonJS)**

Here `trustedRendererUrl` is the exact entry URL the app normally loads into its chat window. Set it from the app's own configuration for development and for production. If the app uses multiple pages or windows, check the app's known chat windows and trusted renderer locations.

```js
const { dialog, ipcMain, shell } = require("electron");

ipcMain.handle("smartui:open-link", async (event, value) => {
  const sender = event.senderFrame;
  if (
    event.sender !== chatWindow.webContents ||
    !sender ||
    sender !== chatWindow.webContents.mainFrame ||
    sender.url !== trustedRendererUrl ||
    typeof value !== "string"
  ) return;

  let url;
  try {
    url = new URL(value);
  } catch {
    return;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return;

  const { response } = await dialog.showMessageBox(chatWindow, {
    type: "question",
    message: "Open this link in your browser?",
    detail: url.href,
    buttons: ["Cancel", "Open"],
    defaultId: 0,
    cancelId: 0,
  });
  if (response === 1) await shell.openExternal(url.href);
});
```

## Verify the desktop build

- Run the app in development and verify the packaged build separately. Use the [static test message](integration.md#test-the-host) in the actual chat renderer so you can check Markdown, streaming, and draft interactions independently of the model.
- In the packaged app, clicking a link should show its destination. Cancel should leave the app in place. Open should use the system browser.
- If figures load but controls are inactive, check the figure's console for Content Security Policy errors. An iframe created with `srcdoc` inherits the renderer's CSP. The figure's own CSP permits the SmartUI runtime scripts by hash. A host with a strict inherited CSP can serve figures from a dedicated renderer origin with a figure-specific CSP and keep the iframe sandboxed. Keep the main renderer's CSP and the Electron security settings in place.

[Electron security guide](https://www.electronjs.org/docs/latest/tutorial/security)
