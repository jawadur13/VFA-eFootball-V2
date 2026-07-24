import Image from "next/image";

const competitions = [
  { code: "VPL", name: "Premier League", color: "text-comp-vpl" },
  { code: "VCL", name: "Champions League", color: "text-comp-vcl" },
  { code: "VCC", name: "Crown Cup", color: "text-comp-vcc" },
  { code: "VSS", name: "Super Shield", color: "text-comp-vss" },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-12 px-6 py-24">
      <div className="flex flex-col items-center gap-6 text-center">
        <Image
          src="/logos/VFA_logo.png"
          alt="VFA logo"
          width={120}
          height={120}
          priority
        />
        <h1 className="font-display text-4xl font-bold text-fg">
          Virtual Football Association
        </h1>
        <p className="max-w-md text-lg text-fg-muted">
          The official platform — tournaments, leagues, fixtures, standings, and
          stats.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {competitions.map((c) => (
          <div
            key={c.code}
            className="flex flex-col items-center gap-1 rounded-lg border border-border bg-bg-elev px-6 py-4"
          >
            <span className={`font-display text-2xl font-bold ${c.color}`}>
              {c.code}
            </span>
            <span className="text-sm text-fg-muted">{c.name}</span>
          </div>
        ))}
      </div>

      <p className="text-sm text-fg-subtle">M0 · Foundation scaffold</p>
    </main>
  );
}
