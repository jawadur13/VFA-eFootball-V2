import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-small font-medium whitespace-nowrap transition-[color,box-shadow] aria-invalid:border-destructive [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "bg-destructive text-white dark:bg-destructive/60 [a&]:hover:bg-destructive/90",
        outline:
          "border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
        // Semantic tints: the colour at 15% behind a label in the same hue,
        // lightened just enough (--badge-*-fg) to read on every kit surface.
        // scripts/contrast-check.mjs measures each one on all of them.
        success: "bg-success/15 text-badge-success-fg",
        warning: "bg-warning/15 text-badge-warning-fg",
        danger: "bg-danger/15 text-badge-danger-fg",
        gold: "bg-gold/15 text-badge-gold-fg",
        // Solid, with a leading dot, so "live" reads even in a row of tints.
        live: "bg-danger text-bg before:size-1.5 before:rounded-full before:bg-current",
        vpl: "bg-comp-vpl/15 text-badge-vpl-fg",
        vcl: "bg-comp-vcl/15 text-badge-vcl-fg",
        vcc: "bg-comp-vcc/15 text-badge-vcc-fg",
        vss: "bg-comp-vss/15 text-badge-vss-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
