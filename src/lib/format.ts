export type FactType = "agression" | "vol";
export type Gravite = "faible" | "moyen" | "eleve";
export type Statut = "enquete" | "elucide" | "sanssuite";

export type FactDTO = {
  id: number;
  ref: string;
  type: FactType;
  titre: string;
  description: string;
  commune: string;
  quartier: string | null;
  lat: number;
  lng: number;
  faitLe: string;
  gravite: Gravite;
  statut: Statut;
  source: string;
};

export const TYPE_LABEL: Record<FactType, string> = {
  agression: "Agression",
  vol: "Vol de véhicule",
};

export const TYPE_LABEL_PLURAL: Record<FactType, string> = {
  agression: "Agressions",
  vol: "Vols de véhicules",
};

export const GRAVITE_LABEL: Record<Gravite, string> = {
  faible: "Faible",
  moyen: "Moyen",
  eleve: "Élevée",
};

export const STATUT_LABEL: Record<Statut, string> = {
  enquete: "En enquête",
  elucide: "Élucidé",
  sanssuite: "Sans suite",
};

export const TYPE_COLOR: Record<FactType, string> = {
  agression: "#C6371F",
  vol: "#D08A16",
};

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDateShort(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${fmtDate(iso)} · ${p(d.getHours())} h ${p(d.getMinutes())}`;
}

function hemisphere(v: number, pos: string, neg: string): string {
  return v >= 0 ? pos : neg;
}

/** 22° 09′ 31″ S / 166° 27′ 29″ E */
export function toDMS(lat: number, lng: number): string {
  const conv = (v: number) => {
    const abs = Math.abs(v);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const sec = Math.round((minFloat - min) * 60);
    return { deg, min, sec };
  };
  const a = conv(lat);
  const b = conv(lng);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${a.deg}° ${pad(a.min)}′ ${pad(a.sec)}″ ${hemisphere(lat, "N", "S")} / ${b.deg}° ${pad(
    b.min,
  )}′ ${pad(b.sec)}″ ${hemisphere(lng, "E", "W")}`;
}

/** 22.158611° S, 166.458056° E */
export function toDecimal(lat: number, lng: number): string {
  return `${Math.abs(lat).toFixed(6)}° ${hemisphere(lat, "N", "S")}, ${Math.abs(lng).toFixed(
    6,
  )}° ${hemisphere(lng, "E", "W")}`;
}

export type CitationFormat = "court" | "academique" | "geographique";

export const CITATION_FORMATS: { id: CitationFormat; label: string; hint: string }[] = [
  { id: "court", label: "Court", hint: "note de bas de page, article" },
  { id: "academique", label: "Académique", hint: "rapport, mémoire, référence complète" },
  { id: "geographique", label: "Géographique", hint: "relevé SIG, note de terrain" },
];

export function siteUrl(ref: string): string {
  const base =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://registre-nc.nc";
  return `${base}/#fait-${ref}`;
}

export function citation(f: FactDTO, format: CitationFormat, origin?: string): string {
  const lieu = f.quartier ? `${f.quartier}, ${f.commune}` : f.commune;
  const consulte = fmtDate(new Date().toISOString());
  const url = origin ? `${origin}/#fait-${f.ref}` : siteUrl(f.ref);

  if (format === "geographique") {
    return [
      `${toDecimal(f.lat, f.lng)} (WGS84)`,
      `${lieu}, Nouvelle-Calédonie`,
      `${TYPE_LABEL[f.type].toLowerCase()} — fait ${f.ref} du ${fmtDateShort(f.faitLe)}`,
      `Relevé : ${toDMS(f.lat, f.lng)}`,
      url,
    ].join("\n");
  }

  if (format === "academique") {
    return `« ${TYPE_LABEL[f.type]} — ${lieu}, Nouvelle-Calédonie » , Registre des faits de Nouvelle-Calédonie, réf. ${f.ref}, fait du ${fmtDateTime(
      f.faitLe,
    )}, coordonnées ${toDecimal(f.lat, f.lng)}. Consulté le ${consulte} sur ${url}.`;
  }

  return `${TYPE_LABEL[f.type]} — ${lieu} (Nouvelle-Calédonie), ${fmtDateTime(
    f.faitLe,
  )} — ${toDMS(f.lat, f.lng)} — Registre NC, réf. ${f.ref}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* repli ci-dessous */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
