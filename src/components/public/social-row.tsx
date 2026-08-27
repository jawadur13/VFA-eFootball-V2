import { socialLinks } from "@/lib/socials";

/**
 * Where a club or a manager can be found, on their public page.
 *
 * Both pages used to render `Object.entries(socials)` straight out: the raw
 * key as the label — a chip that said "twitter" in lower case — and the raw
 * value as the `href`. So somebody who typed `@rafid` got a link to
 * `/managers/<id>/@rafid` on this site, and somebody who typed a Discord
 * username got a link to nothing at all.
 *
 * `socialLinks` turns a handle into an address where it can, and says so when
 * it cannot: those render as text you can read and copy rather than as a link
 * that goes nowhere.
 */
export function SocialRow({ socials }: { socials: unknown }) {
  const links = socialLinks(socials);
  if (links.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link) =>
        link.href ? (
          <a
            key={link.key}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-input px-3 py-1.5 text-body text-fg-body hover:bg-bg-hover"
          >
            {link.label}
          </a>
        ) : (
          <span
            key={link.key}
            className="rounded-md border border-input px-3 py-1.5 text-body text-fg-muted"
            title={link.value}
          >
            {link.label} · {link.value}
          </span>
        ),
      )}
    </div>
  );
}
