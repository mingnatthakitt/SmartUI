import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { buildFigureDocument, readFigureReply } from "./figure.ts";
import { readContentHeight, readLinkRequest, type SmartUiTheme, themeMessage } from "./frame.ts";

export interface SmartUiFigureProps {
  fragment: string;
  theme?: SmartUiTheme;
  title?: string;
  onReply?: (text: string) => void;
  onLink?: (url: string) => void;
}

const PAGE_URL = "about:blank";
// The WebView's built-in whitelist can hand unmatched URLs to the OS. Keep all decisions
// in onShouldStartLoadWithRequest and leave opening confirmed links to the host app.
const ORIGINS = ["*"];

/** Render a completed figure fence using the app's installed React Native WebView. */
export function SmartUiFigure(props: SmartUiFigureProps) {
  return props.fragment.trim()
    ? createElement(FigureWebView, { ...props, key: props.fragment })
    : null;
}

function FigureWebView({ fragment, theme, title, onReply, onLink }: SmartUiFigureProps) {
  const view = useRef<WebView>(null);
  const [height, setHeight] = useState(150);
  const source = useMemo(() => ({ html: buildFigureDocument(fragment), baseUrl: PAGE_URL }), [fragment]);

  const syncTheme = () => {
    view.current?.injectJavaScript(`window.postMessage(${JSON.stringify(themeMessage(theme))}, "*"); true;`);
  };
  useEffect(syncTheme, [theme]);

  function receive(event: WebViewMessageEvent) {
    let message: unknown;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    const contentHeight = readContentHeight(message);
    if (contentHeight) setHeight(Math.min(contentHeight, 10_000));

    const reply = readFigureReply(message);
    if (reply) onReply?.(reply);

    const url = readLinkRequest(message);
    if (url) onLink?.(url);
  }

  return createElement(WebView, {
    ref: view,
    source,
    originWhitelist: ORIGINS,
    onShouldStartLoadWithRequest: ({ url }) => url === PAGE_URL || url.startsWith(PAGE_URL + "#"),
    onLoad: syncTheme,
    onMessage: receive,
    accessibilityLabel: title ?? "SmartUI figure",
    style: { height, width: "100%" },
    containerStyle: { flex: 0, height },
    javaScriptEnabled: true,
    javaScriptCanOpenWindowsAutomatically: false,
    setSupportMultipleWindows: false,
    allowFileAccess: false,
    allowFileAccessFromFileURLs: false,
    allowUniversalAccessFromFileURLs: false,
    mixedContentMode: "never",
    sharedCookiesEnabled: false,
    thirdPartyCookiesEnabled: false,
  });
}
