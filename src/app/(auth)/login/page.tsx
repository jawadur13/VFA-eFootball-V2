import Image from "next/image";
import { redirect } from "next/navigation";
import { getActor } from "@/server/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in — VFA",
};

export default async function LoginPage() {
  // Already signed in? Send them to their area.
  const actor = await getActor();
  if (actor) {
    redirect(actor.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Image
            src="/logos/VFA_logo.webp"
            alt="VFA logo"
            width={64}
            height={64}
            priority
            className="mb-2"
          />
          <CardTitle className="font-display text-2xl">
            Virtual Football Association
          </CardTitle>
          <CardDescription>Sign in to manage the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
