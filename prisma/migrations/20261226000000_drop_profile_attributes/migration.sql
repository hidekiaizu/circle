-- Profiles are a name and connections. Nothing reads or writes these fields any
-- more. This permanently deletes their values: run `npm run backup:db` first.
ALTER TABLE "people"
  DROP COLUMN "major",
  DROP COLUMN "year",
  DROP COLUMN "residence",
  DROP COLUMN "hometown",
  DROP COLUMN "clubs";
