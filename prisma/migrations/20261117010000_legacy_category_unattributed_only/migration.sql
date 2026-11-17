-- legacy_category must mean exactly one thing: a shared historical value that
-- could not be attributed to either participant. Where the previous migration
-- did attribute the value to the proposer, it now lives in their private
-- perspective, and leaving a copy on the relationship would let it be shown
-- to the other participant as a hint. Clear those copies.
--
-- Runs before any application write to relationship_perspectives, so a
-- proposer's non-null closeness on a relationship that still has a legacy
-- value can only have come from that backfill.
UPDATE "relationships" AS r
SET "legacy_category" = NULL
WHERE r."legacy_category" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "relationship_perspectives" AS p
    WHERE p."relationship_id" = r."id"
      AND p."person_id" = r."proposed_by_person_id"
      AND p."closeness" = r."legacy_category"
      AND p."created_at" = r."created_at"
  );
