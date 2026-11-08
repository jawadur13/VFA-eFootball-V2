import { Shield } from "lucide-react";
import { EmptyState } from "@/components/public/empty-state";

/**
 * What every club screen shows to a manager who has no club yet (spec M15,
 * M16): overview, branding, squad and auction all say the same thing, in the
 * same words, with the one place they can still do something.
 */
export function NoClub() {
  return (
    <EmptyState
      icon={Shield}
      title="No club yet"
      action={{ href: "/dashboard/profile", label: "Fill in your profile" }}
    >
      An admin links your account to a club. Until then there is no squad, branding or
      auction to manage — your own profile is ready whenever you are.
    </EmptyState>
  );
}
