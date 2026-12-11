CREATE TABLE "team_roster" (
	"id" integer PRIMARY KEY,
	"revision" integer NOT NULL,
	"teams" jsonb NOT NULL
);
