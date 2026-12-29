# SmartUI

Answers you can look at. A model draws diagrams, charts, dashboards, photo lists, trip plans and tappable drawings inside its reply, and your app renders them in a sandboxed frame.

SmartUI works with any model provider that can return Markdown and has no runtime dependencies in the core library. Use it in a chat, a report, a learning app, or anywhere else you can render a figure. [Wikimedia photos](#photos) are optional.

![An assistant reply with interactive diagrams between paragraphs](./docs/screenshots/in-app.png)

This screenshot shows SmartUI in its original host app. Your app supplies its own sidebar, composer, and controls.

<img src="./docs/screenshots/kmeans-knn.webp" alt="Two apps explaining k-means vs. KNN side by side: on the left a popular AI chat app draws one clustering picture, on the right SmartUI draws the steps of both algorithms" />

<sub>A popular AI chat app (left) and np-code with SmartUI (right), on k-means clustering vs. KNN classification.</sub>

## Install the agent skill

Run this from the app you want to integrate with SmartUI:

```bash
npx skills add mingnatthakitt/SmartUI --skill smartui
```

Then ask your agent to “Use the SmartUI skill to add interactive figures to this app.” The skill guides the agent through installing the runtime, configuring the model prompt, rendering figure blocks, and connecting replies to your app. It works with an app you can edit or extend through a renderer plugin.

Electron apps render SmartUI inside their existing web frontend. The skill includes an [Electron integration recipe](./skills/smartui/references/electron.md) for figure rendering, draft replies, and confirmed external links.

## What it can draw

| Diagrams | Dashboards |
| --- | --- |
| [<img src="./docs/screenshots/diagrams.png" alt="Three model designs drawn as connected diagrams" width="360">](./docs/screenshots/diagrams.png) | [<img src="./docs/screenshots/dashboard.png" alt="A support dashboard with stat tiles, a line chart and bar lists" width="360">](./docs/screenshots/dashboard.png) |

| Charts | Trips and schedules | Labelled drawings |
| --- | --- | --- |
| [<img src="./docs/screenshots/charts.png" alt="Bar lists and a line chart" width="240">](./docs/screenshots/charts.png) | [<img src="./docs/screenshots/trip.png" alt="A day-by-day trip timeline with a photo of each place" width="240">](./docs/screenshots/trip.png) | [<img src="./docs/screenshots/drawing.png" alt="A labelled bicycle drawing with part details" width="240">](./docs/screenshots/drawing.png) |

### Photos

A model cannot know image addresses, so it writes the name of an English Wikipedia article, as in `<img data-wiki="ETH Zurich">`. The figure asks Wikipedia for that article's lead photo, which suits programs, places, hotels and other things worth comparing side by side. Only photos from Wikimedia Commons are shown, so an item may have none. Tapping a photo asks your app to open its Commons page, which names the author and licence.

![A list of universities, each with a photo, a few facts and a link](./docs/screenshots/photo-list.png)

### Interactive

Option cards put a reply in the message box, quizzes mark the pick and show why, walkthroughs and flashcards step one at a time, and tapping a part of a drawing highlights it.

An explorer lets the reader move a slider or pick a case and watch a graph, its formula and its results update. The model describes it in attributes such as `data-fn="1/x^p"`, and SmartUI's own script reads those formulas and draws it, so no script from the model runs.

The same attributes work on any drawing: tapping a shape sets a variable, and `data-bind` moves, resizes or tints a shape from a formula. For drawings no template fits, the guide describes free SVG: curved arrows, tinted node shapes, dashed groups and tone-colored labels.

<img src="./docs/screenshots/explorer.png" alt="A graph of 1/x² with a slider for the upper limit, an integral and the accumulated area" width="520">
<img src="./docs/screenshots/explorer-phone.png" alt="A limit explorer at phone width with a slider for the exponent k" width="260">

| Option cards and quizzes | Steps and timelines | Tappable parts |
| --- | --- | --- |
| [<img src="./docs/screenshots/choices.png" alt="A selected option card above an answered quiz" width="240">](./docs/screenshots/choices.png) | [<img src="./docs/screenshots/steps.png" alt="A timeline and a flashcard with its answer open" width="240">](./docs/screenshots/steps.png) | [<img src="./docs/screenshots/parts.png" alt="A drivetrain drawing with the chain highlighted" width="240">](./docs/screenshots/parts.png) |

### Themes and phones

Figures follow your theme, light or dark, and reflow at phone width:


<p>
  <img src="./docs/screenshots/trip-light.png" alt="The trip timeline with photos in a light theme" width="420">
  <img src="./docs/screenshots/dashboard-phone.png" alt="The dashboard at phone width" width="240">
  <img src="./docs/screenshots/choices-phone.png" alt="Option cards and a quiz in a light theme at phone width" width="240">
</p>

Photos in these screenshots come from Wikimedia Commons. Each link names the author and licence: [Kiyomizu-dera](https://commons.wikimedia.org/wiki/File:Kiyomizu.jpg), [Nishiki Market](https://commons.wikimedia.org/wiki/File:Nishiki_Ichiba_by_matsuyuki.jpg), [Gion](https://commons.wikimedia.org/wiki/File:150124_Gion_Kyoto_Japan01s3.jpg), [Pontocho](https://commons.wikimedia.org/wiki/File:Pontocho_by_Wolfiewolf_in_Nabeyacho,_Kyoto.jpg), [Fushimi Inari](https://commons.wikimedia.org/wiki/File:Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine,_Kyoto,_Japan.jpg), [ETH Zurich](https://commons.wikimedia.org/wiki/File:ETH_Z%C3%BCrich_-_Hauptgeb%C3%A4ude_-_Unispital_2012-07-30_07-57-03_ShiftN.jpg), [King's College Chapel](https://commons.wikimedia.org/wiki/File:KingsCollegeChapel.jpg), [Yasuda Auditorium](https://commons.wikimedia.org/wiki/File:2024_Yasuda_Auditorium_-_Tokyo_University.jpg).

## How it works

The model writes ordinary HTML using a small set of class names inside a ` ```figure ` code fence, and SmartUI turns that fragment into a complete page for an iframe or WebView.

| Piece | Where | What it does |
| --- | --- | --- |
| Model guide | [`src/guide.ts`](./src/guide.ts) | Instructions that teach a model when to draw and which classes to use |
| Stylesheet | [`src/figure.ts`](./src/figure.ts) | The look of those classes |
| Figure scripts | [`src/figure.ts`](./src/figure.ts) | Highlight a tapped part, load photos, page through steps, request a reply, fit labels |
| Explorer script | [`src/explorer.ts`](./src/explorer.ts) | Read formulas, draw graphs and follow sliders and buttons |
| Page builder | [`src/figure.ts`](./src/figure.ts) | Wraps a fragment with a restrictive content security policy and arrow markers |
| Frame bridge | [`src/frame.ts`](./src/frame.ts) | Applies your theme, reports height, asks your app to open links |

The guide and the stylesheet share the class names. Change them together and ship them as one version.

## Try it

Needs Node 22.18 or newer. Nothing to install.

```bash
npm run example
```

Then open <http://localhost:4173>. The sample figures are in [`examples/samples.html`](./examples/samples.html), and [`examples/host.html`](./examples/host.html) is a complete host page.

## Add it to your app

Install the runtime from Git. Add `#<commit-or-tag>` to pin a revision.

```bash
npm install git+https://github.com/mingnatthakitt/SmartUI.git
```

### 1. Ask the model for figures

Append `FIGURE_GUIDE` to your app's model instructions for requests that support figures.

```ts
import { FIGURE_GUIDE } from "@mingnatthakitt/smartui";

const instructions = smartUiOn
  ? [systemInstructions, FIGURE_GUIDE].filter(Boolean).join("\n\n")
  : systemInstructions;
```

### 2. Find the completed figure blocks

In the Markdown renderer, match fenced code blocks whose language is exactly `FIGURE_FENCE_LANGUAGE`. Render the HTML between the fences in place, with the rest of the answer rendered as regular Markdown. Hold a figure while streaming until its closing fence arrives. If your parser cannot identify a closing fence, wait for message completion and check the source before rendering.

### 3. Render in your app

For plain web apps, register the `<smart-ui>` element and assign the fragment from the Markdown renderer.

```ts
import { defineSmartUi } from "@mingnatthakitt/smartui/web";

defineSmartUi();
const figure = document.createElement("smart-ui");
figure.title = "Interactive figure";
figure.fragment = fragment;
figure.addEventListener("smartui-reply", ({ detail }) => setDraft(detail));
figure.addEventListener("smartui-link", ({ detail }) => confirmAndOpen(detail));
container.append(figure);
```

For React, use the component. In React Native, install `react-native-webview` in your app and change the import to `@mingnatthakitt/smartui/react-native`.

```tsx
import { SmartUiFigure } from "@mingnatthakitt/smartui/react";

<SmartUiFigure
  fragment={fragment}
  title="Interactive figure"
  onReply={setDraft}
  onLink={confirmAndOpen}
/>
```

`setDraft` updates the existing draft without submitting it. `confirmAndOpen` shows and confirms the URL before opening. If your app uses a different renderer, call `buildFigureDocument(fragment, theme)` and load the result in a sandboxed iframe or WebView. For an iframe you manage, verify `event.source === frame.contentWindow` before decoding messages.

### Formulas

A figure draws MathML, which the browser renders itself, but not LaTeX. The guide asks the model to write LaTeX in the reply text between dollar signs, so typeset it in your Markdown renderer (for example with KaTeX) or edit that line of the guide.

## Theme

Pass `{ appearance, variables }` as the component or element’s `theme`, or as the second argument to `buildFigureDocument`. The component and element update the theme without reloading the figure. If you manage the iframe, post `themeMessage(theme)` to its window. Omit the theme to follow the system preference.

| Variable | Used for |
| --- | --- |
| `--background`, `--foreground`, `--muted-foreground` | Page and text. Surfaces and lines are mixed from these |
| `--primary`, `--primary-foreground`, `--ring` | Buttons, selection, focus |
| `--info`, `--success`, `--warning`, `--destructive` | The blue, green, orange and red tones |
| `--font-sans`, `--font-mono` | Text and labels. Fonts cannot be downloaded inside a figure |

## Messages

| Message from the frame | Read it with | Meaning |
| --- | --- | --- |
| `ui/notifications/size-changed` | `readContentHeight` | Resize the frame |
| `ui/open-link` | `readLinkRequest` | The user tapped a web link |
| `smartui-reply` | `readFigureReply` | Put this text (2000 characters at most) in the message box |

The theme goes the other way as `ui/notifications/host-context-changed`.

## Security

A figure is model output, and models can repeat text they read elsewhere. Treat it as untrusted.

- Keep the frame sandboxed. **Never add `allow-same-origin`.**
- The figure CSP runs SmartUI’s built-in scripts by hash and permits Wikipedia page summaries and images from Wikimedia. Keep those restrictions when embedding figures.
- When a figure shows photos, Wikimedia receives the article titles and the viewer's IP address.
- Put reply requests in the message box and let the person send them.
- Show the address and get confirmation before opening a link.
- The policy does not stop a frame from navigating itself. Watch for unexpected navigation if that matters in your app.
- An `srcdoc` frame inherits your host page’s CSP. The inherited policy must permit the built-in scripts and inline styles. For photos it must also permit `https://en.wikipedia.org/api/rest_v1/page/summary/` in `connect-src` and `https://upload.wikimedia.org` and `https://thumb.wikimedia.org` in `img-src`.

## Development

Use Node 22.18 or newer to run the source demo and checks.

```bash
npm ci
npm run build
npm test
```

Run the model-output checks against an OpenAI-compatible chat completions endpoint. Set `SMARTUI_EVAL_API_KEY` in the environment if the endpoint requires it.

```bash
SMARTUI_EVAL_URL=https://your-provider.example/v1/chat/completions \
SMARTUI_EVAL_MODELS=your-model npm run eval:models
```

The checks request a chart, diagram, and choice from each model and verify the figure fences and expected markup.

## License

[Apache License 2.0](./LICENSE). Wikimedia images retain the licenses listed on their file pages.
