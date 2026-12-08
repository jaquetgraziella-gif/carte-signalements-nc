"use client";

import { useEffect, useMemo, useState } from "react";
import { SectionHead } from "./SectionHead";
import {
  citation,
  CITATION_FORMATS,
  copyText,
  fmtDateTime,
  toDecimal,
  toDMS,
  TYPE_COLOR,
  TYPE_LABEL,
  type CitationFormat,
  type FactDTO,
} from "@/lib/format";

export function CitationLab({ facts }: { facts: FactDTO[] }) {
  const [ref, setRef] = useState<string>(facts[0]?.ref ?? "");
  const [format, setFormat] = useState<CitationFormat>("court");
  const [copied, setCopied] = useState(false);
  // Origine connue uniquement après hydration, pour éviter tout décalage de rendu.
  const [origin, setOrigin] = useState<string>("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const fact = useMemo(() => facts.find((f) => f.ref === ref) ?? facts[0] ?? null, [facts, ref]);
  const text = fact ? citation(fact, format, origin) : "";

  const doCopy = async () => {
    const ok = await copyText(text);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2400);
  };

  if (!fact) return null;

  return (
    <section id="citer" className="mt-20 sm:mt-28">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
        <SectionHead
          num="IV"
          kicker="Citer une localisation"
          title={
            <>
              Recopier <span className="display-italic">la coordonnée</span>
            </>
          }
          sub="Trois formats de citation prêts à coller : note de bas de page, référence complète ou relevé géographique. Chaque citation porte le n° de référence et le lien permanent du fait."
        />

        <div className="mt-6 grid gap-0 border border-ink/25 lg:grid-cols-12">
          {/* Sélection */}
          <div className="border-b border-ink/20 bg-paper-2/60 p-5 lg:col-span-4 lg:border-b-0 lg:border-r">
            <label className="block">
              <span className="lbl block text-[9px] text-ink/50">Fait à citer</span>
              <select
                value={fact.ref}
                onChange={(e) => setRef(e.target.value)}
                className="mt-1.5 w-full appearance-none border border-ink/30 bg-paper px-3 py-2.5 text-[13px] outline-none focus:border-ink"
              >
                {facts.map((f) => (
                  <option key={f.ref} value={f.ref}>
                    {f.ref} — {f.commune} · {TYPE_LABEL[f.type]}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-4 border-t border-ink/20 pt-4">
              <span className="lbl block text-[9px] text-ink/50">Format</span>
              <div className="mt-1.5 space-y-1.5">
                {CITATION_FORMATS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFormat(c.id)}
                    className={`block w-full border px-3 py-2 text-left transition-colors ${
                      format === c.id
                        ? "border-ink bg-ink text-paper"
                        : "border-ink/25 text-ink/70 hover:border-ink/70"
                    }`}
                  >
                    <span className="lbl block text-[9.5px]">{c.label}</span>
                    <span
                      className={`block text-[11px] ${format === c.id ? "text-paper/65" : "text-ink/45"}`}
                    >
                      {c.hint}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-ink/20 pt-4">
              <div className="flex gap-2">
                <span className="lbl w-[68px] shrink-0 text-[9px] text-ink/45">Position</span>
                <span className="tnum font-mono text-[11px] leading-5 text-lagon">
                  {toDMS(fact.lat, fact.lng)}
                </span>
              </div>
              <div className="flex gap-2">
                <span className="lbl w-[68px] shrink-0 text-[9px] text-ink/45">Décimal</span>
                <span className="tnum font-mono text-[11px] leading-5 text-ink/70">
                  {toDecimal(fact.lat, fact.lng)}
                </span>
              </div>
              <div className="flex gap-2">
                <span className="lbl w-[68px] shrink-0 text-[9px] text-ink/45">Date</span>
                <span className="tnum font-mono text-[11px] leading-5 text-ink/70">
                  {fmtDateTime(fact.faitLe)}
                </span>
              </div>
            </div>
          </div>

          {/* Aperçu */}
          <div className="flex flex-col lg:col-span-8">
            <div className="flex items-center justify-between border-b border-ink/20 px-5 py-3">
              <span className="lbl text-[9.5px] text-ink/55">Aperçu de la citation</span>
              <span className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5"
                  style={{ backgroundColor: TYPE_COLOR[fact.type] }}
                />
                <span className="lbl text-[9.5px] text-ink/70">{fact.ref}</span>
              </span>
            </div>

            <div className="flex-1 px-5 py-6 sm:px-8 sm:py-8">
              <p className="font-mono text-[13.5px] leading-[1.85] text-ink sm:text-[15px]">
                <span className="text-ink/35">«&nbsp;</span>
                {text}
                <span className="text-ink/35">&nbsp;»</span>
              </p>

              <div className="mt-6 grid gap-3 border-t border-ink/20 pt-5 sm:grid-cols-3">
                <div>
                  <div className="lbl text-[9px] text-ink/45">Référence</div>
                  <div className="tnum mt-1 font-mono text-[12px]">{fact.ref}</div>
                </div>
                <div>
                  <div className="lbl text-[9px] text-ink/45">Lien permanent</div>
                  <div className="mt-1 truncate font-mono text-[12px] text-lagon">
                    {(origin || "https://registre-nc.nc") + `/#fait-${fact.ref}`}
                  </div>
                </div>
                <div>
                  <div className="lbl text-[9px] text-ink/45">Localité</div>
                  <div className="mt-1 text-[12px]">
                    {fact.quartier ? `${fact.quartier}, ` : ""}
                    {fact.commune}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-ink/20 bg-paper-2/60 px-5 py-3">
              <button
                type="button"
                onClick={doCopy}
                className="lbl border border-vermillon bg-vermillon px-4 py-2.5 text-[9.5px] text-paper transition-opacity hover:opacity-90"
              >
                {copied ? "✓ Citation copiée dans le presse-papier" : "Copier la citation"}
              </button>
              <a
                href={`#fait-${fact.ref}`}
                className="lbl border border-ink/30 px-4 py-2.5 text-[9.5px] text-ink/70 transition-colors hover:border-ink hover:text-ink"
              >
                Ouvrir sur la planche
              </a>
              <span className="lbl ml-auto text-[9px] text-ink/40">
                {CITATION_FORMATS.find((c) => c.id === format)?.label} · WGS 84
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
