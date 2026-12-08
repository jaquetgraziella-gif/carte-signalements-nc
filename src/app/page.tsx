import { desc } from "drizzle-orm";
import { getDb } from "../../db";
import { facts } from "../../db/schema";
import { fmtDateTime, type FactDTO } from "@/lib/format";
import { Registry } from "@/components/Registry";
import { StatsBoard } from "@/components/StatsBoard";
import { CitationLab } from "@/components/CitationLab";
import { ReportForm } from "@/components/ReportForm";

export const dynamic = "force-dynamic";

async function loadFacts(): Promise<FactDTO[]> {
  try {
    const rows = await getDb().select().from(facts).orderBy(desc(facts.faitLe));
    return rows.map((r) => ({
      id: r.id,
      ref: r.ref,
      type: (r.type === "vol" ? "vol" : "agression") as FactDTO["type"],
      titre: r.titre,
      description: r.description,
      commune: r.commune,
      quartier: r.quartier,
      lat: r.lat,
      lng: r.lng,
      faitLe: r.faitLe instanceof Date ? r.faitLe.toISOString() : String(r.faitLe),
      gravite: (["eleve", "moyen", "faible"].includes(r.gravite)
        ? r.gravite
        : "moyen") as FactDTO["gravite"],
      statut: (["enquete", "elucide", "sanssuite"].includes(r.statut)
        ? r.statut
        : "enquete") as FactDTO["statut"],
      source: r.source,
    }));
  } catch (error) {
    console.error("lecture du registre", error);
    return [];
  }
}

