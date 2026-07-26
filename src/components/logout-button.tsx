import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  return (
    <form action={logout}>
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        className="text-fg-muted hover:text-fg"
      >
        <LogOut className="size-4" />
        Sign out
      </Button>
    </form>
  );
}
