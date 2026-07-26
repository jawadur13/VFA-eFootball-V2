"use client";

import { useActionState, useEffect, useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { createNews, updateNews, type ActionResult } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

type Article = {
  id: string;
  title: string;
  body: string;
  excerpt: string | null;
  cover_url: string | null;
  status: "draft" | "published";
};

const initial: ActionResult = { error: null };

export function NewsDialog({ article }: { article?: Article }) {
  const editing = Boolean(article);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    editing ? updateNews : createNews,
    initial,
  );

  useEffect(() => {
    if (!pending && state.error === null && state !== initial) setOpen(false);
  }, [pending, state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="icon" aria-label="Edit article">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New article
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit article" : "New article"}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {editing ? (
            <>
              <input type="hidden" name="id" value={article!.id} />
              <input
                type="hidden"
                name="was_published"
                value={String(article!.status === "published")}
              />
            </>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              name="title"
              defaultValue={article?.title}
              placeholder="Matchweek 3 round-up"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="excerpt">Excerpt (optional)</Label>
            <Textarea
              id="excerpt"
              name="excerpt"
              defaultValue={article?.excerpt ?? ""}
              rows={2}
              placeholder="A short summary shown in listings."
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cover_url">Cover image URL (optional)</Label>
            <Input
              id="cover_url"
              name="cover_url"
              type="url"
              defaultValue={article?.cover_url ?? ""}
              placeholder="https://…"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="body">Body</Label>
            <Textarea
              id="body"
              name="body"
              defaultValue={article?.body}
              rows={10}
              placeholder="Write the article. Blank lines separate paragraphs."
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="status">Status</Label>
            <Select name="status" defaultValue={article?.status ?? "draft"}>
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {state.error ? (
            <p className="text-sm text-danger" role="alert">
              {state.error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Create article"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
