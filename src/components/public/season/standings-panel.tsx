import { FormGuide } from "@/components/public/form-guide";
import { Surface } from "@/components/ui/surface";
import { tableHighlights } from "@/components/public/standings-table.logic";
import type { StandingRow } from "@/components/public/standings-table";

/**
 * The few facts beside a league table on a wide screen: who scores most, who
 * concedes least, who is on a run. Read from the rows the table already has.
 */
export function StandingsPanel({ rows }: { rows: StandingRow[] }) {
  const facts = tableHighlights(rows);
  if (!facts) return null;
  return (
    <aside aria-label="Table notes" className="hidden lg:block">
      <Surface className="flex flex-col gap-4 p-4">
        <dl className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-small text-fg-subtle">Best attack</dt>
            <dd className="text-body text-fg">
              {facts.bestAttack.teamName}{" "}
              <span className="tnum text-fg-muted">{facts.bestAttack.value} goals</span>
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-small text-fg-subtle">Best defence</dt>
            <dd className="text-body text-fg">
              {facts.bestDefence.teamName}{" "}
              <span className="tnum text-fg-muted">{facts.bestDefence.value} conceded</span>
            </dd>
          </div>
        </dl>
        {facts.inForm.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-small font-medium text-fg-subtle">In form</h3>
            <ul className="flex flex-col gap-2">
              {facts.inForm.map((club) => (
                <li key={club.teamId} className="flex flex-col gap-1">
                  <span className="text-body text-fg">{club.teamName}</span>
                  <div className="@container">
                    <FormGuide results={club.form} compact />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Surface>
    </aside>
  );
}
