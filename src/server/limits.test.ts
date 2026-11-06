import { describe, expect, it } from "vitest";
import * as limits from "@/server/limits";

/** Naming the numbers must not have moved any of them. */
describe("server limits", () => {
  it("keeps the values the code had before they were named", () => {
    expect({ ...limits }).toEqual({
      ONE_DAY_MS: 86_400_000,
      MUTATION_LIMIT: 120,
      MUTATION_WINDOW_MS: 60_000,
      LOGIN_LIMIT: 10,
      LOGIN_WINDOW_MS: 900_000,
      CHAT_LIMIT: 10,
      CHAT_WINDOW_MS: 300_000,
      CHAT_DAILY_CAP_DEFAULT: 2000,
      CHAT_DAILY_WINDOW_MS: 86_400_000,
      RATE_LIMIT_SWEEP_AT: 5000,
      CHAT_MAX_BODY_BYTES: 65_536,
      CHAT_MAX_TURNS: 8,
      CHAT_MAX_HISTORY_CHARS: 6000,
      CHAT_MAX_HISTORY_ITEMS: 40,
      CHAT_MAX_MODEL_TURN_CHARS: 20_000,
      MIN_SLICE_MS: 7_000,
      RETRY_BUDGET_MS: 12_000,
      MODEL_COOLDOWN_MS: 300_000,
      IP_RETENTION_DAYS: 150,
    });
  });
});
