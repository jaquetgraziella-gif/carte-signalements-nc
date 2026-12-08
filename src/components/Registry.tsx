"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { SectionHead } from "./SectionHead";
import {
  citation,
  CITATION_FORMATS,
  copyText,
  fmtDateShort,
  fmtDateTime,
  GRAVITE_LABEL,
  siteUrl,
  STATUT_LABEL,
  toDecimal,
  toDMS,
  TYPE_COLOR,
  TYPE_LABEL,
  type CitationFormat,
  type FactDTO,
  type FactType,
  type Gravite,
} from "@/lib/format";

type SortKey = "date" | "commune";
const ALL_TYPES: FactType[] = ["agression", "vol"];
const ALL_GRAVITES: Gravite[] = ["eleve", "moyen", "faible"];

const PERIODES = [
  { id: "toutes", label: "Tout" },
  { id: "90j", label: "90 j" },
  { id: "12m", label: "12 mois" },
];

export function Registry({ facts }: { facts: FactDTO[] }) {
  const [types, setTypes] = useState<FactType[]>(ALL_TYPES);
  const [commune, setCommune] = useState("toutes");
  const [periode, setPeriode] = useState("toutes");
  const [gravite, setGravite] = useState("toutes");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "date",
    dir: "desc",
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [citFormat, setCitFormat] = useState<CitationFormat>("court");
  const [mapReady, setMapReady] = useState(false);

  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const communes = useMemo(
    () => Array.from(new Set(facts.map((f) => f.commune))).sort((a, b) => a.localeCompare(b, "fr")),
    [facts],
  );

  const filtered = useMemo(() => {
    const now = Date.now();
    const limit =
      periode === "90j" ? now - 90 * 864e5 : periode === "12m" ? now - 365 * 864e5 : null;
    const ql = q.trim().toLowerCase();
    const out = facts.filter((f) => {
      if (!types.includes(f.type)) return false;
      if (commune !== "toutes" && f.commune !== commune) return false;
      if (gravite !== "toutes" && f.gravite !== gravite) return false;
      if (limit !== null && new Date(f.faitLe).getTime() < limit) return false;
      if (ql) {
        const hay = `${f.ref} ${f.titre} ${f.commune} ${f.quartier ?? ""} ${f.description}`.toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      return true;
    });
    out.sort((a, b) => {
      const cmp =
        sort.key === "date"
          ? new Date(a.faitLe).getTime() - new Date(b.faitLe).getTime()
          : a.commune.localeCompare(b.commune, "fr") || a.ref.localeCompare(b.ref);
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return out;
  }, [facts, types, commune, gravite, periode, q, sort]);

  const selected = selectedId === null ? null : (facts.find((f) => f.id === selectedId) ?? null);

  const toggleType = (t: FactType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const reset = () => {
    setTypes(ALL_TYPES);
    setCommune("toutes");
    setPeriode("toutes");
    setGravite("toutes");
    setQ("");
  };

  const doCopy = async (text: string, key: string) => {
    const ok = await copyText(text);
    setCopied(ok ? key : "erreur");
    window.setTimeout(() => setCopied(null), 2400);
  };

  /* ————— initialisation de la planche —————
     leaflet est importé dynamiquement : il accède à `window` au chargement
     du module, ce qui ferait échouer le rendu serveur. */
  useEffect(() => {
    const host = mapEl.current;
    if (!host || mapRef.current) return;
    let disposed = false;
    let ro: ResizeObserver | null = null;

    (async () => {
      try {
        const mod = (await import("leaflet")) as typeof import("leaflet") & {
          default?: typeof import("leaflet");
        };
        const L = mod.default ?? mod;
        if (disposed) return;
        leafletRef.current = L;

        const map = L.map(host, {
          zoomControl: false,
          attributionControl: true,
          scrollWheelZoom: true,
          minZoom: 6,
          maxZoom: 17,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          subdomains: "abc",
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);
        L.control.scale({ imperial: false, position: "bottomleft", maxWidth: 120 }).addTo(map);

        if (facts.length) {
          const lats = facts.map((f) => f.lat);
          const lngs = facts.map((f) => f.lng);
          map.fitBounds(
            [
              [Math.min(...lats), Math.min(...lngs)],
              [Math.max(...lats), Math.max(...lngs)],
            ],
            { padding: [44, 44], maxZoom: 11, animate: false },
          );
        } else {
          map.setView([-21.6, 166.1], 8);
        }

        if (disposed) {
          map.remove();
          return;
        }

        layerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        setMapReady(true);

        ro = new ResizeObserver(() => map.invalidateSize());
        ro.observe(host);
      } catch (err) {
        console.error("initialisation de la planche", err);
      }
    })();

    return () => {
      disposed = true;
      if (ro) ro.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerRef.current = null;
      leafletRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ————— marqueurs ————— */
  useEffect(() => {
    const L = leafletRef.current;
    if (!mapReady || !L || !layerRef.current) return;
    const group = layerRef.current;
    group.clearLayers();
    filtered.forEach((f) => {
      const isSel = f.id === selectedId;
      const color = TYPE_COLOR[f.type];
      if (isSel) {
        const ring = L.circleMarker([f.lat, f.lng], {
          radius: 20,
          color: color,
          weight: 2,
          fill: false,
          interactive: false,
        });
        ring.addTo(group);
        const el = ring.getElement();
        if (el) el.classList.add("nc-pulse");
      }
      const m = L.circleMarker([f.lat, f.lng], {
        radius: isSel ? 10 : 7.5,
        color: "#f2ede3",
        weight: 1.6,
        fillColor: color,
        fillOpacity: 0.95,
        className: isSel ? "nc-selected" : undefined,
      });
      m.bindTooltip(`${f.ref} · ${f.commune}${f.quartier ? " · " + f.quartier : ""}`, {
        direction: "top",
        offset: [0, -10],
        className: "nc-tip",
      });
      m.on("click", () => setSelectedId(f.id));
      m.addTo(group);
    });
  }, [mapReady, filtered, selectedId]);

  /* ————— recentrage sur le fait sélectionné ————— */
  useEffect(() => {
    const f = selectedId === null ? null : facts.find((x) => x.id === selectedId);
    if (f && mapRef.current) {
      mapRef.current.flyTo([f.lat, f.lng], Math.max(mapRef.current.getZoom(), 12), {
        duration: 0.7,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  /* ————— permalink #fait-NC-2026-0001 ————— */
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.replace("#fait-", ""));
    if (!h) return;
    const f = facts.find((x) => x.ref === h);
    if (f) setSelectedId(f.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomBy = (d: number) => {
    const m = mapRef.current;
    if (m) m.setZoom(m.getZoom() + d, { animate: true });
  };
  const recenter = () => {
    const m = mapRef.current;
    if (!m) return;
    if (facts.length) {
      const lats = facts.map((f) => f.lat);
      const lngs = facts.map((f) => f.lng);
      m.fitBounds(
        [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ],
        { padding: [44, 44], maxZoom: 11, animate: true },
      );
    }
  };

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" },
    );

  /* ————— panneau de filtres (monté deux fois : sur la planche, sous la planche) ————— */
  const renderFilters = (variant: "overlay" | "static") => (
    <div
      className={
        variant === "overlay"
          ? "pointer-events-none absolute left-4 top-4 z-[600] hidden w-[278px] lg:block"
          : "lg:hidden"
      }
    >
      <div className="pointer-events-auto border border-ink/25 bg-paper/96 p-4 shadow-[0_24px_60px_-30px_rgba(11,28,37,0.95)] backdrop-blur-[2px]">
        <div className="flex items-baseline justify-between border-b border-ink/20 pb-2">
          <span className="lbl text-[9.5px] text-ink/70">Légende & filtres</span>
          <span className="lbl tnum text-[9.5px] text-vermillon">
            {String(filtered.length).padStart(2, "0")}/{String(facts.length).padStart(2, "0")}
          </span>
        </div>

        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {ALL_TYPES.map((t) => {
              const on = types.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleType(t)}
                  aria-pressed={on}
                  className={`lbl flex items-center gap-1.5 border px-2 py-1.5 text-[9px] transition-colors ${
                    on
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/25 text-ink/55 hover:border-ink/70"
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2"
                    style={{ backgroundColor: TYPE_COLOR[t] }}
                  />
                  {TYPE_LABEL[t]}
                </button>
              );
            })}
          </div>

          <label className="block">
            <span className="lbl block text-[9px] text-ink/45">Commune</span>
            <select
              value={commune}
              onChange={(e) => setCommune(e.target.value)}
              className="mt-1 w-full appearance-none border border-ink/25 bg-paper px-2 py-1.5 text-[12.5px] outline-none focus:border-ink"
            >
              <option value="toutes">Toutes les communes</option>
              {communes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="lbl block text-[9px] text-ink/45">Période</span>
            <div className="mt-1 flex gap-1.5">
              {PERIODES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriode(p.id)}
                  className={`lbl flex-1 border px-2 py-1.5 text-[9px] transition-colors ${
                    periode === p.id
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/25 text-ink/55 hover:border-ink/70"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="lbl block text-[9px] text-ink/45">Gravité</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {["toutes", ...ALL_GRAVITES].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGravite(g)}
                  className={`lbl border px-2 py-1.5 text-[9px] transition-colors ${
                    gravite === g
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/25 text-ink/55 hover:border-ink/70"
                  }`}
                >
                  {g === "toutes" ? "Toutes" : GRAVITE_LABEL[g as Gravite]}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="lbl block text-[9px] text-ink/45">Recherche</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="réf., commune, mot-clé…"
              className="mt-1 w-full border border-ink/25 bg-paper px-2 py-1.5 text-[12.5px] outline-none placeholder:text-ink/35 focus:border-ink"
            />
          </label>

          <div className="flex items-center justify-between border-t border-ink/20 pt-2">
            <button
              type="button"
              onClick={reset}
              className="lbl text-[9px] text-ink/55 underline decoration-ink/30 underline-offset-4 hover:text-vermillon"
            >
              Réinitialiser
            </button>
            <span className="lbl text-[9px] text-ink/35">WGS 84</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDetail = (variant: "overlay" | "static") => {
    if (!selected) {
      return variant === "overlay" ? (
        <div className="pointer-events-none absolute bottom-14 right-4 z-[600] hidden w-[330px] border border-dashed border-paper/35 bg-plate/70 p-4 backdrop-blur-sm lg:block">
          <p className="lbl text-[9.5px] text-paper/50">Fiche du fait</p>
          <p className="mt-2 font-display text-[17px] italic leading-snug text-paper/70">
            Sélectionnez un repère sur la planche ou une ligne du registre.
          </p>
        </div>
      ) : (
        <div className="mt-3 border border-dashed border-ink/30 bg-paper/60 p-4 lg:hidden">
          <p className="lbl text-[9.5px] text-ink/50">Fiche du fait</p>
          <p className="mt-1.5 font-display text-[16px] italic text-ink/60">
            Sélectionnez un repère ou une ligne du registre.
          </p>
        </div>
      );
    }

    const f = selected;
    const body = (
      <div className="border border-ink/25 bg-paper p-4 shadow-[0_28px_70px_-34px_rgba(11,28,37,1)]">
        <div className="flex items-start justify-between gap-3 border-b border-ink/20 pb-2">
          <div className="min-w-0">
            <div className="lbl text-[9.5px] text-ink/45">
              {f.ref} · {fmtDateShort(f.faitLe)}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: TYPE_COLOR[f.type] }} />
              <span className="lbl text-[9.5px]" style={{ color: TYPE_COLOR[f.type] }}>
                {TYPE_LABEL[f.type]}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            aria-label="Fermer la fiche"
            className="lbl shrink-0 border border-ink/25 px-1.5 py-0.5 text-[10px] text-ink/50 hover:border-ink hover:text-ink"
          >
            ✕
          </button>
        </div>

        <h3 className="mt-3 font-display text-[21px] leading-[1.15] tracking-[-0.01em]">{f.titre}</h3>

        <dl className="mt-3 space-y-1.5 text-[12.5px]">
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Lieu</dt>
            <dd className="text-ink/85">
              {f.quartier ? `${f.quartier}, ` : ""}
              {f.commune}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Date</dt>
            <dd className="tnum text-ink/85">{fmtDateTime(f.faitLe)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Position</dt>
            <dd className="tnum font-mono text-[11px] leading-5 text-lagon">{toDMS(f.lat, f.lng)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Décimal</dt>
            <dd className="tnum font-mono text-[11px] leading-5 text-ink/70">
              {toDecimal(f.lat, f.lng)}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Gravité</dt>
            <dd className="text-ink/85">
              {GRAVITE_LABEL[f.gravite]} · {STATUT_LABEL[f.statut]}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="lbl w-[74px] shrink-0 text-[9px] text-ink/45">Source</dt>
            <dd className="text-ink/60">{f.source}</dd>
          </div>
        </dl>

        <p className="mt-3 border-t border-ink/15 pt-3 text-[13px] leading-[1.6] text-ink/75">
          {f.description}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CITATION_FORMATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCitFormat(c.id)}
              className={`lbl border px-2 py-1 text-[9px] transition-colors ${
                citFormat === c.id
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/25 text-ink/55 hover:border-ink/70"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => doCopy(citation(f, citFormat), `cit-${f.id}-${citFormat}`)}
            className="lbl flex-1 border border-vermillon bg-vermillon px-3 py-2 text-[9.5px] text-paper transition-opacity hover:opacity-90"
          >
            {copied === `cit-${f.id}-${citFormat}` ? "✓ Citation copiée" : "Copier la citation"}
          </button>
          <button
            type="button"
            onClick={() => doCopy(siteUrl(f.ref), `link-${f.id}`)}
            className="lbl border border-ink/30 px-3 py-2 text-[9.5px] text-ink/70 transition-colors hover:border-ink hover:text-ink"
          >
            {copied === `link-${f.id}` ? "✓ Lien" : "Lien"}
          </button>
        </div>
        <p className="mt-2 font-mono text-[10px] leading-[1.5] text-ink/45">{citation(f, citFormat)}</p>
      </div>
    );

    if (variant === "overlay") {
      return (
        <div className="pointer-events-auto absolute bottom-14 right-4 top-4 z-[600] hidden w-[338px] overflow-y-auto thin-scroll lg:block">
          {body}
        </div>
      );
    }
    return <div className="mt-3 lg:hidden">{body}</div>;
  };

  return (
    <>
      {/* ——————————————————— PLANCHE ——————————————————— */}
      <section id="carte" className="mt-20 sm:mt-28">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
          <SectionHead
            num="I"
            kicker="La planche"
            title={
              <>
                Cartographier <span className="display-italic">chaque fait</span>
              </>
            }
            sub="Relevé géorépertorié des agressions et des vols de véhicules. Chaque repère porte une coordonnée unique : cliquez pour ouvrir la fiche et recopier la localisation."
          />
        </div>

        <div className="relative mt-6 border-y border-ink/25">
          <div className="plate relative z-0 h-[62vh] min-h-[440px] w-full sm:h-[70vh] lg:h-[78vh]">
            <div ref={mapEl} className="absolute inset-0 z-0" />

            {renderFilters("overlay")}
            {renderDetail("overlay")}

            <div className="absolute bottom-12 right-3 z-[600] hidden flex-col border border-ink/30 bg-paper/95 lg:flex">
              <button
                type="button"
                onClick={() => zoomBy(1)}
                aria-label="Zoom avant"
                className="h-9 w-9 text-[17px] leading-none text-ink transition-colors hover:bg-ink hover:text-paper"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => zoomBy(-1)}
                aria-label="Zoom arrière"
                className="h-9 w-9 border-t border-ink/25 text-[17px] leading-none text-ink transition-colors hover:bg-ink hover:text-paper"
              >
                −
              </button>
              <button
                type="button"
                onClick={recenter}
                aria-label="Recentrer l'archipel"
                className="lbl h-9 w-9 border-t border-ink/25 text-[11px] text-ink transition-colors hover:bg-ink hover:text-paper"
              >
                ◎
              </button>
            </div>

            {filtered.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 z-[550] flex items-center justify-center">
                <div className="border border-paper/30 bg-plate/85 px-6 py-4 text-center backdrop-blur-sm">
                  <p className="lbl text-[10px] text-ocre">Aucun repère</p>
                  <p className="mt-1.5 font-display text-[19px] italic text-paper/85">
                    Aucun fait ne correspond à ces filtres.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="pointer-events-none absolute left-3 top-3 z-[590] lg:hidden">
              <span className="lbl border border-paper/30 bg-plate/80 px-2 py-1 text-[9px] text-paper/70 backdrop-blur-sm">
                Planche · {filtered.length} repères
              </span>
            </div>
          </div>

          <div className="bg-paper-2/70 px-4 py-2.5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p className="font-display text-[13.5px] italic text-ink/60">
                Planche I — Nouvelle-Calédonie, archipel : Grande Terre, Îles Loyauté, Bélep, Île
                des Pins. Projection WGS 84.
              </p>
              <p className="lbl text-[9px] text-ink/45">
                Fond : OpenStreetMap · Échelle variable
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
          {renderFilters("static")}
          {renderDetail("static")}
        </div>
      </section>

      {/* ——————————————————— REGISTRE ——————————————————— */}
      <section id="registre" className="mt-20 sm:mt-28">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8">
          <SectionHead
            num="II"
            kicker="Le registre"
            title={
              <>
                L'index <span className="display-italic">des faits</span>
              </>
            }
            sub="Une ligne par fait, numérotée et référencée. Cliquez une ligne : la planche se recentre et la fiche s'ouvre."
          />

          <div className="mt-6 overflow-x-auto thin-scroll border border-ink/25 bg-paper/70">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-ink/30 bg-paper-2/80">
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">No</th>
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">Référence</th>
                  <th className="lbl cursor-pointer px-3 py-2.5 text-[9px] text-ink/50 hover:text-ink" onClick={() => toggleSort("date")}>
                    Date {sort.key === "date" ? (sort.dir === "desc" ? "↓" : "↑") : "↕"}
                  </th>
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">Nature</th>
                  <th className="lbl cursor-pointer px-3 py-2.5 text-[9px] text-ink/50 hover:text-ink" onClick={() => toggleSort("commune")}>
                    Commune · quartier {sort.key === "commune" ? (sort.dir === "desc" ? "↓" : "↑") : "↕"}
                  </th>
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">Coordonnées</th>
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">Gravité</th>
                  <th className="lbl px-3 py-2.5 text-[9px] text-ink/50">Statut</th>
                  <th className="lbl px-3 py-2.5 text-right text-[9px] text-ink/50">Citer</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f, i) => {
                  const sel = f.id === selectedId;
                  return (
                    <tr
                      key={f.id}
                      onClick={() => setSelectedId(f.id)}
                      className={`row-in cursor-pointer border-b border-ink/12 transition-colors ${
                        sel ? "bg-paper-2" : "hover:bg-paper-2/60"
                      }`}
                      style={{ animationDelay: `${Math.min(i, 22) * 28}ms` }}
                    >
                      <td className="tnum px-3 py-2.5 font-mono text-[10px] text-ink/35">
                        {String(i + 1).padStart(3, "0")}
                      </td>
                      <td className="tnum px-3 py-2.5 font-mono text-[11px] text-ink/75">{f.ref}</td>
                      <td className="tnum whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-ink/75">
                        {fmtDateShort(f.faitLe)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className="inline-block h-2 w-2 shrink-0"
                            style={{ backgroundColor: TYPE_COLOR[f.type] }}
                          />
                          <span className="lbl text-[9px] text-ink/75">{TYPE_LABEL[f.type]}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block text-[13px] font-medium leading-tight text-ink">
                          {f.commune}
                        </span>
                        <span className="block text-[11px] leading-tight text-ink/50">
                          {f.quartier ?? "—"}
                        </span>
                      </td>
                      <td className="tnum whitespace-nowrap px-3 py-2.5 font-mono text-[10.5px] text-lagon">
                        {toDecimal(f.lat, f.lng)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className="flex gap-1"
                          title={`Gravité ${GRAVITE_LABEL[f.gravite].toLowerCase()}`}
                        >
                          {(["eleve", "moyen", "faible"] as Gravite[]).map((g) => (
                            <span
                              key={g}
                              className={`inline-block h-1.5 w-1.5 rounded-full ${
                                ["eleve", "moyen", "faible"].indexOf(f.gravite) <=
                                ["eleve", "moyen", "faible"].indexOf(g)
                                  ? "bg-ink"
                                  : "bg-ink/20"
                              }`}
                            />
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className={`inline-block h-2 w-2 ${
                              f.statut === "elucide"
                                ? "bg-encre"
                                : f.statut === "enquete"
                                  ? "border border-ink/60"
                                  : "bg-ink/25"
                            }`}
                          />
                          <span className="text-[11.5px] text-ink/70">{STATUT_LABEL[f.statut]}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            doCopy(citation(f, "court"), `row-${f.id}`);
                          }}
                          className="lbl border border-ink/25 px-2 py-1 text-[9px] text-ink/60 transition-colors hover:border-ink hover:text-ink"
                        >
                          {copied === `row-${f.id}` ? "✓" : "Citer"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-14 text-center">
                      <p className="font-display text-[21px] italic text-ink/60">
                        Aucune ligne ne correspond à ces filtres.
                      </p>
                      <button
                        type="button"
                        onClick={reset}
                        className="lbl mt-3 border border-ink/30 px-3 py-1.5 text-[9.5px] text-ink/70 hover:border-ink"
                      >
                        Réinitialiser les filtres
                      </button>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="lbl text-[9.5px] text-ink/45">
              {filtered.length} ligne{filtered.length > 1 ? "s" : ""} affichée
              {filtered.length > 1 ? "s" : ""} sur {facts.length} · tri{" "}
              {sort.key === "date" ? "chronologique" : "alphabétique (commune)"}
            </p>
            <p className="lbl text-[9.5px] text-ink/45">
              Gravité : ●●● élevée · ●●○ moyenne · ●○○ faible
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
