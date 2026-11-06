import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { parseMarkdown, classifyHref, type Block, type Inline } from "@/lib/markdown";
import { RemoteImage } from "@/components/public/remote-image";
import { cn } from "@/lib/utils";

/**
 * Renders the editor's markdown subset (spec 08 §4).
 *
 * Every node becomes a React element — there is no `dangerouslySetInnerHTML`
 * anywhere in this file, and the parser never emits markup, so a rule point
 * containing `<script>` renders as the words `<script>`.
 *
 * Internal links become `<Link>` for client-side navigation; external ones open
 * in a new tab, marked so, and carry `rel="noopener noreferrer"`.
 */

function Inlines({ nodes, internalOnly = false }: { nodes: Inline[]; internalOnly?: boolean }) {
  return (
    <>
      {nodes.map((node, index) => {
        switch (node.type) {
          case "text":
            return <span key={index}>{node.value}</span>;
          case "bold":
            return (
              <strong key={index} className="font-semibold text-fg">
                <Inlines nodes={node.children} internalOnly={internalOnly} />
              </strong>
            );
          case "italic":
            return (
              <em key={index}>
                <Inlines nodes={node.children} internalOnly={internalOnly} />
              </em>
            );
          case "link": {
            const kind = classifyHref(node.href, { internalOnly });
            // Chat answers are model output: an external link is shown as its
            // words, never as a link (audit CHAT-4).
            if (kind === null) {
              return (
                <span key={index}>
                  <Inlines nodes={node.children} internalOnly={internalOnly} />
                </span>
              );
            }
            if (kind === "internal") {
              return (
                <Link
                  key={index}
                  href={node.href}
                  className="text-accent-blue hover:underline"
                >
                  <Inlines nodes={node.children} internalOnly={internalOnly} />
                </Link>
              );
            }
            return (
              <a
                key={index}
                href={node.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-baseline gap-0.5 text-accent-blue hover:underline"
              >
                <Inlines nodes={node.children} internalOnly={internalOnly} />
                <ExternalLink className="size-3 self-center" aria-hidden />
              </a>
            );
          }
        }
      })}
    </>
  );
}

function Blocks({ blocks, internalOnly }: { blocks: Block[]; internalOnly: boolean }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph":
            return (
              <p key={index} className="text-fg-body">
                <Inlines nodes={block.children} internalOnly={internalOnly} />
              </p>
            );
          case "heading":
            return block.level === 2 ? (
              <h2 key={index} className="text-title font-display text-fg">
                <Inlines nodes={block.children} internalOnly={internalOnly} />
              </h2>
            ) : (
              <h3 key={index} className="text-subtitle font-display text-fg">
                <Inlines nodes={block.children} internalOnly={internalOnly} />
              </h3>
            );
          case "list":
            return block.ordered ? (
              <ol key={index} className="list-inside list-decimal space-y-1 text-fg-body">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Inlines nodes={item} internalOnly={internalOnly} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={index} className="list-inside list-disc space-y-1 text-fg-body">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Inlines nodes={item} internalOnly={internalOnly} />
                  </li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote
                key={index}
                className="border-l-2 border-border pl-4 text-fg-muted italic"
              >
                <Inlines nodes={block.children} internalOnly={internalOnly} />
              </blockquote>
            );
          case "image":
            return (
              <RemoteImage
                key={index}
                src={block.src}
                alt={block.alt}
                width={1200}
                height={675}
                sizes="(max-width: 768px) 100vw, 768px"
                className="h-auto w-full rounded-xl bg-bg-elev shadow-e1"
              />
            );
        }
      })}
    </>
  );
}

export function Markdown({
  source,
  rich = false,
  internalOnly = false,
  className,
}: {
  source: string;
  /** On for news articles, off for rulebook points (the tree provides structure). */
  rich?: boolean;
  /** Chat answers: links to other sites are rendered as plain text. */
  internalOnly?: boolean;
  className?: string;
}) {
  const blocks = parseMarkdown(source, rich);
  if (blocks.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-3 [overflow-wrap:anywhere]", className)}>
      <Blocks blocks={blocks} internalOnly={internalOnly} />
    </div>
  );
}

/** One paragraph's worth, with no wrapper — for a rule point's body line. */
export function MarkdownInline({ source }: { source: string }) {
  const blocks = parseMarkdown(source, false);
  return (
    <>
      {blocks.map((block, index) => (
        <span key={index} className={index > 0 ? "block" : undefined}>
          {block.type === "paragraph" ? <Inlines nodes={block.children} /> : null}
        </span>
      ))}
    </>
  );
}
