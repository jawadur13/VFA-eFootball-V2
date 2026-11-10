"use client";

import { useSyncExternalStore } from "react";
import { detectShell, SHELL_OVERRIDE_KEY, STANDALONE_QUERY, type Shell } from "./shell";

/**
 * Re-decides the shell when the display mode changes (e.g. the page moves
 * from a tab into the installed app window), keeping any session override.
 */
function redetect(): void {
  let override: string | null = null;
  try {
    override = sessionStorage.getItem(SHELL_OVERRIDE_KEY);
  } catch {
    // Storage blocked: no override.
  }
  document.documentElement.dataset.shell = detectShell({
    iosStandalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    displayModeStandalone: matchMedia(STANDALONE_QUERY).matches,
    override,
  });
}

function subscribe(notify: () => void): () => void {
  if (typeof matchMedia !== "function") return () => {};
  const mq = matchMedia(STANDALONE_QUERY);
  const onChange = () => {
    redetect();
    notify();
  };
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getSnapshot(): Shell {
  return document.documentElement.dataset.shell === "app" ? "app" : "web";
}

function getServerSnapshot(): Shell {
  return "web";
}

/**
 * The shell set by `ShellScript` before first paint. For the few components
 * that need it in JavaScript; prefer the `app:` / `web:` CSS variants.
 * A `?shell=` override takes effect on a full page load only, not on client navigation.
 *
 * Renders "web" on the server and during hydration, then the real value —
 * so a component that differs per shell may switch once after hydrating.
 */
export function useShell(): Shell {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
