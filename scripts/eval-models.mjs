import { FIGURE_FENCE_LANGUAGE, FIGURE_GUIDE } from "../dist/index.js";

const { SMARTUI_EVAL_URL, SMARTUI_EVAL_MODELS, SMARTUI_EVAL_API_KEY } = process.env;
const models = SMARTUI_EVAL_MODELS?.split(",").map((name) => name.trim()).filter(Boolean);
if (!SMARTUI_EVAL_URL || !models?.length) {
  console.error("Set SMARTUI_EVAL_URL (a chat completions endpoint) and SMARTUI_EVAL_MODELS (comma-separated model names).");
  process.exit(1);
}

const cases = [
  {
    name: "bar chart",
    prompt: "Show these counts in an inline SmartUI bar chart: tea 12, coffee 20, and juice 5.",
    markers: [
      /<div\b[^>]*class=["'][^"']*\bbar\b/,
      /--value:\s*60(?:\.0+)?%/, /--value:\s*100(?:\.0+)?%/, /--value:\s*25(?:\.0+)?%/,
      /<b>\s*12\s*(?:orders|counts?)?\s*<\/b>/i,
      /<b>\s*20\s*(?:orders|counts?)?\s*<\/b>/i,
      /<b>\s*5\s*(?:orders|counts?)?\s*<\/b>/i,
    ],
  },
  {
    name: "connected diagram",
    prompt: "Draw an inline SmartUI SVG diagram: a Request enters a Queue, and the Queue feeds a Worker.",
    markers: [/<svg\b/, /<path\b[^>]*class="[^"]*\blink\b/, /Request/i, /Queue/i, /Worker/i],
  },
  {
    name: "reply choice",
    prompt: "Give me two inline SmartUI options, one to draft an outline and one to draft a title. Let me select one and queue it as my next reply.",
    markers: [/class="[^"]*\bchoices\b/, /type="radio"[\s\S]*type="radio"/, /<button\b[^>]*\bdata-reply\b/],
  },
];

const {
  open: figureOpener,
  all: completeFigures,
} = {
  open: new RegExp("^ *```" + FIGURE_FENCE_LANGUAGE + "[ \t]*$", "gm"),
  all: new RegExp("^ *```" + FIGURE_FENCE_LANGUAGE + "[ \t]*\\r?\\n([\\s\\S]*?)^ *```[ \t]*$", "gm"),
};

async function run(model, scenario) {
  const response = await fetch(SMARTUI_EVAL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(SMARTUI_EVAL_API_KEY ? { Authorization: `Bearer ${SMARTUI_EVAL_API_KEY}` } : {}),
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: FIGURE_GUIDE },
        { role: "user", content: scenario.prompt },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const result = await response.json();
  const text = result.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("Missing response text");

  const figures = Array.from(text.matchAll(completeFigures), ([, fragment]) => fragment);
  if (figures.length !== Array.from(text.matchAll(figureOpener)).length) {
    throw new Error("Unclosed figure fence");
  }
  if (figures.some((figure) => /<[\s/]*(?:script|html|head|body|!doctype)\b/i.test(figure))) {
    throw new Error("Figure contains a script or full-document markup");
  }
  if (!figures.some((figure) => scenario.markers.every((marker) => marker.test(figure)))) {
    throw new Error("Expected figure markup or values missing");
  }
}

for (const model of models) {
  for (const scenario of cases) {
    try {
      await run(model, scenario);
      console.log(`PASS ${model} · ${scenario.name}`);
    } catch (error) {
      console.error(`FAIL ${model} · ${scenario.name} · ${error.message}`);
      process.exitCode = 1;
    }
  }
}
