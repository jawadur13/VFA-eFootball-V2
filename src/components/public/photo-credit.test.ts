import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { allPhotoCredits, needsCredit } from "@/lib/photo-credits";
import { PhotoCredit } from "./photo-credit";

const render = (photoUrl: string | null) =>
  renderToStaticMarkup(createElement(PhotoCredit, { photoUrl }));
const credits = allPhotoCredits();

describe("PhotoCredit", () => {
  it("names the author, the licence and the change, each where the licence asks", () => {
    const credit = credits.find((c) => c.licence === "CC BY-SA 4.0")!;
    const html = render(`https://x/${credit.file}`);
    expect(html.replace(/<[^>]+>/g, "")).toBe(`Photo: ${credit.author}, CC BY-SA 4.0, cropped`);
    expect(html).toContain(`href="${credit.source.replace(/'/g, "&#x27;")}"`);
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/"');
  });

  it("shows nothing for a photo that asks for no credit, or none at all", () => {
    const free = credits.find((c) => !needsCredit(c.licence))!;
    expect(render(`https://x/${free.file}`)).toBe("");
    expect(render("https://x/someone-elses.webp")).toBe("");
    expect(render(null)).toBe("");
  });
});