export default async function Home() {
  const rows = await loadFacts();
  const agressions = rows.filter((f) => f.type === "agression").length;
  const vols = rows.length - agressions;
  const communes = new Set(rows.map((f) => f.commune)).size;
  const dernier = rows[0];

  return (
    <div id="top">
      {/* ——————————————————— HÉROS ——————————————————— */}
      <header className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <img
            src="images/hero-lagon.jpg"
            alt="Vue aérienne du lagon du Grand Nouméa à l'aube"
            className="h-full w-full object-cover"
            style={{ objectPosition: "50% 58%" }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(102deg, rgba(11,28,37,0.95) 0%, rgba(11,28,37,0.86) 34%, rgba(11,28,37,0.52) 66%, rgba(11,28,37,0.78) 100%)",
            }}
          />
        </div>

        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-14 border-r border-paper/20 xl:block">
          <span
            className="lbl absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[9.5px] text-paper/55"
            style={{ writingMode: "vertical-rl" }}
          >
            22°16′ S — 166°27′ E · relevé WGS 84
          </span>
        </div>

        <div className="mx-auto flex min-h-[88vh] max-w-[1600px] flex-col justify-between gap-10 px-5 py-10 sm:px-8 xl:pl-24">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-paper/25 pb-4">
            <span className="lbl text-[9.5px] text-paper/60">Observatoire des faits</span>
            <span className="lbl text-[9.5px] text-ocre">Nouvelle-Calédonie</span>
            <span className="lbl ml-auto text-[9.5px] text-paper/50">
              Mise à jour {dernier ? fmtDateTime(dernier.faitLe) : "—"}
            </span>
          </div>

          <div className="max-w-[19ch] rise sm:max-w-[16ch]">
            <h1 className="font-display text-[clamp(3rem,10.5vw,8.75rem)] font-black leading-[0.86] tracking-[-0.03em] text-paper">
              Ce qui arrive,
              <br />
              <span className="display-italic font-normal text-[#a8cbd3]">et où.</span>
            </h1>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <p className="max-w-[58ch] text-[15.5px] leading-[1.7] text-paper/80 lg:col-span-6 sm:text-[16.5px]">
              Agressions et vols de véhicules relevés commune par commune, du Grand Nouméa aux
              îles. Chaque fait est géorépertorié, référencé et{" "}
              <span className="text-paper">immédiatement citable</span> : coordonnées en degrés,
              minutes, secondes et en décimal, lien permanent compris.
            </p>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-2 border border-paper/25 sm:grid-cols-4">
                {[
                  { k: "Faits", v: rows.length },
                  { k: "Agressions", v: agressions },
                  { k: "Vols", v: vols },
                  { k: "Communes", v: communes },
                ].map((c, i) => (
                  <div
                    key={c.k}
                    className={`px-3 py-4 ${i > 0 ? "border-l border-paper/25" : ""} ${
                      i >= 2 ? "border-t border-paper/25 sm:border-t-0" : ""
                    } ${i === 2 ? "border-l-0 sm:border-l" : ""}`}
                  >
                    <div className="tnum font-display text-[clamp(1.9rem,3.4vw,2.9rem)] font-black leading-none text-paper">
                      {String(c.v).padStart(2, "0")}
                    </div>
                    <div className="lbl mt-2 text-[8.5px] text-paper/55">{c.k}</div>
                  </div>
                ))}
              </div>
              <a
                href="#carte"
                className="lbl mt-4 inline-flex items-center gap-2 border-b border-ocre pb-1 text-[10px] text-ocre transition-colors hover:border-paper hover:text-paper"
              >
                Ouvrir la planche ↓
              </a>
            </div>
          </div>
        </div>
      </header>

      <Registry facts={rows} />
      <StatsBoard facts={rows} />
      <CitationLab facts={rows} />
      <ReportForm />

      {/* ——————————————————— MÉTHODE ——————————————————— */}
      <section id="methode" className="mt-20 sm:mt-28">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
          <div className="grid gap-x-10 gap-y-4 border-t border-ink/25 pt-5 md:grid-cols-12">
            <div className="md:col-span-3">
              <div className="lbl text-[10px] text-ink/50">
                <span className="text-vermillon">VI</span>
                <span className="mx-2 opacity-40">/</span>Méthode & mentions
              </div>
            </div>
            <div className="md:col-span-6">
              <h2 className="font-display text-[clamp(1.9rem,3.6vw,3.1rem)] leading-[1.02] tracking-[-0.015em]">
                Une localisation, <span className="display-italic">rien de plus</span>
              </h2>
            </div>
            <div className="md:col-span-3">
              <p className="max-w-[38ch] text-[13.5px] leading-[1.6] text-ink/65">
                Le registre publie la nature du fait, la commune, le quartier, la date et la
                coordonnée. Jamais un nom, jamais une adresse exacte.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="border border-vermillon bg-vermillon/8 p-5 lg:col-span-5">
              <div className="lbl text-[9.5px] text-vermillon">Avertissement</div>
              <p className="mt-3 text-[13.5px] leading-[1.7] text-ink/80">
                <strong className="font-semibold">Prototype de démonstration.</strong> Les faits
                présentés ici sont des saisies d'exemple destinées à éprouver le dispositif : ils
                ne constituent ni une statistique officielle, ni un relevé judiciaire, et ne
                doivent pas être cités comme tels.
              </p>
              <p className="mt-3 text-[13.5px] leading-[1.7] text-ink/70">
                En production, l'alimentation s'appuierait sur les publications de l'ISNC (Institut
                de la statistique et des études économiques de Nouvelle-Calédonie), les bilans de
                la sécurité publique et de la gendarmerie, les communications des mairies et les
                dépôts de plainte dont la diffusion est autorisée.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
              <div className="border border-ink/25 bg-paper/70 p-5">
                <div className="lbl text-[9.5px] text-ink/55">Ce qui est publié</div>
                <ul className="mt-3 space-y-2 text-[13.5px] leading-[1.6] text-ink/75">
                  <li className="border-b border-ink/12 pb-2">Nature du fait (agression · vol)</li>
                  <li className="border-b border-ink/12 pb-2">Commune et quartier</li>
                  <li className="border-b border-ink/12 pb-2">Date et heure relevées</li>
                  <li className="border-b border-ink/12 pb-2">
                    Coordonnée WGS 84, arrondie au point de lieu public
                  </li>
                  <li>Statut de l'enquête et gravité estimée</li>
                </ul>
              </div>
              <div className="border border-ink/25 bg-paper/70 p-5">
                <div className="lbl text-[9.5px] text-ink/55">Règles de citation</div>
                <ol className="mt-3 space-y-2 text-[13.5px] leading-[1.6] text-ink/75">
                  <li className="border-b border-ink/12 pb-2">
                    1. Citer le n° de référence (NC-AAAA-0000)
                  </li>
                  <li className="border-b border-ink/12 pb-2">
                    2. Citer la commune et la date du fait
                  </li>
                  <li className="border-b border-ink/12 pb-2">
                    3. Citer la coordonnée en WGS 84
                  </li>
                  <li>4. Mentionner la date de consultation du registre</li>
                </ol>
                <a
                  href="#citer"
                  className="lbl mt-4 inline-block border-b border-vermillon pb-1 text-[9.5px] text-vermillon"
                >
                  Outil de citation →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-20 border-t border-ink/25 bg-paper-2/60">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-10 sm:px-8 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="lbl text-[11px]">
              Registre<span className="text-vermillon"> NC</span>
            </div>
            <p className="mt-2 max-w-[46ch] text-[12.5px] leading-[1.65] text-ink/60">
              Observatoire cartographique des agressions et des vols de véhicules en
              Nouvelle-Calédonie. Données de démonstration — voir la section Méthode.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {[
              ["#carte", "Planche"],
              ["#registre", "Registre"],
              ["#citer", "Citer"],
              ["#signaler", "Signaler"],
              ["#methode", "Méthode"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="lbl text-[9.5px] text-ink/55 hover:text-vermillon"
              >
                {label}
              </a>
            ))}
          </div>
          <div className="lbl text-[9.5px] text-ink/40 md:text-right">
            WGS 84 · 22°16′S 166°27′E
            <br />
            Édition {new Date().getFullYear()}
          </div>
        </div>
      </footer>
    </div>
  );
}
