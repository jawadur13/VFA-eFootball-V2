"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { fadeStyle, useScrollRow } from "./use-scroll-row"

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  )
}

/**
 * The row of tabs.
 *
 * The height is not fixed. It was `h-9` — 36px, with 4px of padding and a
 * 32px trigger inside it, so the content was 4px taller than the box. That
 * alone would have been invisible, but `overflow-x-auto` makes the *other*
 * axis compute to `auto` as well, so the browser fitted a vertical scrollbar
 * beside the last tab. On Windows, where scrollbars take up space rather than
 * floating over the content, it was plainly visible.
 *
 * It still scrolls sideways, because four competition tabs do not fit a phone
 * — `no-scrollbar` keeps that without drawing the bar, since the tabs
 * themselves already show there is more to the right.
 */
/*
 * Three presentations, all from CSS (spec §5.4):
 *
 * - Website, wide: the raised pill row above, unchanged.
 * - Website, phone: the same row, one line that scrolls sideways; the tabs
 *   never shrink, so no label is clipped.
 * - App, every size: a segmented control. A recessed `bg-bg-raised` track,
 *   the selected segment lifted to `bg-bg-elev` with a shadow, 44px segments.
 *   Full width on a phone, so the segments share it evenly when they fit.
 *
 * Whenever it overflows, the row fades at the right edge while there is more
 * to scroll to, and the tab that starts selected is scrolled into view on
 * mount (`useScrollRow`). The list keeps its own ref for that, so it does
 * not take one.
 */
function TabsList({
  className,
  style,
  onScroll,
  ...props
}: Omit<React.ComponentProps<typeof TabsPrimitive.List>, "ref">) {
  const { ref, fade, measure } = useScrollRow<HTMLDivElement>('[role="tab"][data-state="active"]')
  return (
    <TabsPrimitive.List
      ref={ref}
      data-slot="tabs-list"
      onScroll={(event) => {
        measure()
        onScroll?.(event)
      }}
      style={fadeStyle(fade, style)}
      className={cn(
        "no-scrollbar relative inline-flex w-fit max-w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto overflow-y-hidden rounded-xl bg-bg-elev p-1.5 text-fg-muted shadow-e1",
        "app:bg-bg-raised app:p-1 app:shadow-none app:phone:flex app:phone:w-full",
        className
      )}
      {...props}
    />
  )
}

/**
 * One tab.
 *
 * Bigger than it was: 40px tall and 16px of side padding, so it is a target
 * you can hit rather than a word you have to aim at. The selected one steps
 * *up* the surface ramp and takes a shadow, the way everything raised in this
 * design does — it used to go darker than the row it sits in, which is the one
 * direction that does not read as selected. On a touch screen it grows to
 * 44px, the smallest target a thumb can hit reliably.
 */
function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-10 pointer-coarse:min-h-11 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 text-body font-medium whitespace-nowrap transition-colors hover:text-fg data-[state=active]:bg-bg-raised data-[state=active]:text-fg data-[state=active]:shadow-e1 disabled:pointer-events-none disabled:opacity-50",
        // App: a segment of the segmented control, 44px at every pointer.
        "app:h-11 app:data-[state=active]:bg-bg-elev",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
