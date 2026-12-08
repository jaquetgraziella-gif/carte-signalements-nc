"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { citation, copyText, toDecimal, toDMS, type FactDTO } from "@/lib/format";

const NOUMEA: [number, number] = [-22.2758, 166.458];

function computeDefaultDateTime() {
  const d = new Date(Date.now() - 2 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function formatDateFR(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

const inputCls =
  "mt-1 w-full border border-paper/25 bg-plate px-3 py-2.5 text-[13.5px] text-paper outline-none transition-colors placeholder:text-paper/35 focus:border-ocre";

export function ReportForm() {
  const router = useRouter();
  const [type, setType] = useState<"agression" | "vol">("agression");
  const [titre, setTitre] = useState("");
  const [commune, setCommune] = useState("");
  const [quartier, setQuartier] = useState("");
  const [description, setDescription] = useState("");
  const [gravite, setGravite] = useState("moyen");
  const [faitLe, setFaitLe] = useState("");
  const [pos, setPos] = useState<{ lat: number; lng: number }>({
    lat: NOUMEA[0],
    lng: NOUMEA[1],
  });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<FactDTO | null>(null);
  const [copied, setCopied] = useState(false);

  const el = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markerRef = useRef<Leaflet.Marker | null>(null);

  useEffect(() => {
    setFaitLe((prev) => prev || computeDefaultDateTime());
  }, []);

  /* leaflet est importé dynamiquement : le module accède à `window`, ce qui
     ferait échouer le rendu serveur de cette section. */
  useEffect(() => {
    const host = el.current;
    if (!host || mapRef.current) return;
    let disposed = false;
    let ro: ResizeObserver | null = null;
    let timer: number | null = null;

    (async () => {
      try {
        const mod = (await import("leaflet")) as typeof import("leaflet") & {
          default?: typeof import("leaflet");
        };
        const L = mod.default ?? mod;
        if (disposed) return;

        const map = L.map(host, {
          center: NOUMEA,
          zoom: 11,
          zoomControl: true,
          scrollWheelZoom: true,
          minZoom: 7,
          maxZoom: 17,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          subdomains: "abc",
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);

        const pinIcon = L.divIcon({
          className: "",
          iconSize: [28, 36],
          iconAnchor: [14, 34],
          html: `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.55))">
            <path d="M14 1C7.37 1 2 6.37 2 13C2 21.5 14 34 14 34C14 34 26 21.5 26 13C26 6.37 20.63 1 14 1Z" fill="#D94E34" stroke="#F6F1E7" stroke-width="2"/>
            <circle cx="14" cy="13" r="4.5" fill="#F6F1E7"/>
          </svg>`,
        });

        const marker = L.marker(NOUMEA, {
          draggable: true,
          icon: pinIcon,
        }).addTo(map);
        marker.bindTooltip("Déplacez ou cliquez sur la carte", {
          direction: "top",
          className: "nc-tip",
        });
        marker.on("dragend", () => {
          const ll = marker.getLatLng();
          setPos({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) });
        });
        map.on("click", (e: Leaflet.LeafletMouseEvent) => {
          setPos({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) });
          marker.setLatLng(e.latlng);
        });

        if (disposed) {
          map.remove();
          return;
        }

        mapRef.current = map;
        markerRef.current = marker;

        requestAnimationFrame(() => map.invalidateSize());
        timer = window.setTimeout(() => map.invalidateSize(), 350);

        ro = new ResizeObserver(() => map.invalidateSize());
        ro.observe(host);
      } catch (err) {
        console.error("initialisation du relevé", err);
      }
    })();

    return () => {
      disposed = true;
      if (timer !== null) window.clearTimeout(timer);
      if (ro) ro.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = null;
    };
  }, []);

  const recentrer = () => {
    const m = mapRef.current;
    if (m) {
      m.invalidateSize();
      m.flyTo(NOUMEA, 11, { duration: 0.7 });
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (titre.trim().length < 4) return setError("Indiquez un intitulé d'au moins 4 caractères.");
    if (!commune.trim()) return setError("Indiquez la commune du fait.");
    if (!faitLe) return setError("Indiquez la date et l'heure du fait.");
    setSending(true);
    try {
      const res = await fetch("/api/facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          titre: titre.trim(),
          commune: commune.trim(),
          quartier: quartier.trim(),
          description: description.trim(),
          gravite,
          statut: "enquete",
          lat: pos.lat,
          lng: pos.lng,
          faitLe: new Date(faitLe).toISOString(),
          source: "Signalement citoyen",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Enregistrement refusé.");
        return;
      }
      const f = data.fact;
      setDone({
        id: f.id,
        ref: f.ref,
        type: f.type,
        titre: f.titre,
        description: f.description,
        commune: f.commune,
        quartier: f.quartier,
        lat: f.lat,
        lng: f.lng,
        faitLe: new Date(f.faitLe).toISOString(),
        gravite: f.gravite,
        statut: f.statut,
        source: f.source,
      });
      router.refresh();
    } catch {
      setError("Réseau indisponible, le signalement n'a pas été transmis.");
    } finally {
      setSending(false);
    }
  };

  const copier = async () => {
    if (!done) return;
    const ok = await copyText(citation(done, "court"));
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section id="signaler" className="mt-20 sm:mt-28">
      <div className="border-y border-ink/25 bg-plate">
        <div className="mx-auto grid max-w-[1600px] lg:grid-cols-12">
          {/* Volet illustré */}
          <div className="relative min-h-[320px] overflow-hidden lg:col-span-5 lg:min-h-[720px]">
            <img
              src="images/rue-nuit.jpg"
              alt="Rue déserte et mouillée de nuit, éclairée par un lampadaire"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: "45% 55%" }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(185deg, rgba(11,28,37,0.30) 0%, rgba(11,28,37,0.72) 48%, rgba(11,28,37,0.96) 100%)",
              }}
            />
            <div className="relative flex h-full flex-col justify-end p-6 sm:p-9">
              <div className="lbl text-[10px] text-ocre">
                <span className="text-vermillon">V</span>
                <span className="mx-2 opacity-40">/</span>Signaler un fait
              </div>
              <h2 className="mt-3 font-display text-[clamp(1.9rem,3.4vw,3rem)] leading-[1.03] tracking-[-0.015em] text-paper">
                Vous avez vu,
                <br />
                <span className="display-italic text-[#a8cbd3]">vous relevez.</span>
              </h2>
              <p className="mt-4 max-w-[46ch] text-[14px] leading-[1.65] text-paper/70">
                Déplacez le repère sur le point exact du fait : la coordonnée est enregistrée en
                WGS 84 avec la commune et l&apos;heure, puis reçoit immédiatement un n° de référence à
                citer.
              </p>
              <div className="mt-5 border-t border-paper/25 pt-4">
                <div className="lbl text-[9px] text-paper/45">Relevé en cours</div>
                <div className="tnum mt-1.5 font-mono text-[13px] text-paper">
                  {toDecimal(pos.lat, pos.lng)}
                </div>
                <div className="tnum mt-1 font-mono text-[11.5px] text-[#a8cbd3]">
                  {toDMS(pos.lat, pos.lng)}
                </div>
              </div>
            </div>
          </div>

          {/* Formulaire */}
          <div className="p-6 sm:p-9 lg:col-span-7 lg:p-12">
            {done ? (
              <div className="border border-paper/25 bg-paper p-6 sm:p-8">
                <div className="lbl text-[9.5px] text-encre">Signalement enregistré</div>
                <div className="tnum mt-2 font-display text-[clamp(2rem,4vw,3rem)] font-black leading-none">
                  {done.ref}
                </div>
                <p className="mt-4 max-w-[54ch] text-[14px] leading-[1.7] text-ink/75">
                  « {done.titre} » — {done.quartier ? `${done.quartier}, ` : ""}
                  {done.commune}, saisi le {formatDateFR(done.faitLe)}. La
                  ligne apparaît désormais dans le registre et sur la planche.
                </p>
                <div className="mt-5 space-y-1.5 border-t border-ink/20 pt-4">
                  <div className="flex gap-3">
                    <span className="lbl w-[76px] shrink-0 text-[9px] text-ink/45">Position</span>
                    <span className="tnum font-mono text-[11.5px] leading-5 text-lagon">
                      {toDMS(done.lat, done.lng)}
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <span className="lbl w-[76px] shrink-0 text-[9px] text-ink/45">Décimal</span>
                    <span className="tnum font-mono text-[11.5px] leading-5 text-ink/70">
                      {toDecimal(done.lat, done.lng)}
                    </span>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copier}
                    className="lbl border border-vermillon bg-vermillon px-4 py-2.5 text-[9.5px] text-paper hover:opacity-90"
                  >
                    {copied ? "✓ Citation copiée" : "Copier la citation"}
                  </button>
                  <a
                    href="#carte"
                    onClick={() => setDone(null)}
                    className="lbl border border-ink/30 px-4 py-2.5 text-[9.5px] text-ink/70 hover:border-ink hover:text-ink"
                  >
                    Voir sur la planche
                  </a>
                  <button
                    type="button"
                    onClick={() => setDone(null)}
                    className="lbl border border-ink/30 px-4 py-2.5 text-[9.5px] text-ink/70 hover:border-ink hover:text-ink"
                  >
                    Signaler un autre fait
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="text-paper">
                <div className="lbl text-[10px] text-paper/50">Formulaire de dépôt</div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <span className="lbl block text-[9px] text-paper/45">Nature du fait</span>
                    <div className="mt-1.5 flex gap-2">
                      {(["agression", "vol"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setType(t)}
                          aria-pressed={type === t}
                          className={`lbl flex-1 border px-3 py-2.5 text-[9.5px] transition-colors ${
                            type === t
                              ? "border-paper bg-paper text-ink"
                              : "border-paper/30 text-paper/60 hover:border-paper/70"
                          }`}
                        >
                          {t === "agression" ? "Agression" : "Vol de véhicule"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block sm:col-span-2">
                    <span className="lbl block text-[9px] text-paper/45">Intitulé</span>
                    <input
                      value={titre}
                      onChange={(e) => setTitre(e.target.value)}
                      placeholder="ex. Vol d'un utilitaire garé devant un chantier"
                      className={inputCls}
                      maxLength={160}
                    />
                  </label>

                  <label className="block">
                    <span className="lbl block text-[9px] text-paper/45">Commune</span>
                    <input
                      value={commune}
                      onChange={(e) => setCommune(e.target.value)}
                      list="communes-nc"
                      placeholder="ex. Nouméa"
                      className={inputCls}
                    />
                    <datalist id="communes-nc">
                      {[
                        "Nouméa",
                        "Le Mont-Dore",
                        "Dumbéa",
                        "Païta",
                        "Yaté",
                        "Houaïlou",
                        "Bourail",
                        "Canala",
                        "Thio",
                        "Koné",
                        "Voh",
                        "Poindimié",
                        "Touho",
                        "Hienghène",
                        "Lifou",
                        "Maré",
                        "Ouvéa",
                        "Bélep",
                        "Île des Pins",
                      ].map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block">
                    <span className="lbl block text-[9px] text-paper/45">Quartier / lieu-dit</span>
                    <input
                      value={quartier}
                      onChange={(e) => setQuartier(e.target.value)}
                      placeholder="ex. Riviera"
                      className={inputCls}
                      maxLength={80}
                    />
                  </label>

                  <label className="block">
                    <span className="lbl block text-[9px] text-paper/45">Date & heure du fait</span>
                    <input
                      type="datetime-local"
                      value={faitLe}
                      onChange={(e) => setFaitLe(e.target.value)}
                      className={`${inputCls} [color-scheme:dark]`}
                    />
                  </label>

                  <label className="block">
                    <span className="lbl block text-[9px] text-paper/45">Gravité estimée</span>
                    <select
                      value={gravite}
                      onChange={(e) => setGravite(e.target.value)}
                      className={`${inputCls} appearance-none`}
                    >
                      <option value="faible">Faible</option>
                      <option value="moyen">Moyen</option>
                      <option value="eleve">Élevée</option>
                    </select>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="lbl block text-[9px] text-paper/45">Description</span>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      maxLength={1200}
                      placeholder="Circonstances, direction, véhicule éventuel — sans nom de personne."
                      className={`${inputCls} resize-y`}
                    />
                  </label>
                </div>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="lbl text-[9px] text-paper/45">
                      Localisation — cliquez la planche
                    </span>
                    <button
                      type="button"
                      onClick={recentrer}
                      className="lbl text-[9px] text-ocre hover:text-paper"
                    >
                      Recentrer
                    </button>
                  </div>
                  <div
                    ref={el}
                    style={{ height: "260px", width: "100%" }}
                    className="plate mt-1.5 h-[240px] w-full border border-paper/25 sm:h-[260px]"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="tnum font-mono text-[11.5px] text-[#a8cbd3]">
                      {pos.lat.toFixed(6)} · {pos.lng.toFixed(6)}
                    </span>
                    <span className="lbl text-[9px] text-paper/40">WGS 84 · relevé au clic</span>
                  </div>
                </div>

                {error ? (
                  <p className="mt-4 border-l-2 border-vermillon bg-vermillon/12 px-3 py-2 text-[13px] text-[#f0b3a5]">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={sending}
                  className="lbl mt-5 w-full bg-paper px-5 py-3.5 text-[10px] text-ink transition-colors hover:bg-ocre disabled:opacity-60 sm:w-auto"
                >
                  {sending ? "Enregistrement…" : "Déposer le signalement"}
                </button>
                <p className="mt-3 max-w-[62ch] text-[11.5px] leading-[1.6] text-paper/45">
                  Aucune donnée personnelle n&apos;est publiée. Les coordonnées sont rattachées à un
                  point de lieu public ; l&apos;identité du signalant reste strictement hors registre.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
