# 8 · Spec — Rulebook CMS (D8)

> Part of the [audit pack](./README.md). Updated after round 2: maximum depth is
> **4 numeric segments** (D22), sections keep **both heading and body** (D23), the
> workflow is **Draft → Preview → Publish** (D24), and the editor is **shared with
> news and supports internal links** (D25).

---

## 1 · What this actually is

A **tree editor**. Not a text field, not a markdown page. Three parts: a tree data
model, a numbering algorithm, and an editing UI that makes reordering and nesting
feel effortless.

Three principles:

1. **Numbers are never stored.** They are derived from position + depth at read
   time. Storing `"3.3.1"` means every reorder rewrites hundreds of rows and any
   bug leaves permanently wrong numbering.
2. **Structure operations save immediately; text edits save explicitly.**
3. **Every drag has a keyboard/button equivalent** — protects touch devices and
   accessibility, and means the feature ships even if drag-and-drop slips.

---

## 2 · Data model

```sql
create type rule_style as enum ('numbered', 'bullet', 'plain');

create table rule_nodes (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references rule_nodes (id) on delete cascade,
  position   int  not null,               -- order among siblings, 0-based, gap-free
  depth      int  not null,               -- 0 = top level … 3 = deepest  (D22)
  style      rule_style not null default 'numbered',
  heading    text,                        -- optional title at ANY level (D23)
  body       text not null default '',    -- markdown, inline subset (§4)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rule_nodes_depth_range check (depth between 0 and 3)
);

create index rule_nodes_parent_idx on rule_nodes (parent_id, position);
```

**Depth (D22).** Four numeric segments maximum: `1`, `1.2`, `1.2.3`, `1.2.3.4`.
`depth = 0` is a top-level section; `depth = 3` is the deepest sub-point. Enforced
by the `check` above plus a trigger asserting `depth = parent.depth + 1`.

**Heading + body (D23).** Both are optional at every level, so a node can be:
a titled section (`heading` only), a plain rule (`body` only), or a titled rule
with text (both). The admin UI shows one field per line and reveals the other on
demand, so the common case stays one input.

**Ordering.** `position` is a gap-free integer per sibling group. Every structural
operation sends the **whole ordered id list for the affected parent(s)**, and the
server rewrites `0..n-1` in one transaction — no fractional-index drift, and
"move between parents" is just two lists.

---

## 3 · Numbering algorithm

Fetch the flat list once (a rulebook is a few hundred rows), build the tree and
compute numbers **in TypeScript** — trivially unit-testable, which a recursive SQL
CTE is not.

```ts
// src/lib/rulebook.ts
export type RuleNode = {
  id: string; parentId: string | null; position: number;
  depth: number; style: 'numbered' | 'bullet' | 'plain';
  heading: string | null; body: string;
};

export type NumberedNode = RuleNode & {
  number: string | null;     // "3.3.1" — null for bullet/plain
  anchor: string;            // "3-3-1" — deep-link target
  children: NumberedNode[];
};

// Only `numbered` siblings consume a counter, so a bullet inserted between
// 3.2 and 3.3 does not shift its siblings' numbers.
function number(nodes: RuleNode[], parentNumber = ''): NumberedNode[] {
  let counter = 0;
  return nodes.sort(byPosition).map((n) => {
    const num = n.style === 'numbered'
      ? (parentNumber ? `${parentNumber}.${++counter}` : `${++counter}`)
      : null;
    return { ...n, number: num, anchor: (num ?? n.id).replaceAll('.', '-'),
             children: number(childrenOf(n), num ?? parentNumber) };
  });
}
```

Baked-in decisions — change only deliberately:

| Question | Behaviour |
|---|---|
| Do bullets consume a number? | **No.** `3.1`, `•`, `3.2`. |
| What do children of a bullet inherit? | The nearest **numbered** ancestor's number. |
| Is `plain` different from `bullet`? | Yes — an unmarked paragraph, for intro text under a section. |

Unit tests: mixed styles, four-level nesting, reorder, indent/outdent, deleting a
middle node, and the bullet-does-not-consume rule.

---

## 4 · The editor (D25) — shared with news

Round 1 recommended a dependency-free bold/italic editor. Your round-2 answers
changed the requirement: news articles need **links to internal pages** (Q18) and
news uses the **same editor** (Q24). So:

**One editor component, markdown-backed, two feature levels.**

| | Rulebook point | News article |
|---|---|---|
| Marks | bold · italic · **link** | bold · italic · link · heading · list · quote · image |
| Why the difference | the tree already provides structure — headings and lists inside a rule point would fight the numbering | long-form prose needs structure |

Design:

- **Storage:** markdown `text`. Portable, diff-able, survives any backend change,
  and needs no migration if you later swap the editor.
- **Editing:** a toolbar (⌘B / ⌘I / ⌘K) that writes markdown behind the scenes,
  with a live preview. The admin never needs to know it is markdown.
- **Link picker:** a dialog that searches internal pages — team, player, manager,
  competition, news article, rule point — and inserts `[text](/teams/…)`; or accepts
  a pasted external URL. **This is the feature you asked for in Q18.**
- **Rendering:** a markdown renderer with **raw HTML disabled**, so stored XSS is
  impossible by construction. Internal links render as `<Link>` (client-side
  navigation), external links get `target="_blank" rel="noopener noreferrer"` and a
  small outbound icon.
