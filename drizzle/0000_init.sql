CREATE TABLE "tickets" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'NOUVEAU' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
