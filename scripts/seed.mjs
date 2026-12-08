import "dotenv/config";
import { Pool } from "pg";

const url =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

/**
 * Jeu de données de démonstration — faits saisis à titre d'exemple.
 * [type, titre, commune, quartier, lat, lng, dateISO(naive), gravité, statut, description, source]
 */
const RAW = [
  ["agression", "Agression d'un passant à l'arrêt de bus", "Nouméa", "Riviera", -22.2715, 166.471, "2025-04-18T08:15", "faible", "sanssuite", "Voie de fait sur un passager en fin de journée, sans objet contondant. Le passant a décliné les soins.", "Police — dépôt de plainte"],
  ["vol", "Vol d'un utilitaire devant le port", "Nouméa", "Port", -22.274, 166.449, "2025-05-22T20:00", "eleve", "enquete", "Véhicule de société disparu du parking de déchargement. Portes verrouillées, pas de bris de vitre.", "Gendarmerie — relevé de service"],
  ["agression", "Agression avec bouteille devant un bar", "Poindimié", "Centre", -20.947, 165.267, "2025-11-02T23:20", "eleve", "enquete", "Rixe à la sortie d'un établissement, un blessé léger évacué vers le centre de santé.", "Police — dépôt de plainte"],
  ["agression", "Agression d'un employé de mine", "Kouaoua", "Kouaoua", -21.067, 165.433, "2025-06-14T06:45", "moyen", "elucide", "Agression au petit matin sur le parcours du transport d'équipage. Deux interpellations.", "Gendarmerie — relevé de service"],
  ["vol", "Vol d'un véhicule devant un chantier", "Nouméa", "Ducos", -22.301, 166.442, "2025-07-05T22:10", "moyen", "enquete", "Camionnette de transport de matériel disparue en fin de journée. Barrière de chantier ouverte.", "Signalement citoyen vérifié"],
  ["agression", "Agression d'un adolescent devant un établissement scolaire", "Nouméa", "Moindou", -22.317, 166.437, "2025-08-24T17:55", "moyen", "enquete", "Voie de fait à la sortie des cours, sac arraché. Aucun objet volé de valeur.", "Police — dépôt de plainte"],
  ["vol", "Vol de moto-scooter devant une école", "Dumbéa", "Centre", -22.278, 166.483, "2025-08-16T21:30", "eleve", "enquete", "Deux individus sur scooter, antivol sectionné au coupe-coupe. Recherches en cours.", "Gendarmerie — relevé de service"],
  ["agression", "Voie de fait sur un agent d'entretien", "Nouméa", "Nouville", -22.228, 166.45, "2025-09-07T07:30", "moyen", "elucide", "Conflit au sein d'une équipe de nettoyage. Procès-verbal dressé, dossier déféré.", "Police — dépôt de plainte"],
  ["vol", "Vol d'un 4x4 de location", "Lifou", "Wé", -20.94, 167.167, "2025-10-12T14:20", "eleve", "enquete", "Véhicule loué non restitué à l'échéance, géolocalisation dernière trace à l'entrée de Lifou.", "Dépôt de plainte — loueur"],
  ["agression", "Agression de nuit devant un hébergement", "Lifou", "Saint-Joseph", -20.903, 167.077, "2025-10-05T01:10", "moyen", "enquete", "Agression à la sortie d'un hébergement, témoin présent. Caméra de surveillance à exploiter.", "Témoignage recueilli"],
  ["vol", "Tentative de vol de véhicule, vitre brisée", "Touho", "Centre", -20.783, 165.25, "2025-10-27T02:40", "faible", "sanssuite", "Vitre arrière brisée, verrouillage intact. Véhicule laissé sur place.", "Signalement citoyen vérifié"],
  ["agression", "Voie de fait sur un fonctionnaire municipal", "Hienghène", "Centre", -20.683, 164.75, "2025-11-19T10:15", "moyen", "elucide", "Agent molesté lors d'un contrôle en voie publique. Interpellation au cours de la même matinée.", "Mairie — note de service"],
  ["vol", "Vol d'un utilitaire de livraison", "Voh", "Centre", -20.967, 164.9, "2025-11-08T04:55", "moyen", "enquete", "Véhicule pris devant un dépôt de distribution avant l'aube, chargement à bord.", "Gendarmerie — relevé de service"],
  ["vol", "Vol de camionnette de société", "Thio", "Centre", -21.617, 166.217, "2025-11-20T05:30", "eleve", "enquete", "Véhicule d'une entreprise de génie civil disparu du parc matériel.", "Dépôt de plainte — société"],
  ["agression", "Rixe entre deux groupes, arme blanche", "Houaïlou", "Centre", -21.283, 165.633, "2025-12-18T23:40", "eleve", "enquete", "Affrontement à la sortie d'un bar, deux blessés légers. Enquête de flagrance.", "Police — dépôt de plainte"],
  ["vol", "Tentative de vol de moto, antivol sectionné", "Nouméa", "Val-Bplat", -22.296, 166.454, "2025-12-14T03:20", "faible", "sanssuite", "Deux roues laissé sur le trottoir, tentative abandonnée au passage d'un véhicule.", "Signalement citoyen vérifié"],
  ["agression", "Agression d'un livreur, sac arraché", "Nouméa", "Moindou", -22.317, 166.437, "2025-12-09T19:05", "moyen", "elucide", "Sacoche arrachée à un livreur à scooter. Matériel retrouvé à quelques dizaines de mètres.", "Police — dépôt de plainte"],
  ["vol", "Vol de véhicule en zone industrielle", "Nouméa", "Tina", -22.256, 166.487, "2025-12-02T01:45", "eleve", "enquete", "Berline arrachée devant un atelier, barrière forcée pendant la nuit.", "Gendarmerie — relevé de service"],
  ["agression", "Agression d'un pêcheur au débarcadère", "Canala", "Centre", -20.903, 164.933, "2025-11-26T17:10", "moyen", "enquete", "Coups portés lors d'un différend sur un accès au débarcadère. Témoin entendu.", "Témoignage recueilli"],
  ["agression", "Agression sur un cycliste", "Nouméa", "Wetr", -22.264, 166.464, "2025-12-28T17:55", "moyen", "enquete", "Cycliste percuté puis bousculé à un carrefour, fuite en direction de la baie.", "Police — dépôt de plainte"],
  ["vol", "Vol de véhicule au parking du stade", "Nouméa", "Montravel", -22.265, 166.442, "2026-01-06T21:30", "eleve", "enquete", "Véhicule disparu à la fin d'une rencontre, plein carrefour surveillé.", "Dépôt de plainte — particulier"],
  ["agression", "Agression d'un passant à l'arrêt de bus", "Nouméa", "Riviera", -22.2715, 166.471, "2026-01-28T21:40", "eleve", "enquete", "Agression nocturne à l'arrêt, passant blessé à la tête. Aucun objet pris.", "Police — dépôt de plainte"],
  ["vol", "Vol d'un utilitaire garé devant un chantier", "Nouméa", "Ducos", -22.301, 166.442, "2026-02-02T04:10", "eleve", "enquete", "Véhicule levé avec une barre, caméra de chantier à récupérer.", "Gendarmerie — relevé de service"],
  ["vol", "Tentative de vol de scooter", "Nouméa", "Gossan", -22.283, 166.447, "2026-01-24T02:05", "faible", "sanssuite", "Antivol sectionné mais véhicule déplacé puis abandonné dans la rue voisine.", "Signalement citoyen vérifié"],
  ["agression", "Coups et blessures devant un commerce", "Le Mont-Dore", "Centre", -22.304, 166.493, "2026-01-19T18:25", "moyen", "elucide", "Altercation devant un commerce en fermeture, un commerçant légèrement blessé.", "Police — dépôt de plainte"],
  ["vol", "Vol de véhicule à l'entrée d'un supermarché", "Dumbéa", "Avenir", -22.279, 166.487, "2026-01-15T11:05", "eleve", "enoute", "Véhicule pris en zone de stationnement pendant les achats, deux occupants.", "Dépôt de plainte — particulier"],
  ["agression", "Agression nocturne près d'une station-service", "Païta", "Népoui", -22.357, 166.373, "2025-12-28T22:50", "eleve", "enquete", "Agression à la pompe, individus à moto. Image de vidéosurveillance transmise.", "Gendarmerie — relevé de service"],
  ["vol", "Vol de pickup devant un restaurant", "Bourail", "Centre", -21.573, 165.47, "2025-12-21T20:15", "moyen", "elucide", "Pickup emprunté à l'arrêt devant un restaurant, retrouvé abandonné 8 km plus loin.", "Police — dépôt de plainte"],
  ["agression", "Voie de fait sur un passager", "Nouméa", "Magenta", -22.27, 166.48, "2025-04-18T08:15", "faible", "sanssuite", "Désaccord à bord d'un véhicule de transport collectif, sans blessure.", "Témoignage recueilli"],
  ["vol", "Vol d'un véhicule de location", "Île des Pins", "Vao", -22.067, 166.933, "2025-07-05T15:25", "moyen", "elucide", "Véhicule de location disparu d'un parking de débarquement, restitué à Nouméa trois jours après.", "Dépôt de plainte — loueur"],
  ["agression", "Agression lors d'une fête de village", "Bélep", "Waala", -19.75, 163.667, "2025-07-19T23:00", "moyen", "enquete", "Altercation survenue lors d'une fête, deux interpellations au petit matin.", "Gendarmerie — relevé de service"],
  ["agression", "Agression d'un agriculteur, ferme visitée", "Sarraméa", "Centre", -21.633, 165.983, "2025-09-07T18:40", "eleve", "enquete", "Agression sur une exploitation lors d'un cambriolage, propriétaire blessé au bras.", "Police — dépôt de plainte"],
  ["vol", "Vol de véhicule devant un restaurant", "Païta", "Centre", -22.3575, 166.3735, "2025-08-31T06:20", "moyen", "elucide", "Véhicule pris devant un restaurant, retrouvé à Nouméa sans plaque d'immatriculation.", "Dépôt de plainte — particulier"],
  ["agression", "Agression d'un pêcheur, Koniambo", "Kouaoua", "Koniambo", -21.067, 165.433, "2025-06-14T19:05", "moyen", "sanssuite", "Differend sur un accès à un point de pêche, sans soins médicaux.", "Témoignage recueilli"],
  ["vol", "Vol d'un pick-up sur une piste forestière", "Yaté", "Baie de l'Orphelinat", -22.155, 166.87, "2026-01-06T23:15", "eleve", "enquete", "Véhicule laissé sur une piste de déroulage, disparu au retour d'une randonnée.", "Gendarmerie — relevé de service"],
  ["agression", "Agression d'un agent municipal", "Le Mont-Dore", "Centre-ville", -22.3045, 166.4935, "2025-08-09T12:10", "faible", "elucide", "Agent de voirie bousculé lors d'un contrôle de stationnement, sans arrêt de travail.", "Mairie — note de service"],
];

