# SmartUI

Answers you can look at. A model draws diagrams, charts, dashboards, photo lists, trip plans and tappable drawings inside its reply, and your app renders them in a sandboxed frame.

SmartUI is not tied to one model provider or UI framework. It has no dependencies. The only thing a figure loads from the network is [photos from Wikimedia](#photos).

> Early extraction: the core works, but there is no package on a registry, no build step and no framework wrapper yet. See [What is left to do](#what-is-left-to-do).

![A chat reply with a diagram drawn between its paragraphs](./docs/screenshots/in-app.png)

The screenshots that show a full chat app come from the app SmartUI was first built in. The toggle, sidebar and composer are that app's, not part of this library.

## What it can draw

| Diagrams | Dashboards |
| --- | --- |
| ![Three model designs drawn as connected diagrams](./docs/screenshots/diagrams.png) | ![A support dashboard with stat tiles, a line chart and bar lists](./docs/screenshots/dashboard.png) |

| Charts | Trips and schedules | Labelled drawings |
| --- | --- | --- |
| ![Bar lists and a line chart](./docs/screenshots/charts.png) | ![A day-by-day trip timeline with a photo of each place](./docs/screenshots/trip.png) | ![A labelled bicycle drawing with part details](./docs/screenshots/drawing.png) |

### Photos

A model cannot know image addresses, so it writes the name of an English Wikipedia article, as in `<img data-wiki="ETH Zurich">`. The figure asks Wikipedia for that article's lead photo, which suits programs, places, hotels and other things worth comparing side by side. Only photos from Wikimedia Commons are shown, so an item may have none. Tapping a photo asks your app to open its Commons page, which names the author and licence.

![A list of universities, each with a photo, a few facts and a link](./docs/screenshots/photo-list.png)

### Interactive

Option cards put a reply in the message box, quizzes mark the pick and show why, walkthroughs and flashcards step one at a time, and tapping a part of a drawing highlights it.

| Option cards and quizzes | Steps and timelines | Tappable parts |
| --- | --- | --- |
| ![A selected option card above an answered quiz](./docs/screenshots/choices.png) | ![A timeline and a flashcard with its answer open](./docs/screenshots/steps.png) | ![A drivetrain drawing with the chain highlighted](./docs/screenshots/parts.png) |

### Themes and phones

Figures follow your theme, light or dark, and reflow at phone width:


<p>
  <img src="./docs/screenshots/trip-light.png" alt="The trip timeline with photos in a light theme" width="420">
  <img src="./docs/screenshots/dashboard-phone.png" alt="The dashboard at phone width" width="240">
  <img src="./docs/screenshots/choices-phone.png" alt="Option cards and a quiz in a light theme at phone width" width="240">
</p>

Photos in these screenshots come from Wikimedia Commons. Each link names the author and licence: [Kiyomizu-dera](https://commons.wikimedia.org/wiki/File:Kiyomizu.jpg), [Nishiki Market](https://commons.wikimedia.org/wiki/File:Nishiki_Ichiba_by_matsuyuki.jpg), [Gion](https://commons.wikimedia.org/wiki/File:150124_Gion_Kyoto_Japan01s3.jpg), [Pontocho](https://commons.wikimedia.org/wiki/File:Pontocho_by_Wolfiewolf_in_Nabeyacho,_Kyoto.jpg), [Fushimi Inari](https://commons.wikimedia.org/wiki/File:Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine,_Kyoto,_Japan.jpg), [ETH Zurich](https://commons.wikimedia.org/wiki/File:ETH_Z%C3%BCrich_-_Hauptgeb%C3%A4ude_-_Unispital_2012-07-30_07-57-03_ShiftN.jpg), [King's College Chapel](https://commons.wikimedia.org/wiki/File:KingsCollegeChapel.jpg), [Yasuda Auditorium](https://commons.wikimedia.org/wiki/File:2024_Yasuda_Auditorium_-_Tokyo_University.jpg).

## How it works

There are no custom elements or web components. The model writes ordinary HTML using a small set of class names inside a ` ```figure ` code fence, and SmartUI turns that fragment into a complete page for an iframe or WebView.

| Piece | Where | What it does |
| --- | --- | --- |
| Model guide | [`src/guide.ts`](./src/guide.ts) | Instructions that teach a model when to draw and which classes to use |
| Stylesheet | [`src/figure.ts`](./src/figure.ts) | The look of those classes |
| Five small scripts | [`src/figure.ts`](./src/figure.ts) | Highlight a tapped part, load photos, page through steps, request a reply, fit labels |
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

The source is TypeScript. Until there is a published package, copy `src/` into your project or build it with your own bundler.

### 1. Ask the model for figures

Give users a switch. When it is on, append the guide to the message you send to the model (or to the system prompt).

```ts
import { FIGURE_GUIDE } from "./smartui/index.ts";

const prompt = smartUiOn ? `${userMessage}\n\n${FIGURE_GUIDE}` : userMessage;
```

### 2. Find figure blocks in the reply

In your Markdown renderer, treat a fenced block whose language is `figure` (`FIGURE_FENCE_LANGUAGE`) as a figure. While the reply is streaming, show a placeholder and render only once the closing fence has arrived.

### 3. Render each figure in a sandbox

```ts
import { buildFigureDocument, defaultTheme } from "./smartui/index.ts";

const frame = document.createElement("iframe");
frame.setAttribute("sandbox", "allow-scripts");
frame.srcdoc = buildFigureDocument(fragment, defaultTheme("dark"));
```

### 4. Listen to the frame

Only trust messages whose `event.source` is a frame you created.

```ts
import { readContentHeight, readFigureReply, readLinkRequest } from "./smartui/index.ts";

addEventListener("message", (event) => {
  if (event.source !== frame.contentWindow) return;
  const height = readContentHeight(event.data);
  if (height) frame.style.height = `${height}px`;
  const reply = readFigureReply(event.data);
  if (reply) fillMessageBox(reply);
  const url = readLinkRequest(event.data);
  if (url) confirmAndOpen(url);
});
```

`fillMessageBox` and `confirmAndOpen` are yours to write.

## Theme

Pass `{ appearance, variables }` to `buildFigureDocument`. Anything you leave out keeps its default. To change the theme of a loaded figure, post `themeMessage(theme)` to its frame.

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
- The page's content security policy allows two kinds of network request: Wikipedia page summaries (`https://en.wikipedia.org/api/rest_v1/page/summary/`) and images from `upload.wikimedia.org` and `thumb.wikimedia.org`. Scripts, fonts and everything else cannot load from outside. Widening the policy lets figure code send data to other hosts.
- When a figure shows photos, Wikimedia receives the article titles and the viewer's IP address.
- Never send a reply automatically. Put it in the message box and let the person send it. A script inside a figure can post a reply without a click.
- Show the address before opening a link. A script inside a figure can request one too.
- The policy does not stop a frame from navigating itself. Watch for unexpected navigation if that matters in your app.
- If your own page has a content security policy, an `srcdoc` frame inherits it. It must allow inline scripts and styles, or figures will not work. For photos it must also allow the summary address in `connect-src` and the two image hosts in `img-src`.

## WebViews

In React Native, pass the page from `buildFigureDocument` to a WebView. A reply arrives through `onMessage` as a JSON string, so parse it before calling `readFigureReply`. The height and link messages are only sent to a parent frame: measure the height with your own injected script, and open links from the WebView's navigation callback, blocking other navigation there.

## What is left to do

- Pick a package name that is free to use, then add a build that emits JavaScript and type declarations.
- A `<smart-ui>` custom element that wraps the sandbox and messages, then thin React and React Native components over the same core.
- Tests that run the guide against real models and check what they draw.

## Tests

```bash
npm test
```

## License

[MIT](./LICENSE). The code was extracted from an app built on an MIT-licensed project, and its copyright notice is kept in the license file.
