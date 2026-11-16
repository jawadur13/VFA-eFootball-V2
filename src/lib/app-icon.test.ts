import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_ICON_THEME, APP_ICON_THEMES, appIcon, type AppIconFile } from "./app-icon";
import manifest from "@/app/manifest";

const FILES: AppIconFile[] = [
  "icon-192.png",
  "icon-512.png",
  "icon.png",
  "maskable-192.png",
  "maskable-512.png",
  "monochrome-512.png",
  "apple-icon.png",
  "favicon.ico",
];

describe("app icon themes", () => {
  it("the theme in use is one of the themes", () => {
    expect(APP_ICON_THEMES).toContain(APP_ICON_THEME);
  });
  it("every theme has every file, generated (scripts/make-app-icons.mjs)", () => {
    for (const theme of APP_ICON_THEMES) {
      for (const file of FILES) expect(existsSync(`public${appIcon(file, theme)}`), `${theme}/${file}`).toBe(true);
    }
  });
  it("every theme has its own folder, so a switch changes every URL", () => {
    expect(appIcon("icon-192.png", "default")).toBe("/icons/themes/default/icon-192.png");
    expect(appIcon("icon-192.png", "auction-s09")).not.toBe(appIcon("icon-192.png", "default"));
  });
  it("the manifest uses the theme in use and keeps its fixed id", () => {
    const m = manifest();
    expect(m.id).toBe("/");
    const srcs = (m.icons ?? []).map((i) => i.src);
    expect(srcs.length).toBeGreaterThan(0);
    for (const src of srcs) expect(src.startsWith(`/icons/themes/${APP_ICON_THEME}/`), src).toBe(true);
  });
});
