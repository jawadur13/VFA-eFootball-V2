"use client";

import { useRef, useState, useTransition } from "react";
import {
  Bold,
  Italic,
  Link2,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Image as ImageIcon,
  Eye,
  Pencil,
} from "lucide-react";
import { searchInternalPages, type LinkSuggestion } from "@/app/admin/link-search";
import { classifyHref, invalidLinks } from "@/lib/markdown";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NoMatches } from "@/components/ui/no-matches";

/**
 * The one editor, shared by the rulebook and news (D25).
 *
 * It writes markdown behind a toolbar, so the admin never has to know that is
 * what it is — but the storage stays portable text rather than a proprietary
 * document blob. `rich` adds the block controls news needs; a rulebook point
 * gets inline marks only, because the tree already supplies its structure.
 *
 * Preview renders through the same component the public site uses, so what is
 * shown here is what will ship.
 */
export function MarkdownEditor({
  name,
  defaultValue = "",
  rich = false,
  rows = 6,
  placeholder,
  id,
}: {
  name: string;
  defaultValue?: string;
  rich?: boolean;
  rows?: number;
  placeholder?: string;
  id?: string;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  // Captured when the dialog opens: reading the selection during render would
  // be reading a ref during render, and would go stale anyway.
  const [linkText, setLinkText] = useState("");

  const broken = invalidLinks(value);

  /** Wrap the selection, or drop a placeholder the admin can type over. */
  function surround(before: string, after = before, fallback = "text") {
    const field = textarea.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end } = field;
    const selected = value.slice(start, end) || fallback;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  /** Prefix every selected line — lists, quotes and headings all work this way. */
  function prefixLines(prefix: string | ((index: number) => string)) {
    const field = textarea.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end } = field;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = value.indexOf("\n", end) === -1 ? value.length : value.indexOf("\n", end);
    const block = value.slice(lineStart, lineEnd) || "text";
    const prefixed = block
      .split("\n")
      .map((line, index) => (typeof prefix === "string" ? prefix : prefix(index)) + line)
      .join("\n");
    const next = value.slice(0, lineStart) + prefixed + value.slice(lineEnd);
    setValue(next);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(lineStart, lineStart + prefixed.length);
    });
  }

  function insertLink(href: string, text: string) {
    const field = textarea.current;
    const label = text.trim() || href;
    const snippet = `[${label}](${href})`;
    if (!field) {
      setValue(value + snippet);
      return;
    }
    const { selectionStart: start, selectionEnd: end } = field;
    const next = value.slice(0, start) + snippet + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  }

  function openLinkDialog() {
    const field = textarea.current;
    setLinkText(field ? value.slice(field.selectionStart, field.selectionEnd) : "");
    setLinkOpen(true);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "b") {
      event.preventDefault();
      surround("**");
    } else if (key === "i") {
      event.preventDefault();
      surround("*");
    } else if (key === "k") {
      event.preventDefault();
      openLinkDialog();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-bg-elev shadow-e1 p-1">
        <ToolbarButton label="Bold (Ctrl+B)" onClick={() => surround("**")}>
          <Bold className="size-4" />
        </ToolbarButton>
        <ToolbarButton label="Italic (Ctrl+I)" onClick={() => surround("*")}>
          <Italic className="size-4" />
        </ToolbarButton>
        <ToolbarButton label="Link (Ctrl+K)" onClick={openLinkDialog}>
          <Link2 className="size-4" />
        </ToolbarButton>

        {rich ? (
          <>
            <span className="mx-1 h-5 w-px bg-border" />
            <ToolbarButton label="Heading" onClick={() => prefixLines("## ")}>
              <Heading2 className="size-4" />
            </ToolbarButton>
            <ToolbarButton label="Sub-heading" onClick={() => prefixLines("### ")}>
              <Heading3 className="size-4" />
            </ToolbarButton>
            <ToolbarButton label="Bulleted list" onClick={() => prefixLines("- ")}>
              <List className="size-4" />
            </ToolbarButton>
            <ToolbarButton
              label="Numbered list"
              onClick={() => prefixLines((index) => `${index + 1}. `)}
            >
              <ListOrdered className="size-4" />
            </ToolbarButton>
            <ToolbarButton label="Quote" onClick={() => prefixLines("> ")}>
              <Quote className="size-4" />
            </ToolbarButton>
            <ToolbarButton
              label="Image"
              onClick={() => surround("![", "](/covers/example.webp)", "alt text")}
            >
              <ImageIcon className="size-4" />
            </ToolbarButton>
          </>
        ) : null}

        <span className="ml-auto" />
        <ToolbarButton
          label={preview ? "Back to editing" : "Preview"}
          onClick={() => setPreview((p) => !p)}
          active={preview}
        >
          {preview ? <Pencil className="size-4" /> : <Eye className="size-4" />}
        </ToolbarButton>
      </div>

      {/* The textarea stays mounted while previewing so the form still submits
          it and the caret position survives the toggle. */}
      <div hidden={preview}>
        <textarea
          id={id}
          ref={textarea}
          name={name}
          rows={rows}
          placeholder={placeholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-base text-fg-body shadow-xs outline-none md:text-body focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>

      {preview ? (
        <div className="min-h-24 rounded-lg bg-bg-elev shadow-e1 p-3">
          {value.trim().length === 0 ? (
            <p className="text-body text-fg-subtle">Nothing to preview yet.</p>
          ) : (
            <Markdown source={value} rich={rich} />
          )}
        </div>
      ) : null}

      {broken.length > 0 ? (
        <p className="text-small text-danger" role="alert">
          {broken.length === 1 ? "This link target" : "These link targets"} will not be
          followed: {broken.join(", ")}. Use a site path like /teams/aurora or a full
          https:// address.
        </p>
      ) : null}

      <LinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        initialText={linkText}
        onInsert={insertLink}
      />
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded p-1.5 pointer-coarse:grid pointer-coarse:size-11 pointer-coarse:place-items-center text-fg-muted transition-colors hover:bg-bg-hover hover:text-fg",
        active && "bg-bg-hover text-fg",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Search the site, or paste an address.
 *
 * Internal links are the common case — Q18 asked for exactly this — so the
 * search is what opens first and the URL field sits underneath it.
 */
function LinkDialog({
  open,
  onOpenChange,
  initialText,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialText: string;
  onInsert: (href: string, text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LinkSuggestion[]>([]);
  const [href, setHref] = useState("");
  const [text, setText] = useState(initialText);
  const [pending, startTransition] = useTransition();
  // Only the newest search may land: Clear and close bump it, so an answer
  // still in flight never refills a list that was just emptied.
  const latest = useRef(0);

  function search(next: string) {
    setQuery(next);
    const ticket = ++latest.current;
    startTransition(async () => {
      const found = await searchInternalPages(next);
      if (ticket === latest.current) setResults(found);
    });
  }

  function choose(suggestion: LinkSuggestion) {
    onInsert(suggestion.href, text || suggestion.label);
    close();
  }

  function close() {
    latest.current += 1;
    onOpenChange(false);
    setQuery("");
    setResults([]);
    setHref("");
  }

  const manualValid = classifyHref(href) !== null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setText(initialText);
        else close();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Insert a link</DialogTitle>
          <DialogDescription>
            Search the site for a club, player, manager, competition, article or
            rule point — or paste an address.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="link-text">Link text</Label>
            <Input
              id="link-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Leave empty to use the page name"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="link-search">Search the site</Label>
            <Input
              id="link-search"
              value={query}
              onChange={(event) => search(event.target.value)}
              placeholder="Aurora, 3.2, Gameweek…"
              autoComplete="off"
            />
            <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {pending && results.length === 0 && query.trim().length >= 2 ? (
                <p className="text-body text-fg-subtle">Searching…</p>
              ) : null}
              {!pending && query.trim().length >= 2 && results.length === 0 ? (
                <NoMatches
                  query={query}
                  compact
                  onClear={() => {
                    latest.current += 1;
                    setQuery("");
                    setResults([]);
                    document.getElementById("link-search")?.focus();
                  }}
                />
              ) : null}
              {results.map((suggestion) => (
                <button
                  key={`${suggestion.kind}-${suggestion.href}`}
                  type="button"
                  onClick={() => choose(suggestion)}
                  className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-body text-fg-body hover:bg-bg-hover"
                >
                  <span className="truncate">{suggestion.label}</span>
                  <Badge variant="outline">{suggestion.kind}</Badge>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="link-href">Or an address</Label>
            <Input
              id="link-href"
              value={href}
              onChange={(event) => setHref(event.target.value)}
              placeholder="https://example.com or /teams/aurora"
              autoComplete="off"
            />
            {href.length > 0 && !manualValid ? (
              <p className="text-small text-danger">
                Only site paths and https:// addresses can be linked.
              </p>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            disabled={!manualValid}
            onClick={() => {
              onInsert(href.trim(), text);
              close();
            }}
          >
            Insert
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
