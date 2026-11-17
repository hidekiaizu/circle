-- Record which member created a placeholder so invitations can be restricted
-- to them. Additive: no existing column or row is removed.
ALTER TABLE "people" ADD COLUMN "created_by_person_id" TEXT;

ALTER TABLE "people" ADD CONSTRAINT "people_created_by_person_id_fkey"
  FOREIGN KEY ("created_by_person_id") REFERENCES "people"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "people_created_by_person_id_idx" ON "people"("created_by_person_id");

-- Backfill unclaimed profiles: a placeholder is created together with its
-- first relationship, so the proposer of its oldest relationship created it.
UPDATE "people" AS p
SET "created_by_person_id" = (
  SELECT r."proposed_by_person_id"
  FROM "relationships" AS r
  WHERE (r."person_a_id" = p."id" OR r."person_b_id" = p."id")
    AND r."proposed_by_person_id" <> p."id"
  ORDER BY r."created_at", r."id"
  LIMIT 1
)
WHERE NOT EXISTS (SELECT 1 FROM "accounts" AS a WHERE a."person_id" = p."id");
