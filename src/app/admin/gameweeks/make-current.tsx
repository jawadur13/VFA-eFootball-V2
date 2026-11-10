"use client";

import { useEffect, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setCurrentGameweek } from "./actions";

/**
 * "Make current", with something to show for it: the button says it is
 * working while the change saves, and a toast says which week is now current
 * — or why it is not.
 */
export function MakeCurrentButton({ id, number }: { id: string; number: number }) {
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      const result = await setCurrentGameweek({ error: null }, formData);
      if (result.error) toast.error(result.error);
      else toast.success(`Gameweek ${number} is now current.`);
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-busy={pending || undefined}
      aria-label={`Make current: Gameweek ${number}`}
      onClick={run}
    >
      {pending ? "Saving…" : "Make current"}
    </Button>
  );
}

/**
 * Brings the current Gameweek's card into view once, on arrival — by
 * mid-season it is the fifteenth of nineteen cards. Instant under reduced
 * motion.
 *
 * Only on a fresh arrival: a page that comes back already scrolled (Back,
 * a reload, a refresh after Make current) keeps where it was, and a card
 * already fully on screen is left alone.
 */
export function ScrollToCurrent() {
  useEffect(() => {
    if (window.scrollY > 0) return;
    const card = document.querySelector<HTMLElement>("[data-current-gameweek]");
    if (!card) return;
    const box = card.getBoundingClientRect();
    if (box.top >= 0 && box.bottom <= window.innerHeight) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, []);
  return null;
}
