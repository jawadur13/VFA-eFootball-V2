import { MarkdownInline } from "@/components/markdown";
import type { NumberedNode } from "@/lib/rulebook";
import { cn } from "@/lib/utils";
import { ContentsLink } from "./rulebook-nav";
import { contentsLabel, ruleHeadingLevel } from "./rulebook-view.logic";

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
  // The page owns the h1: parts are h2, their rules h3, deeper rules h4.
  const Heading = `h${ruleHeadingLevel(node.depth)}` as "h2" | "h3" | "h4";

  return (
    <li id={node.anchor} tabIndex={-1} className="scroll-mt-32 outline-none xl:scroll-mt-24">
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
            <Heading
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
            </Heading>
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
          className={cn(
            index === 0 ? "py-6 first:pt-0" : "border-t border-border py-6",
            // The rulebook is ~1,000 rules on one page: lay out a section only
            // when it nears the screen (docs/18, speed phase 5).
            "[contain-intrinsic-size:auto_40rem] [content-visibility:auto]",
          )}
        >
          <ul>
            <Node node={node} />
          </ul>
        </li>
      ))}
    </ul>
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
      <ol className="flex max-h-[calc(100dvh-10rem)] flex-col overflow-y-auto">
        {tree.map((node) => (
          <li key={node.id}>
            <ContentsLink
              anchor={node.anchor}
              className="flex min-h-9 items-center gap-2 rounded-md px-2 py-1 text-body text-fg-muted hover:bg-bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
            >
              {node.number ? <span className="tnum">{node.number}</span> : null}
              <span className="truncate">{contentsLabel(node)}</span>
            </ContentsLink>
          </li>
        ))}
      </ol>
    </nav>
  );
}
