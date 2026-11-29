import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";

import {
  buildFigureDocument,
  readContentHeight,
  readFigureReply,
  readLinkRequest,
  themeMessage,
} from "./index.ts";

describe("buildFigureDocument", () => {
  it("opens the network only for Wikipedia summaries and Wikimedia images", () => {
    const page = buildFigureDocument("<p>hi</p>");
    const policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(page)?.[1] ?? "";
    const remote = policy.split("; ").flatMap((directive) => {
      const [name, ...sources] = directive.split(" ");
      return sources.filter((s) => s.startsWith("https:")).map((s) => `${name} ${s}`);
    });
    assert.deepEqual(remote, [
      "img-src https://thumb.wikimedia.org",
      "img-src https://upload.wikimedia.org",
      "connect-src https://en.wikipedia.org/api/rest_v1/page/summary/",
    ]);
    assert.ok(page.includes('<meta name="referrer" content="no-referrer">'));
  });

  it("blocks other network loads ahead of the fragment", () => {
    const page = buildFigureDocument('<img src="https://example.com/pixel.png">');
    const policy = page.indexOf("default-src 'none'");
    assert.ok(policy > -1);
    assert.ok(policy < page.indexOf("example.com/pixel.png"));
  });

  it("paints the given theme before the frame has been messaged", () => {
    const page = buildFigureDocument("<p>hi</p>", {
      appearance: "light",
      variables: { "--background": "#fefefe" },
    });
    assert.match(page, /:root\{color-scheme:light;--background:#fefefe;/);
  });

  it("keeps replacement patterns in a fragment literal", () => {
    assert.ok(buildFigureDocument("<p>$& $' $1</p>").includes("<p>$& $' $1</p>"));
  });
});

describe("messages", () => {
  it("reads the text of a reply request", () => {
    assert.equal(
      readFigureReply({ type: "smartui-reply", text: "  Start task C.\n" }),
      "Start task C.",
    );
  });

  it("ignores everything that is not a reply request", () => {
    for (const message of [
      { type: "another", height: 10 },
      { type: "smartui-reply", text: "  " },
      { type: "smartui-reply", text: 4 },
      { type: "smartui-reply", text: "x".repeat(2001) },
      null,
    ]) {
      assert.equal(readFigureReply(message), null);
    }
  });

  it("reads heights and web links only", () => {
    const message = (method: string, params: object) => ({ jsonrpc: "2.0", method, params });
    assert.equal(readContentHeight(message("ui/notifications/size-changed", { height: 120 })), 120);
    assert.equal(readContentHeight(message("ui/open-link", { height: 120 })), undefined);
    assert.equal(
      readLinkRequest(message("ui/open-link", { url: "https://example.com/" })),
      "https://example.com/",
    );
    assert.equal(
      readLinkRequest(message("ui/open-link", { url: "javascript:alert(1)" })),
      undefined,
    );
  });

  it("fills in the variables a partial theme leaves out", () => {
    const { variables } = themeMessage({ appearance: "dark", variables: {} }).params.styles;
    assert.ok(variables["--foreground"]);
  });
});

it("allows only the built-in scripts in the figure document", () => {
  const html = buildFigureDocument("");
  const expected = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), ([, script]) =>
    `'sha256-${createHash("sha256").update(script).digest("base64")}'`,
  );
  const actual = /script-src ([^;]+);/.exec(html)?.[1].split(" ");
  assert.ok(expected.length > 0);
  assert.deepEqual(actual, expected);
});
