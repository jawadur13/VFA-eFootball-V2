import { describe, expect, it, vi } from "vitest";
import { assertSafeTarget, productionRefIn } from "../../scripts/lib/env.mjs";

const PROD = { NEXT_PUBLIC_SUPABASE_URL: "https://codumhpwmlmweptbessv.supabase.co" };
const LOCAL = { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };

function run(argv: string[], env: Record<string, string>, optIn: string[] = [] as string[]) {
  const exit = vi.fn() as unknown as ((code: number) => never) & ReturnType<typeof vi.fn>;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const ok = assertSafeTarget({
    argv,
    env: env as unknown as NodeJS.ProcessEnv,
    optIn: optIn as never[],
    exit,
  });
  return { ok, exit };
}

describe("assertSafeTarget", () => {
  it("refuses a write to the production project", () => {
    const { ok, exit } = run([], PROD);
    expect(ok).toBe(false);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("needs both --apply and --production", () => {
    expect(run(["--apply"], PROD).ok).toBe(false);
    expect(run(["--production"], PROD).ok).toBe(false);
    expect(run(["--apply", "--production"], PROD).ok).toBe(true);
  });

  it("also catches a production database URL", () => {
    const env = { SUPABASE_DB_URL: "postgres://postgres.codumhpwmlmweptbessv:pw@pooler:6543/postgres" };
    expect(run([], env).ok).toBe(false);
  });

  it("lets a local or branch database through", () => {
    expect(run([], LOCAL).ok).toBe(true);
  });

  it("lets a dry run or a status check read production", () => {
    expect(run(["--dry"], PROD).ok).toBe(true);
    expect(run(["--dry-run"], PROD).ok).toBe(true);
    expect(run(["--status"], PROD).ok).toBe(true);
  });

  it("treats an opt-in script as read-only until its write flag is given", () => {
    expect(run([], PROD, ["--commit"]).ok).toBe(true);
    expect(run(["--commit"], PROD, ["--commit"]).ok).toBe(false);
    expect(run(["--commit", "--apply", "--production"], PROD, ["--commit"]).ok).toBe(true);
  });

  it("does not treat the old inactive project as production", () => {
    expect(productionRefIn("https://fejkpnhyefdexttgeaba.supabase.co")).toBeNull();
  });
});
