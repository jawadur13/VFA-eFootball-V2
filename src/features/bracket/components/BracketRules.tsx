import Link from "next/link";
import { BYES, newClubs, ordinal, skippedFinishes, type BracketRecord } from "../structure";

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** The same process in words: how a club gets its place, and why the bracket looks the way it does. */
export function BracketRules({ record }: { record: BracketRecord }) {
  const { season, table } = record.seededBy;
  const count = record.clubs.length;
  const skipped = skippedFinishes(record).map(ordinal);
  const fresh = newClubs(record).map((c) => c.name);

  const seeding = [`Every club gets a seed from 1 to ${count}, by its place in the ${season} ${table} table.`];
  if (skipped.length > 0)
    seeding.push(
      `The clubs that finished ${list(skipped)} are not in ${record.season.name}, so the clubs below them move up.`,
    );
  if (fresh.length > 0) seeding.push(`${list(fresh)} did not play in ${season}, so it is seeded last.`);

  const steps = [
    { title: "Seeding", text: seeding.join(" ") },
    {
      title: "Byes",
      text: `There are ${count} clubs and eight places in the Quarter-finals. Seeds 1 to ${BYES} go straight there. Seeds ${BYES + 1} to ${count} play Round 1 for the last three places.`,
    },
    { title: "Round 1", text: "The highest seed left meets the lowest: 6 v 11, 7 v 10 and 8 v 9." },
    {
      title: "Quarter-finals",
      text: "Seed 1 meets the winner of 8 v 9, seed 2 the winner of 7 v 10, and seed 3 the winner of 6 v 11. Seeds 4 and 5 meet each other.",
    },
    {
      title: "Semi-finals and Final",
      text: "The winner of QF1 meets the winner of QF4, and the winner of QF2 meets the winner of QF3. This keeps seeds 1 and 2 apart until the Final.",
    },
    {
      title: "One match, higher seed at home",
      text: "Every tie is a single match, the Final included, and the higher seed is the home club. If it is level at full time, extra time and then penalties decide it.",
    },
  ];

  return (
    <section aria-labelledby="bracket-rules" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="bracket-rules" className="font-display text-title text-fg">
          How it works
        </h2>
        <p className="max-w-[46rem] text-small text-fg-muted">
          The Crown Cup has no draw. The line-up follows from the seeds, as the{" "}
          <Link href="/rules" className="text-accent-blue hover:underline">
            rulebook
          </Link>{" "}
          sets out.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-comp-vcc/15 text-body font-bold text-badge-vcc-fg"
            >
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-body font-semibold text-fg">{step.title}</h3>
              <p className="text-small text-fg-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
