CREATE TABLE "facts" (
	"id" serial PRIMARY KEY,
	"ref" text NOT NULL UNIQUE,
	"type" text NOT NULL,
	"titre" text NOT NULL,
	"description" text NOT NULL,
	"commune" text NOT NULL,
	"quartier" text,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"fait_le" timestamp with time zone NOT NULL,
	"gravite" text NOT NULL,
	"statut" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
