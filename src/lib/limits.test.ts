import { expect, it } from "vitest";
import { BIO_MAX, bioOverLimitMessage } from "./limits";

it("flags only bios over the limit", () => {
  expect(bioOverLimitMessage(null)).toBeNull();
  expect(bioOverLimitMessage("a".repeat(BIO_MAX))).toBeNull();
  expect(bioOverLimitMessage("a".repeat(BIO_MAX + 1))).toMatch(/1001 characters/);
});