- **Validation on save:** reject link targets that are neither an internal path nor
  `http(s)`, and warn on internal links pointing at a page that no longer exists.

Confirm the news feature list in [12 Q48](./12-followup-questions.md).

---

## 5 · Admin UI (`/admin/rules`)

```
┌───────────────────────────────────────────────────────────────┐
│  Rulebook   ● Draft (3 unpublished changes)  [Preview] [Publish] │
├───────────────────────────────────────────────────────────────┤
│ ⠿  1   Season structure                          ▾  ⋯          │
│ ⠿    1.1  A VFA season runs four competitions…      ⋯          │
│ ⠿    1.2  Every match belongs to a Gameweek…        ⋯          │
│ ⠿      1.2.1  Results may be submitted…             ⋯          │
│ ⠿      •      Late submissions are recorded…        ⋯          │
│ ⠿  2   Match results                             ▾  ⋯          │
└───────────────────────────────────────────────────────────────┘
   ⠿ drag handle   ▾ collapse subtree   ⋯ row menu
```

| Action | Shortcut | Server effect |
|---|---|---|
| Add sibling below | `Enter` at end of a row | insert at `position + 1` |
| Add child | `Tab` on a new empty row | insert with `parent = current`, `depth + 1` |
| Indent | `Tab` | re-parent to the previous sibling; **blocked past depth 3** |
| Outdent | `Shift+Tab` | re-parent to the grandparent, after the old parent |
| Move up / down | `Alt+↑` / `Alt+↓` | swap positions |
| Toggle numbered ↔ bullet ↔ plain | row menu | `style` update; numbers recompute live |
| Add/remove heading | row menu | reveals the `heading` field (D23) |
| Delete | row menu | **confirm**, showing "this also deletes N sub-points" |

Also: optimistic renumbering on the client, collapse/expand with the collapsed set
in `localStorage`, a "maximum depth" hint at depth 3, and a Preview toggle that
renders exactly what `/rules` will show.

**Drag-and-drop:** `@dnd-kit` (sortable tree, keyboard sensors included). Verify its
React 19 peer range before committing; if it fights React 19, ship the button-based
reordering first — it satisfies the requirement — and add DnD after.

---

## 6 · Public rendering (`/rules`)

- Sticky table of contents from `depth = 0` sections; accordion on mobile.
- Every node gets an `id` anchor (`#3-3-1`) so a rule can be linked in a dispute —
  the single most useful property of a numbered rulebook, and the target of the
  news link picker.
- "Copy link" on hover; print stylesheet; server-rendered and cached, invalidated
  by tag on publish.
- Shows "Last updated <date>" from the latest publication.

---

## 7 · Draft → Preview → Publish (D24)

```sql
create table rule_publications (
  id           uuid primary key default gen_random_uuid(),
  content      jsonb not null,          -- the whole tree, serialised
  published_at timestamptz not null default now(),
  published_by uuid references profiles (id)
);
```

- `rule_nodes` is the **live draft** — admins edit it freely; the public never sees it.
- **Preview** renders the draft tree through the public renderer.
- **Publish** serialises the whole tree into a new `rule_publications` row.
  Publishing the entire document at once (rather than per-node) keeps numbering
  coherent — a half-published rulebook would have gaps.
- `/rules` renders the **latest publication**, so mid-season editing is invisible
  until you are ready.
- Free version history: every publication is retained, so you can diff or restore.
- **Season close (D18)** copies the latest publication into the season snapshot, so
  an archived season shows the rules as they stood then.

The admin header shows `● Draft (N unpublished changes)` whenever the live tree
differs from the latest publication.

---

## 8 · Build order & estimate

| Step | Work | Size |
|---|---|---|
| 1 | Migration + `src/lib/rulebook.ts` (tree + numbering) + unit tests | 0.5 d |
| 2 | Shared markdown editor + link picker (**R4-3**, also used by news) | 1–1.5 d |
| 3 | Server actions: create, update heading/body/style, move, delete subtree | 0.5 d |
| 4 | Admin tree UI with button-based structure ops + preview | 1 d |
| 5 | Draft/publish + publication history | 0.5 d |
| 6 | Public `/rules` with TOC, anchors, print | 0.5 d |
| 7 | Drag-and-drop layer | 0.5 d |
| 8 | Season snapshot on close (needs D12) | 2 h |

**≈ 4–5 days** including the shared editor, which news also gets for free.

## 9 · Definition of done

- [ ] Admin builds `1 → 1.1 → 1.2 → 1.2.1 → 1.2.2 → 2 → 2.1 …` without typing a number.
- [ ] Indent works to `1.2.3.4` and refuses the fifth level with a clear message.
- [ ] Dragging `1.2` above `1.1` renumbers both instantly; moving a parent carries its subtree.
- [ ] A bullet between two numbered points does not disturb their numbers.
- [ ] Bold / italic / bold-italic and internal + external links render correctly in
      preview and on `/rules`.
- [ ] Edits are invisible on `/rules` until Publish; the header shows unpublished changes.
- [ ] `/rules#3-3-1` scrolls to the right point, and a news article can link to it.
- [ ] Deleting a point warns about its sub-points and removes them atomically.
- [ ] Nothing on `/rules` is hardcoded in a component any more.
