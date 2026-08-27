/**
 * Where the checks point their HTTP assertions, and proof it is us.
 *
 * These scripts defaulted to localhost:3000 and asserted against whatever
 * answered. On this machine that port belongs to a different project, so a
 * run once came back green having never touched the VFA app at all — and
 * "rls 26/26" reached a commit message on the strength of it.
 *
 * Answering on the port is not identification. `assertOurApp` fetches the
 * home page and looks for the organisation's name before any check runs, so
 * pointing at the wrong server fails loudly instead of passing quietly.
 *
 * It **throws** rather than exiting. `process.exit` skips `finally`, and the
 * harnesses that create clubs and logins clean up in one — so a run pointed at
 * the wrong port used to leave its fixtures behind in the real database, on
 * the real /teams page. Two pairs of "RLS Team A/B" got there that way.
 */

const flag = process.argv.indexOf("--base");

export const BASE =
  (flag !== -1 ? process.argv[flag + 1] : null) ??
  process.env.SMOKE_BASE_URL ??
  "http://localhost:3000";

/** A string only our home page renders. */
const MARKER = "Virtual Football Alliance";

let verified = false;

export async function assertOurApp(base = BASE) {
  if (verified) return;

  let body;
  try {
    const response = await fetch(base, { redirect: "follow" });
    body = await response.text();
  } catch (error) {
    console.error(
      `\nNothing is answering at ${base}.\n` +
        `Start the dev server, or set SMOKE_BASE_URL to where it is running.\n` +
        `  ${error.message}\n`,
    );
    process.exit(1);
  }

  if (!body.includes(MARKER)) {
    console.error(
      `\n${base} answered, but it is not the VFA app — no "${MARKER}" on its home page.\n` +
        `Some other project is on that port. Set SMOKE_BASE_URL to the right one\n` +
        `rather than trusting the result of this run.\n`,
    );
    process.exit(1);
  }

  verified = true;
}
