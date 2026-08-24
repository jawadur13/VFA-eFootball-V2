import { MarkdownInline } from "@/components/markdown";
import type { NumberedNode } from "@/lib/rulebook";
import { cn } from "@/lib/utils";

/**
 * The rulebook as readers see it — used by `/rules` and by the admin preview,
 * so "Preview" is a promise rather than an approximation (spec 08 §5).
 *
 * Every node carries its derived anchor, because being able to link to
 * `/rules#3-3-1` in a dispute is the single most useful property of a numbered
 * rulebook.
 */

function Node({ node }: { node: NumberedNode }) {
  const marker = node.number ?? (node.style === "bullet" ? "•" : null);

  return (
    <li id={node.anchor} className="scroll-mt-24">
      <div className="flex gap-3">
        {marker ? (
          <span
            className={cn(
              "tnum shrink-0 font-medium",
              node.depth === 0 ? "text-fg" : "text-fg-muted",
            )}
          >
            {marker}
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          {node.heading ? (
            <h3
              className={cn(
                "font-display text-fg",
                // A rule 4 levels deep is not a heading in the same sense as a
                // part title, so it steps down the same scale the rest of the
                // site uses instead of inventing sizes.
                node.depth === 0
                  ? "text-title"
                  : node.depth === 1
                    ? "text-subtitle"
                    : "text-body font-semibold",
              )}
            >
              {node.heading}
            </h3>
          ) : null}
          {node.body.trim().length > 0 ? (
            <p className="text-fg-body">
              <MarkdownInline source={node.body} />
            </p>
          ) : null}
        </div>
      </div>

      {node.children.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-3 border-l border-border pl-4 sm:pl-6">
          {node.children.map((child) => (
            <Node key={child.id} node={child} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function RulebookView({ tree }: { tree: NumberedNode[] }) {
  return (
    <ul className="flex flex-col">
      {tree.map((node, index) => (
        <li
          key={node.id}
          className={index === 0 ? "py-6 first:pt-0" : "border-t border-border py-6"}
        >
          <ul>
            <Node node={node} />
          </ul>
        </li>
      ))}
    </ul>
  );
}

/**
 * The contents, folded away.
 *
 * On a phone the sticky sidebar is not sticky and not a sidebar — it is
 * eighteen links standing between the top of the page and rule one. Closed by
 * default there, and `<details>` rather than a component so it works with no
 * JavaScript at all.
 *
 * Only the *contents* fold. The rules themselves stay in the document, which
 * is what keeps find-in-page and every citation anchor working.
 */
export function RulebookContentsFold({ tree }: { tree: NumberedNode[] }) {
  if (tree.length === 0) return null;
  return (
    <details className="rounded-xl bg-bg-elev px-4 py-3 shadow-e1">
      <summary className="cursor-pointer list-none text-body font-medium text-fg">
        <span className="flex items-center justify-between gap-2">
          Contents
          <span className="text-small text-fg-subtle">{tree.length} parts</span>
        </span>
      </summary>
      <div className="pt-3">
        <RulebookContents tree={tree} />
      </div>
    </details>
  );
}

/** Sticky contents from the top-level sections. */
export function RulebookContents({ tree }: { tree: NumberedNode[] }) {
  if (tree.length === 0) return null;
  return (
    <nav aria-label="Contents" className="flex flex-col gap-2">
      <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
        Contents
      </span>
      <ol className="flex flex-col gap-1">
        {tree.map((node) => (
          <li key={node.id}>
            <a
              href={`#${node.anchor}`}
              className="flex gap-2 text-body text-fg-muted hover:text-fg hover:underline"
            >
              {node.number ? <span className="tnum">{node.number}</span> : null}
              <span className="truncate">
                {node.heading ?? node.body.slice(0, 40) ?? "Section"}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
