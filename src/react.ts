"use client";

import { createElement, useEffect, useRef } from "react";
import type { SmartUiTheme } from "./frame.ts";
import { defineSmartUi, type SmartUiElement } from "./web.ts";

export interface SmartUiFigureProps {
  fragment: string;
  theme?: SmartUiTheme;
  title?: string;
  onReply?: (text: string) => void;
  onLink?: (url: string) => void;
}

/** Render a completed figure fence inside the app's React tree. */
export function SmartUiFigure({ fragment, theme, title, onReply, onLink }: SmartUiFigureProps) {
  const ref = useRef<SmartUiElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    defineSmartUi();
    const reply = (event: CustomEvent<string>) => onReply?.(event.detail);
    const link = (event: CustomEvent<string>) => onLink?.(event.detail);
    element.addEventListener("smartui-reply", reply);
    element.addEventListener("smartui-link", link);
    return () => {
      element.removeEventListener("smartui-reply", reply);
      element.removeEventListener("smartui-link", link);
    };
  }, [onReply, onLink]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.theme = theme;
    element.fragment = fragment;
  }, [fragment, theme]);

  return createElement("smart-ui", { ref, title });
}
