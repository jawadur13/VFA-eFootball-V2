import { describe, it, expect } from "vitest";
import { detectShell, shellScriptSource, SHELL_OVERRIDE_KEY, SHELL_PARAM, type Shell } from "./shell";

const none = { iosStandalone: false, displayModeStandalone: false, override: null };

describe("detectShell", () => {
  it("is the website when nothing says otherwise", () => {
    expect(detectShell(none)).toBe("web");
  });

  it("is the app when iOS says it was launched from the home screen", () => {
    expect(detectShell({ ...none, iosStandalone: true })).toBe("app");
  });

  it("is the app when the display mode is standalone", () => {
    expect(detectShell({ ...none, displayModeStandalone: true })).toBe("app");
  });

  it("lets an override of app win in a browser", () => {
    expect(detectShell({ ...none, override: "app" })).toBe("app");
  });

  it("lets an override of web win inside the installed app", () => {
    expect(detectShell({ iosStandalone: true, displayModeStandalone: true, override: "web" })).toBe("web");
  });

  it("ignores an override it does not know", () => {
    expect(detectShell({ ...none, override: "desktop" })).toBe("web");
    expect(detectShell({ ...none, displayModeStandalone: true, override: "" })).toBe("app");
    expect(detectShell({ ...none, override: "APP" })).toBe("web");
  });
});

describe("shellScriptSource", () => {
  const src = shellScriptSource();

  it("uses the shared constants", () => {
    expect(src).toContain(JSON.stringify(SHELL_OVERRIDE_KEY));
    expect(src).toContain(JSON.stringify(SHELL_PARAM));
    expect(src).toContain("(display-mode: standalone)");
    expect(src).toContain("navigator.standalone");
    expect(src).toContain("dataset.shell");
  });

  it("guards everything with try/catch", () => {
    expect(src).toMatch(/try\s*\{/);
    expect(src).toMatch(/catch\s*\(/);
  });

  /** Runs the script against a fake browser and returns what it wrote to <html>. */
  function run(opts: {
    search?: string;
    stored?: string | null;
    standalone?: boolean;
    iosStandalone?: boolean;
    storageThrows?: boolean;
  }) {
    const store = new Map<string, string>();
    if (opts.stored != null) store.set(SHELL_OVERRIDE_KEY, opts.stored);
    const boom = () => {
      throw new Error("SecurityError");
    };
    const sessionStorage = {
      getItem: opts.storageThrows ? boom : (k: string) => store.get(k) ?? null,
      setItem: opts.storageThrows ? boom : (k: string, v: string) => void store.set(k, v),
    };
    const dataset: { shell?: Shell } = {};
    const window = {
      location: { search: opts.search ?? "" },
      sessionStorage,
      matchMedia: (q: string) => ({ matches: q === "(display-mode: standalone)" && !!opts.standalone }),
      navigator: { standalone: opts.iosStandalone },
      document: { documentElement: { dataset } },
    };
    // Same names as the globals the browser gives the script.
    new Function("window", "location", "sessionStorage", "matchMedia", "navigator", "document", src)(
      window,
      window.location,
      window.sessionStorage,
      window.matchMedia,
      window.navigator,
      window.document,
    );
    return { shell: dataset.shell, stored: store.get(SHELL_OVERRIDE_KEY) };
  }

  it("marks a plain browser as web", () => {
    expect(run({}).shell).toBe("web");
  });

  it("marks the installed app as app", () => {
    expect(run({ standalone: true }).shell).toBe("app");
    expect(run({ iosStandalone: true }).shell).toBe("app");
  });

  it("takes ?shell= and remembers it for the session", () => {
    expect(run({ search: "?shell=app" })).toEqual({ shell: "app", stored: "app" });
    expect(run({ search: "?x=1&shell=web", stored: "app", standalone: true })).toEqual({
      shell: "web",
      stored: "web",
    });
  });

  it("falls back to the stored override with no param", () => {
    expect(run({ stored: "app" }).shell).toBe("app");
  });

  it("ignores an unknown param value and does not store it", () => {
    expect(run({ search: "?shell=nope" })).toEqual({ shell: "web", stored: undefined });
  });

  it("survives a malformed param and still checks standalone", () => {
    expect(run({ search: "?shell=%E0", standalone: true })).toEqual({ shell: "app", stored: undefined });
    expect(run({ search: "?shell=%E0" }).shell).toBe("web");
  });

  it("still detects the app when storage throws", () => {
    expect(run({ storageThrows: true, standalone: true }).shell).toBe("app");
    expect(run({ storageThrows: true, search: "?shell=app" }).shell).toBe("app");
  });
});
