/**
 * Run `cleanup` if the script is interrupted (Ctrl-C, or a terminated task).
 *
 * The check scripts write throwaway rows to a real database and remove them in
 * a `finally`. A `finally` does not run when the process is killed by a signal,
 * so an interrupted run used to leave its rows behind. This runs the same
 * cleanup once and exits with the conventional 128 + signal number.
 *
 * Pass the very function the `finally` calls; it must cope with a run that got
 * only part of the way (the scripts' `created` records start empty).
 */
export function cleanupOnSignal(cleanup) {
  let started = false;
  const handle = (signal, code) => async () => {
    if (started) return;
    started = true;
    console.error(`\n${signal} received - removing what this run created...`);
    try {
      await cleanup();
    } catch (error) {
      console.error("cleanup:", error?.message ?? error);
    }
    process.exit(code);
  };
  process.once("SIGINT", handle("SIGINT", 130));
  process.once("SIGTERM", handle("SIGTERM", 143));
}
