import { describe, expect, it } from "vitest";
import { isSearchShortcut, isTypingTarget, shouldOpenSearch } from "./search-shortcut";

const key = (k: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

const page = { tagName: "BODY", isContentEditable: false, role: null };
const desktop = { finePointer: true, dialogOpen: false };

describe("isSearchShortcut", () => {
  it("knows / and Ctrl+K / ⌘K", () => {
    expect(isSearchShortcut(key("/"))).toBe(true);
    expect(isSearchShortcut(key("k", { ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key("K", { ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key("k", { metaKey: true }))).toBe(true);
  });
  it("allows Shift for / (some layouts need it) but not other modifiers", () => {
    expect(isSearchShortcut(key("/", { shiftKey: true }))).toBe(true);
    expect(isSearchShortcut(key("/", { ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key("/", { altKey: true }))).toBe(false);
    expect(isSearchShortcut(key("/", { metaKey: true }))).toBe(false);
  });
  it("leaves the browser's own Ctrl+Shift+K and Alt combinations alone", () => {
    expect(isSearchShortcut(key("K", { ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isSearchShortcut(key("k", { ctrlKey: true, altKey: true }))).toBe(false);
  });
  it("knows Ctrl+K by its physical key on a non-Latin layout", () => {
    expect(isSearchShortcut({ ...key("л", { ctrlKey: true }), code: "KeyK" })).toBe(true);
    expect(isSearchShortcut({ ...key("л", { metaKey: true }), code: "KeyK" })).toBe(true);
    expect(isSearchShortcut({ ...key("л"), code: "KeyK" })).toBe(false);
    expect(isSearchShortcut({ ...key("л", { ctrlKey: true, altKey: true }), code: "KeyK" })).toBe(false);
  });
  it("accepts / typed with AltGr (Ctrl+Alt)", () => {
    expect(isSearchShortcut(key("/", { ctrlKey: true, altKey: true }))).toBe(true);
    expect(isSearchShortcut(key("/", { ctrlKey: true, altKey: true, shiftKey: true }))).toBe(true);
    expect(isSearchShortcut(key("/", { ctrlKey: true, altKey: true, metaKey: true }))).toBe(false);
  });
  it("ignores plain k and other keys", () => {
    expect(isSearchShortcut(key("k"))).toBe(false);
    expect(isSearchShortcut(key("?"))).toBe(false);
    expect(isSearchShortcut(key("Enter"))).toBe(false);
  });
});

describe("isTypingTarget", () => {
  it("treats text fields, selects and contenteditable as typing", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });
  it("treats ARIA text boxes and open lists or menus as typing", () => {
    expect(isTypingTarget({ tagName: "DIV", role: "textbox" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", role: "combobox" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", role: "option", inWidget: true })).toBe(true);
  });
  it("a link, a button or the page is not typing", () => {
    expect(isTypingTarget({ tagName: "A" })).toBe(false);
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget(page)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("shouldOpenSearch", () => {
  it("opens on / and Ctrl+K from the page on a desktop", () => {
    expect(shouldOpenSearch(key("/"), page, desktop)).toBe(true);
    expect(shouldOpenSearch(key("k", { ctrlKey: true }), page, desktop)).toBe(true);
  });
  it("never while typing — not even Ctrl+K", () => {
    expect(shouldOpenSearch(key("/"), { tagName: "INPUT" }, desktop)).toBe(false);
    expect(shouldOpenSearch(key("k", { metaKey: true }), { tagName: "TEXTAREA" }, desktop)).toBe(false);
    expect(shouldOpenSearch(key("/"), { tagName: "P", isContentEditable: true }, desktop)).toBe(false);
  });
  it("never while a dialog is open", () => {
    expect(shouldOpenSearch(key("/"), page, { finePointer: true, dialogOpen: true })).toBe(false);
  });
  it("never on a touch-only device", () => {
    expect(shouldOpenSearch(key("/"), page, { finePointer: false, dialogOpen: false })).toBe(false);
  });
  it("never for a key already handled, a held key or an IME composition", () => {
    expect(shouldOpenSearch({ ...key("/"), defaultPrevented: true }, page, desktop)).toBe(false);
    expect(shouldOpenSearch({ ...key("/"), repeat: true }, page, desktop)).toBe(false);
    expect(shouldOpenSearch({ ...key("/"), isComposing: true }, page, desktop)).toBe(false);
  });
});
