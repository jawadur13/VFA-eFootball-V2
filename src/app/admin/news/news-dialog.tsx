"use client";

import { useId, useState, useTransition } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createNews, updateNews } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { ImageUpload } from "@/components/admin/image-upload";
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
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = editing ? updateNews : createNews;

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await submit(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        toast.success(editing ? "Article saved." : "Article created.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label={`Edit ${article!.title}`}>
            <Pencil className="size-4" />
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            New article
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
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

          <div
            className="flex flex-col gap-2"
            role="group"
            aria-labelledby={`${uid}-image`}
          >
            <Label asChild>
              <span id={`${uid}-image`}>Cover image (optional)</span>
            </Label>
            <ImageUpload
              name="cover_url"
              folder="news"
              ownerId={article?.id}
              defaultValue={article?.cover_url}
              label="Cover"
              shape="wide"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="body">Body</Label>
            {/* The same editor the rulebook uses (D25), with the block
                controls a long-form article needs. */}
            <MarkdownEditor
              id="body"
              name="body"
              defaultValue={article?.body ?? ""}
              rich
              rows={12}
              placeholder="Write the article. Select text and use the toolbar, or Ctrl+K to link to a club, player or rule."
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

          {error ? (
            <p className="text-body text-danger" role="alert">
              {error}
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
