import { SectionHead } from "./SectionHead";
import {
  fmtDateShort,
  TYPE_COLOR,
  TYPE_LABEL_PLURAL,
  type FactDTO,
  type FactType,
} from "@/lib/format";

function monthsWindow(facts: FactDTO[]) {
  if (!facts.length) return [];
  const dates = facts.map((f) => new Date(f.faitLe));
  const max = new Date(Math.max(...dates.map((d) => d.getTime())));
  const out: { key: string; label: string; year: number; month: number }[] = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(max.getFullYear(), max.getMonth() - i, 1);
    out.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][d.getMonth()],
      year: d.getFullYear(),
      month: d.getMonth(),
    });
  }
  return out;
}

export function StatsBoard({ facts }: { facts: FactDTO[] }) {
  const total = facts.length;
  const byType = (t: FactType) => facts.filter((f) => f.type === t).length;
  const agressions = byType("agression");
  const vols = byType("vol");
  const communesCount = new Set(facts.map((f) => f.commune)).size;
  const eleve = facts.filter((f) => f.gravite === "eleve").length;
  const elucide = facts.filter((f) => f.statut === "elucide").length;

  const parCommune = Array.from(
    facts
      .reduce((acc, f) => {
        const cur = acc.get(f.commune) ?? {
          commune: f.commune,
          agression: 0,
          vol: 0,
          total: 0,
        };
        cur[f.type as "agression" | "vol"] += 1;
        cur.total += 1;
        acc.set(f.commune, cur);
        return acc;
      }, new Map<string, { commune: string; agression: number; vol: number; total: number }>())
      .values(),
  )
    .sort((a, b) => b.total - a.total || a.commune.localeCompare(b.commune, "fr"))
    .slice(0, 12);
  const maxCommune = Math.max(1, ...parCommune.map((c) => c.total));

  const win = monthsWindow(facts);
  const parMois = win.map((m) => {
    const inMonth = facts.filter((f) => {
      const d = new Date(f.faitLe);
      return d.getFullYear() === m.year && d.getMonth() === m.month;
    });
    return {
      ...m,
      agression: inMonth.filter((f) => f.type === "agression").length,
      vol: inMonth.filter((f) => f.type === "vol").length,
      total: inMonth.length,
    };
  });
  const maxMois = Math.max(1, ...parMois.map((m) => m.total));

  const chiffres = [
    { label: "Faits enregistrés", value: total, note: "depuis l'ouverture du registre" },
    { label: "Agressions", value: agressions, note: `${((agressions / (total || 1)) * 100).toFixed(0)} % du total` },
    { label: "Vols de véhicules", value: vols, note: `${((vols / (total || 1)) * 100).toFixed(0)} % du total` },
    { label: "Communes concernées", value: communesCount, note: `sur 33 communes` },
  ];

  return (
    <section id="chiffres" className="mt-20 sm:mt-28">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
        <SectionHead
          num="III"
          kicker="Les chiffres"
          title={
            <>
              Ce que dit <span className="display-italic">l'index</span>
            </>
          }
          sub="Lecture statistique du registre : répartition par commune, par mois et par nature de fait. Les totaux suivent les filtres de la planche."
        />

        <div className="mt-6 grid grid-cols-2 border border-ink/25 lg:grid-cols-4">
          {chiffres.map((c, i) => (
            <div
              key={c.label}
              className={`px-4 py-6 sm:px-6 ${i % 2 === 1 ? "border-l border-ink/20" : ""} ${
                i >= 2 ? "border-t border-ink/20 lg:border-t-0" : ""
              } ${i > 0 ? "lg:border-l lg:border-ink/20" : ""}`}
            >
              <div className="lbl text-[9px] text-ink/50">{c.label}</div>
              <div className="tnum mt-2 font-display text-[clamp(2.6rem,5vw,4.2rem)] font-black leading-none tracking-[-0.03em]">
                {String(c.value).padStart(2, "0")}
              </div>
              <div className="mt-2 text-[11.5px] text-ink/50">{c.note}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Par commune */}
          <div className="border border-ink/25 bg-paper/70 p-5 lg:col-span-7">
            <div className="flex items-baseline justify-between border-b border-ink/20 pb-2">
              <h3 className="lbl text-[10px] text-ink/70">Faits par commune</h3>
              <span className="lbl text-[9px] text-ink/40">top 12 · empilé par nature</span>
            </div>
            <ul className="mt-4 space-y-2.5">
              {parCommune.map((c) => (
                <li key={c.commune} className="grid grid-cols-[128px_1fr_34px] items-center gap-3">
                  <span className="truncate text-[12.5px] text-ink/80" title={c.commune}>
                    {c.commune}
                  </span>
                  <span className="flex h-4 w-full bg-ink/8">
                    <span
                      className="h-full transition-[width] duration-500"
                      style={{
                        width: `${(c.agression / maxCommune) * 100}%`,
                        backgroundColor: TYPE_COLOR.agression,
                      }}
                    />
                    <span
                      className="h-full transition-[width] duration-500"
                      style={{
                        width: `${(c.vol / maxCommune) * 100}%`,
                        backgroundColor: TYPE_COLOR.vol,
                      }}
                    />
                  </span>
                  <span className="tnum text-right font-mono text-[11px] text-ink/70">{c.total}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Par mois + répartition */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="border border-ink/25 bg-paper/70 p-5">
              <div className="flex items-baseline justify-between border-b border-ink/20 pb-2">
                <h3 className="lbl text-[10px] text-ink/70">Faits par mois</h3>
                <span className="lbl text-[9px] text-ink/40">8 derniers mois</span>
              </div>
              <div className="mt-5 flex h-[132px] items-end gap-2">
                {parMois.map((m) => (
                  <div key={m.key} className="flex h-full flex-1 flex-col justify-end gap-1">
                    <span className="tnum text-center font-mono text-[10px] text-ink/60">
                      {m.total || ""}
                    </span>
                    <div
                      className="flex w-full flex-col justify-end"
                      style={{ height: `${(m.total / maxMois) * 100}%` }}
                    >
                      <div
                        style={{
                          height: `${m.total ? (m.vol / m.total) * 100 : 0}%`,
                          backgroundColor: TYPE_COLOR.vol,
                        }}
                      />
                      <div
                        style={{
                          height: `${m.total ? (m.agression / m.total) * 100 : 0}%`,
                          backgroundColor: TYPE_COLOR.agression,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2 border-t border-ink/20 pt-2">
                {parMois.map((m) => (
                  <span
                    key={m.key}
                    className="lbl flex-1 text-center text-[9px] text-ink/45"
                    title={`${m.year}`}
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="border border-ink/25 bg-paper/70 p-5">
              <h3 className="lbl border-b border-ink/20 pb-2 text-[10px] text-ink/70">
                Nature & gravité
              </h3>
              <div className="mt-4 flex h-6 w-full overflow-hidden border border-ink/20">
                <div
                  style={{ width: `${(agressions / (total || 1)) * 100}%`, backgroundColor: TYPE_COLOR.agression }}
                />
                <div
                  style={{ width: `${(vols / (total || 1)) * 100}%`, backgroundColor: TYPE_COLOR.vol }}
                />
              </div>
              <ul className="mt-3 space-y-1.5 text-[12.5px]">
                <li className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: TYPE_COLOR.agression }} />
                    {TYPE_LABEL_PLURAL.agression}
                  </span>
                  <span className="tnum font-mono text-[11.5px] text-ink/70">{agressions}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: TYPE_COLOR.vol }} />
                    {TYPE_LABEL_PLURAL.vol}
                  </span>
                  <span className="tnum font-mono text-[11.5px] text-ink/70">{vols}</span>
                </li>
                <li className="flex items-center justify-between border-t border-ink/15 pt-1.5 text-ink/60">
                  <span>Gravité élevée</span>
                  <span className="tnum font-mono text-[11.5px]">{eleve}</span>
                </li>
                <li className="flex items-center justify-between text-ink/60">
                  <span>Dossiers élucidés</span>
                  <span className="tnum font-mono text-[11.5px]">{elucide}</span>
                </li>
              </ul>
              <p className="mt-3 border-t border-ink/15 pt-2 font-mono text-[10px] leading-[1.6] text-ink/45">
                Dernière inscription :{" "}
                {facts.length ? fmtDateShort(facts[0].faitLe) : "—"} · effectif {total}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
