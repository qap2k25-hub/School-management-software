-- Per-institution database: catalog stores each customer
-- institution's own database connection string. Empty = central DB.
ALTER TABLE "Institution" ADD COLUMN "databaseUrl" TEXT NOT NULL DEFAULT '';
