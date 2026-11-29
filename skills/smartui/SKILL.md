---
name: smartui
description: Integrate SmartUI into an existing chat or other application to render diagrams, charts, dashboards, timelines, quizzes, photo lists, and interactive choices from model replies. Use for Electron, web, React, React Native, or custom hosts that need the SmartUI prompt guide, figure fences, and sandboxed rendering.
license: Apache-2.0
compatibility: Git and a JavaScript package manager to install the library. Rendering needs a sandboxed iframe or an isolated WebView.
---

# Integrate SmartUI

Use the app's existing model provider, Markdown renderer, and draft or input state. Work in the app's repository or through its supported renderer plugin API. Install the SmartUI runtime in the part of the project that renders figures.

1. Trace one response from model request to the component that renders it. Find where instructions are composed, where assistant text and streaming state enter the Markdown renderer, and which action writes a draft or opens a link. In a non-chat app, identify the equivalent output and interaction callbacks.
2. Add the runtime using the project's package manager and a SmartUI Git revision. Install it in the workspace package that owns the renderer. See [Integration examples](references/integration.md) for install commands and framework examples. For an Electron app, follow the [Electron recipe](references/electron.md) for the renderer, preload, and main process.
3. Import `FIGURE_GUIDE` from the same runtime version you render with. Append it to the model instructions only when this response supports SmartUI. Use the provider's existing system or developer instruction field where available. For developer-authored figures, supply the HTML fragment directly.
4. In the Markdown renderer, recognize the exact `FIGURE_FENCE_LANGUAGE` language on assistant code blocks and pass the fragment inside that fence to SmartUI. Preserve surrounding Markdown, user-authored code, and other fenced code blocks. While streaming, use a placeholder until the response completes unless the parser can confirm the fence has closed. If a finished response contains an unclosed fence, show the original block as code.
5. Use `SmartUiFigure` for React or React Native, `<smart-ui>` for web frontends, or `buildFigureDocument` for a custom iframe or WebView renderer. Keep generated HTML in the figure's sandbox. Route replies to the existing draft state without submitting. Route link requests through the app's confirmation UI. Use the app's light or dark theme and give each figure an accessible title. If the host offers only a prompt setting and renders plain Markdown, use its normal Markdown output until a renderer extension is available.
6. Test in the host app with a static figure before checking the configured model. Check mixed Markdown, a partial stream, multiple figures, reply buttons, link confirmation, theme changes, and a narrow viewport. See [Integration examples](references/integration.md) for a sample figure and the test checklist. Run the host's build and verify that the packaged renderer can load SmartUI too.
