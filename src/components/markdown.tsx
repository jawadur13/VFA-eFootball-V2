import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { parseMarkdown, classifyHref, type Block, type Inline } from "@/lib/markdown";
import { RemoteImage } from "@/components/public/remote-image";
import { Surface } from "@/components/ui/surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** A cell's plain text, to decide whether it reads as a number. */
const cellText = (nodes: Inline[]): string =>
  nodes.map((n) => (n.type === "text" ? n.value : cellText(n.children))).join("");
/** "22", "+34", "−38", "9th", "4.64": numbers line up at the right. */
const isNumeric = (nodes: Inline[]) => /^[+\-−]?\d[\d.,]*(st|nd|rd|th)?$/.test(cellText(nodes).trim());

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
          case "table": {
            // A column is numeric when every body cell in it is a number or
            // empty, so its header lines up with its figures.
            const numeric = block.header.map((_, col) =>
              block.rows.every((row) => cellText(row[col]).trim() === "" || isNumeric(row[col])) &&
              block.rows.some((row) => isNumeric(row[col])),
            );
            const align = (col: number) =>
              numeric[col] ? "text-right tabular-nums" : "text-left";
            // The first column names the row; it stays put while the figures
            // scroll on a narrow phone.
            // It may wrap onto two lines on a phone so more figures fit beside it.
            const sticky =
              "sticky left-0 z-10 bg-bg-elev whitespace-normal min-w-[7rem] max-w-[9.5rem] sm:max-w-none";
            return (
              // min-w-0 + max-w-full: a flex child otherwise grows to the table's
              // natural width and pushes the whole page sideways on a phone.
              <Surface
                key={index}
                pad="none"
                className="min-w-0 max-w-full overflow-hidden"
              >
                <Table aria-label="Table">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      {block.header.map((cell, col) => (
                        <TableHead
                          key={col}
                          className={cn("text-small", align(col), col === 0 && sticky)}
                        >
                          <Inlines nodes={cell} internalOnly={internalOnly} />
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.rows.map((row, rowIndex) => (
                      <TableRow key={rowIndex}>
                        {row.map((cell, col) => (
                          <TableCell
                            key={col}
                            className={cn(
                              align(col),
                              col === 0 && cn(sticky, "font-medium text-fg"),
                            )}
                          >
                            <Inlines nodes={cell} internalOnly={internalOnly} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Surface>
            );
          }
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
  return (
    <MarkdownBlocks
      blocks={parseMarkdown(source, rich)}
      internalOnly={internalOnly}
      className={className}
    />
  );
}

/** Already-parsed blocks, for a caller that has transformed the tree (name links). */
export function MarkdownBlocks({
  blocks,
  internalOnly = false,
  className,
}: {
  blocks: Block[];
  internalOnly?: boolean;
  className?: string;
}) {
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
