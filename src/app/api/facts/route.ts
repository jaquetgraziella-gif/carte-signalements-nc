import { NextResponse } from "next/server";
import { desc, like, or, sql } from "drizzle-orm";
import { getDb } from "../../../../db";
import { facts, type NewFactRow } from "../../../../db/schema";
import type { FactType, Gravite, Statut } from "@/lib/format";

export const dynamic = "force-dynamic";

const TYPES: FactType[] = ["agression", "vol"];
const GRAVITES: Gravite[] = ["faible", "moyen", "eleve"];
const STATUTS: Statut[] = ["enquete", "elucide", "sanssuite"];

let tableReady = false;

async function ensureFactsTable() {
  if (tableReady) return;
  const db = getDb();
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS facts (
      id serial PRIMARY KEY,
      ref text NOT NULL UNIQUE,
      type text NOT NULL,
      titre text NOT NULL,
      description text NOT NULL,
      commune text NOT NULL,
      quartier text,
      lat double precision NOT NULL,
      lng double precision NOT NULL,
      fait_le timestamp with time zone NOT NULL,
      gravite text NOT NULL DEFAULT 'moyen',
      statut text NOT NULL DEFAULT 'enquete',
      source text NOT NULL DEFAULT 'Signalement citoyen',
      created_at timestamp with time zone NOT NULL DEFAULT now()
    )
  `);
  tableReady = true;
}

export async function GET(request: Request) {
  try {
    await ensureFactsTable();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const conditions = [];
    if (q) {
      const likeQ = like(facts.titre, `%${q}%`);
      conditions.push(likeQ);
    }
    const rows = await getDb()
      .select()
      .from(facts)
      .where(conditions.length ? or(...conditions) : undefined)
      .orderBy(desc(facts.faitLe));
    return NextResponse.json({ count: rows.length, facts: rows });
  } catch (error) {
    console.error("GET /api/facts", error);
    return NextResponse.json({ error: "Lecture impossible." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide." }, { status: 400 });
  }

  const type = String(body.type ?? "");
  const titre = String(body.titre ?? "").trim();
  const commune = String(body.commune ?? "").trim();
  const quartier = String(body.quartier ?? "").trim() || null;
  const description = String(body.description ?? "").trim();
  const gravite = String(body.gravite ?? "moyen");
  const statut = String(body.statut ?? "enquete");
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const faitLe = body.faitLe ? new Date(String(body.faitLe)) : null;

  if (!TYPES.includes(type as FactType)) {
    return NextResponse.json({ error: "Type de fait inconnu." }, { status: 400 });
  }
  if (titre.length < 4 || titre.length > 160) {
    return NextResponse.json({ error: "Intitulé attendu (4 à 160 caractères)." }, { status: 400 });
  }
  if (!commune || commune.length > 80) {
    return NextResponse.json({ error: "Commune requise." }, { status: 400 });
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Coordonnées hors bornes." }, { status: 400 });
  }
  if (!faitLe || Number.isNaN(faitLe.getTime()) || faitLe.getTime() > Date.now() + 864e5) {
    return NextResponse.json({ error: "Date de fait invalide." }, { status: 400 });
  }
  if (description.length > 1200) {
    return NextResponse.json({ error: "Description trop longue." }, { status: 400 });
  }

  try {
    await ensureFactsTable();
    const year = faitLe.getUTCFullYear();
    const existing = await getDb()
      .select({ ref: facts.ref })
      .from(facts)
      .where(like(facts.ref, `NC-${year}-%`));

    const maxSeq = existing.reduce((max, item) => {
      const n = Number(item.ref.split("-").pop() ?? 0);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const ref = `NC-${year}-${String(maxSeq + 1).padStart(4, "0")}`;

    const row: NewFactRow = {
      ref,
      type,
      titre,
      description: description || "Aucune description détaillée transmise par le signalant.",
      commune,
      quartier,
      lat,
      lng,
      faitLe,
      gravite: GRAVITES.includes(gravite as Gravite) ? gravite : "moyen",
      statut: STATUTS.includes(statut as Statut) ? statut : "enquete",
      source: String(body.source ?? "").trim() || "Signalement citoyen",
    };

    const inserted = await getDb().insert(facts).values(row).returning();
    return NextResponse.json({ fact: inserted[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/facts", error);
    return NextResponse.json({ error: "Enregistrement impossible." }, { status: 500 });
  }
}
