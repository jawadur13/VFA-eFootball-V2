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

  it("matches status codes only as whole numbers", () => {
    expect(friendlyUploadError("Request failed with status 403")).toMatch(/permission/);
    expect(friendlyUploadError("status: 413")).toMatch(/2 MB/);
    // A number that merely contains 403 or 413 is not a status code.
    expect(friendlyUploadError("object 14030 missing")).toBe("The upload didn't go through. Try again.");
    expect(friendlyUploadError("id 24137 unknown")).toBe("The upload didn't go through. Try again.");
  });
  it("does not read any mention of a payload as a size problem", () => {
    expect(friendlyUploadError("invalid payload signature")).toBe(
      "The upload didn't go through. Try again.",
    );
    expect(friendlyUploadError("Payload too large")).toMatch(/2 MB/);
  });
});
