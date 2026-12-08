import {
  doublePrecision,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Registre des faits — Nouvelle-Calédonie
 * Toutes les colonnes sont en `text` pour que `drizzle-kit push` reste
 * compatible avec une base fraîche, sans dépendance d'un type enum créé à la main.
 */
export const facts = pgTable("facts", {
  id: serial("id").primaryKey(),
  ref: text("ref").notNull().unique(),
  type: text("type").notNull(), // 'agression' | 'vol'
  titre: text("titre").notNull(),
  description: text("description").notNull(),
  commune: text("commune").notNull(),
  quartier: text("quartier"),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  faitLe: timestamp("fait_le", { withTimezone: true }).notNull(),
  gravite: text("gravite").notNull(), // 'faible' | 'moyen' | 'eleve'
  statut: text("statut").notNull(), // 'enquete' | 'elucide' | 'sanssuite'
  source: text("source").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type FactRow = typeof facts.$inferSelect;
export type NewFactRow = typeof facts.$inferInsert;