const typeCounts = {};
const rows = [...RAW].sort(
  (a, b) => new Date(a[6]).getTime() - new Date(b[6]).getTime(),
);

/* Les faits d'exemple sont re-étalés sur les 300 derniers jours (fin : il y a
   5 jours) afin que les filtres « 90 j » et « 12 mois » restent parlants. */
const times = rows.map((r) => new Date(r[6]).getTime());
const tMin = Math.min(...times);
const tMax = Math.max(...times);
const targetMax = Date.now() - 5 * 864e5;
const targetMin = targetMax - 300 * 864e5;
const scale = (targetMax - targetMin) / Math.max(1, tMax - tMin);
const shift = (t) => new Date(targetMin + (t - tMin) * scale);

const values = [];
const params = [];
rows.forEach((r) => {
  const [type, titre, commune, quartier, lat, lng, dateISO, gravite, statut, description, source] = r;
  const faitLe = shift(new Date(dateISO).getTime());
  const year = faitLe.getFullYear();
  typeCounts[year] = (typeCounts[year] ?? 0) + 1;
  const ref = `NC-${year}-${String(typeCounts[year]).padStart(4, "0")}`;
  const base = params.length;
  const ph = Array.from({ length: 12 }, (_, i) => `$${base + i + 1}`).join(", ");
  values.push(`(${ph}, NOW())`);
  params.push(
    ref,
    type,
    titre,
    description,
    commune,
    quartier,
    lat,
    lng,
    faitLe,
    gravite,
    statut === "enoute" ? "enquete" : statut,
    source,
  );
});

const pool = new Pool({ connectionString: url });
try {
  await pool.query("DELETE FROM facts");
  const sql = `
    INSERT INTO facts
      (ref, type, titre, description, commune, quartier, lat, lng, fait_le, gravite, statut, source, created_at)
    VALUES ${values.join(",\n")}
    ON CONFLICT (ref) DO NOTHING
  `;
  const res = await pool.query(sql, params);
  const count = await pool.query("SELECT count(*)::int AS n FROM facts");
  console.log(`Seed terminé : ${res.rowCount} lignes insérées, total ${count.rows[0].n}.`);
} catch (err) {
  console.error("Échec du seed :", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
