import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildFigureDocument,
  readContentHeight,
  readFigureReply,
  readLinkRequest,
  themeMessage,
} from "./index.ts";

describe("buildFigureDocument", () => {
  it("blocks network loads ahead of the fragment", () => {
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
    assert.ok(!page.includes("prefers-color-scheme"));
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
