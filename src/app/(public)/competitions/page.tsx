import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Competitions — VFA" };

export default async function CompetitionsPage() {
  const supabase = await createClient();
  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format, status")
    .order("code");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Competitions</h1>
        <p className="text-fg-muted">
          Four competitions make up a VFA season.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(competitions ?? []).map((c) => {
          const meta = COMPETITION_META[c.code];
          return (
            <Link
              key={c.id}
              href={`/competitions/${c.slug}`}
              className="flex items-center gap-4 rounded-xl border border-border bg-bg-elev p-5 transition-colors hover:bg-bg-hover"
            >
              <Image src={meta.logo} alt={c.name} width={64} height={64} />
              <div className="flex flex-col gap-1">
                <span
                  style={{ color: meta.accentVar }}
                  className="font-display text-xl font-bold"
                >
                  {c.name}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-fg-muted">
                    {FORMAT_LABEL[c.format]}
                  </span>
                  <Badge
                    variant={c.status === "active" ? "default" : "outline"}
                  >
                    {c.status}
                  </Badge>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
