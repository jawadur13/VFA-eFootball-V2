"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A password field you can read back.
 *
 * Typing a password you cannot see is how people mistype them, and the two
 * places this appears are the ones where that costs most: signing in, and an
 * owner setting the password of an admin who is not in the room.
 *
 * The toggle is a `button` with `type="button"` — inside a form, a button
 * without it submits, which would have made showing your password log you in.
 */
export function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = React.useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        // Room for the button, so a long password never runs under it.
        className={cn("pr-10", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((was) => !was)}
        // The label says what the button does, not what the state is.
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-fg-subtle transition-colors hover:text-fg focus-visible:text-fg"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
