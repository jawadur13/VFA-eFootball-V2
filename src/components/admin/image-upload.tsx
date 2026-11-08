"use client";

import { useRef, useState } from "react";
import { Upload, X, Loader2, Link2 } from "lucide-react";
import { browserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { friendlyUploadError } from "@/lib/upload-errors";

/**
 * Upload an image instead of pasting a URL (D2/D33).
 *
 * The file goes straight from the browser to Supabase Storage, so the same RLS
 * that guards the database guards the bucket: `can_write_media()` lets an admin
 * with the right capability write to the folder, and a manager write only to
 * their own club's. What lands in the form is still just a URL, so nothing
 * downstream had to change.
 *
 * The address field stays, collapsed, because an already-hosted image is a
 * legitimate case and taking it away would be a downgrade.
 */

// Matches the media bucket (migration 0048), which does not take SVG.
const ACCEPT = "image/png,image/jpeg,image/webp,image/avif";
const MAX_BYTES = 2 * 1024 * 1024; // the bucket's own limit, checked early

export function ImageUpload({
  name,
  folder,
  ownerId,
  defaultValue,
  label = "Image",
  shape = "square",
  allowAddress = true,
  readyNotice,
}: {
  name: string;
  /** Storage folder — the permission check keys off this. */
  folder: "teams" | "players" | "managers" | "news";
  /** The row this belongs to. Absent for a record that does not exist yet. */
  ownerId?: string;
  defaultValue?: string | null;
  label?: string;
  shape?: "square" | "wide";
  /** Show the "Use an address" option. Off on the manager forms (spec M13). */
  allowAddress?: boolean;
  /**
   * Shown beside the image after an upload, until the form is saved and the
   * page comes back with the new image as its saved value (spec M11) — e.g.
   * "New crest ready — press Save to publish".
   */
  readyNotice?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAddress, setShowAddress] = useState(false);
  // The last address an upload produced, so the notice knows it is new.
  const [uploaded, setUploaded] = useState<string | null>(null);
  const ready = Boolean(readyNotice && uploaded && url === uploaded && url !== (defaultValue ?? ""));
  const input = useRef<HTMLInputElement>(null);
  // A record being created has no id yet, so the folder is claimed up front.
  const scope = useRef(ownerId ?? crypto.randomUUID());

  async function upload(file: File) {
    setError(null);

    if (file.size > MAX_BYTES) {
      setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is 2 MB.`);
      return;
    }
    if (!ACCEPT.split(",").includes(file.type)) {
      setError("Images only — PNG, JPEG, WebP or AVIF.");
      return;
    }

    setUploading(true);
    try {
      const supabase = browserClient();
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "png";
      const path = `${folder}/${scope.current}/${Date.now().toString(36)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(path, file, { cacheControl: "31536000", upsert: false });

      if (uploadError) {
        // The storage policy speaks in row-level-security terms; say what it
        // actually means for the person looking at the screen.
        setError(friendlyUploadError(uploadError.message));
        return;
      }

      const { data } = supabase.storage.from("media").getPublicUrl(path);
      setUrl(data.publicUrl);
      setUploaded(data.publicUrl);
    } catch (thrown) {
      setError(friendlyUploadError(thrown instanceof Error ? thrown.message : null));
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {/* The form still submits a plain URL — this control is a nicer way to
          arrive at one, not a new storage format. */}
      <input type="hidden" name={name} value={url} />

      <div className="flex flex-wrap items-center gap-3">
        <Surface
          pad="none"
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden",
            shape === "wide" ? "h-16 w-28" : "size-16",
          )}
        >
          {url ? (
            // A plain img on purpose: the preview may point at an address the
            // admin just typed, which next/image would refuse outright.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="size-full object-contain" />
          ) : (
            <span className="text-small text-fg-subtle">None</span>
          )}
        </Surface>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => input.current?.click()}
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            {uploading ? "Uploading…" : url ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
          </Button>

          {url ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={uploading}
              onClick={() => setUrl("")}
            >
              <X className="size-4" />
              Remove
            </Button>
          ) : null}

          {allowAddress ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAddress((shown) => !shown)}
            >
              <Link2 className="size-4" />
              {showAddress ? "Hide address" : "Use an address"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Always mounted, so the notice is announced when it appears. */}
      <p role="status" className="text-small font-medium text-fg empty:hidden">
        {ready ? readyNotice : null}
      </p>

      {allowAddress && showAddress ? (
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://…"
          aria-label={`${label} address`}
        />
      ) : null}

      <p className="text-small text-fg-subtle">
        PNG, JPEG, WebP or AVIF, up to 2 MB.
      </p>

      {error ? (
        <p className="text-small text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
