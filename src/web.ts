import { buildFigureDocument, readFigureReply } from "./figure.ts";
import { readContentHeight, readLinkRequest, type SmartUiTheme, themeMessage } from "./frame.ts";

export interface SmartUiElement extends HTMLElement {
  /** The HTML inside a completed figure fence. */
  fragment: string;
  /** Set to undefined to follow the browser's color scheme. */
  theme: SmartUiTheme | undefined;
}

export interface SmartUiEventMap {
  "smartui-reply": CustomEvent<string>;
  "smartui-link": CustomEvent<string>;
}

declare global {
  interface HTMLElementTagNameMap {
    "smart-ui": SmartUiElement;
  }

  interface HTMLElementEventMap extends SmartUiEventMap {}
}

/** Register the sandboxed figure element in the browser. Safe to call during SSR. */
export function defineSmartUi(): void {
  if (typeof customElements === "undefined" || customElements.get("smart-ui")) return;

  class FigureElement extends HTMLElement implements SmartUiElement {
    static observedAttributes = ["title"];

    #root = this.attachShadow({ mode: "open" });
    #iframe: HTMLIFrameElement | undefined;
    #fragment = "";
    #theme: SmartUiTheme | undefined;

    get fragment() {
      return this.#fragment;
    }

    set fragment(value: string) {
      if (value === this.#fragment) return;
      this.#fragment = value;
      if (this.isConnected) this.#render();
    }

    get theme() {
      return this.#theme;
    }

    set theme(value: SmartUiTheme | undefined) {
      this.#theme = value;
      this.#sendTheme();
    }

    connectedCallback() {
      this.ownerDocument.defaultView?.addEventListener("message", this.#receive);
      // Preserve values set before the browser upgraded an existing element.
      for (const property of ["fragment", "theme"] as const) {
        const descriptor = Object.getOwnPropertyDescriptor(this, property);
        if (descriptor && Reflect.deleteProperty(this, property)) this[property] = descriptor.value;
      }
      if (!this.#iframe) this.#render();
    }

    disconnectedCallback() {
      this.ownerDocument.defaultView?.removeEventListener("message", this.#receive);
      this.#root.replaceChildren();
      this.#iframe = undefined;
    }

    attributeChangedCallback() {
      if (this.#iframe) this.#iframe.title = this.getAttribute("title") || "SmartUI figure";
    }

    #render() {
      if (!this.#fragment.trim()) {
        this.#iframe = undefined;
        this.#root.replaceChildren();
        return;
      }
      const iframe = this.ownerDocument.createElement("iframe");
      iframe.setAttribute("sandbox", "allow-scripts");
      iframe.setAttribute("referrerpolicy", "no-referrer");
      iframe.title = this.getAttribute("title") || "SmartUI figure";
      iframe.style.cssText = "display:block;width:100%;height:150px;border:0";
      iframe.addEventListener("load", () => {
        if (this.#iframe === iframe) this.#sendTheme();
      });
      iframe.srcdoc = buildFigureDocument(this.#fragment, this.#theme);
      this.#iframe = iframe;
      this.#root.replaceChildren(iframe);
    }

    #sendTheme() {
      this.#iframe?.contentWindow?.postMessage(themeMessage(this.#theme), "*");
    }

    #receive = (event: MessageEvent) => {
      const iframe = this.#iframe;
      if (!iframe?.contentWindow || event.source !== iframe.contentWindow) return;

      const height = readContentHeight(event.data);
      if (height) iframe.style.height = `${Math.min(height, 10_000)}px`;

      const reply = readFigureReply(event.data);
      if (reply) this.#dispatch("smartui-reply", reply);

      const url = readLinkRequest(event.data);
      if (url) this.#dispatch("smartui-link", url);
    };

    #dispatch(type: keyof SmartUiEventMap, detail: string) {
      this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
    }
  }

  customElements.define("smart-ui", FigureElement);
}
