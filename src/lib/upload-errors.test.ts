import { describe, expect, it } from "vitest";
import { friendlyUploadError } from "./upload-errors";

describe("friendlyUploadError", () => {
  it("maps a policy refusal", () => {
    expect(friendlyUploadError("new row violates row-level security policy")).toMatch(/permission/);
  });
  it("maps a size refusal", () => {
    expect(friendlyUploadError("The object exceeded the maximum allowed size")).toMatch(/2 MB/);
    expect(friendlyUploadError("Payload too large")).toMatch(/2 MB/);
  });
  it("maps a type refusal", () => {
    expect(friendlyUploadError("mime type image/svg+xml is not supported")).toMatch(/Images only/);
  });
  it("maps a network failure", () => {
    expect(friendlyUploadError("Failed to fetch")).toMatch(/connection/);
  });
  it("never shows the raw message otherwise", () => {
    const out = friendlyUploadError("bucket media: internal error 0x42");
    expect(out).toBe("The upload didn't go through. Try again.");
    expect(friendlyUploadError(undefined)).toBe("The upload didn't go through. Try again.");
  });
});
