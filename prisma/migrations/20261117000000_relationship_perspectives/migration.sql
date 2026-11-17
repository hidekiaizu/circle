-- Relationship model overhaul.
--
-- Before: one shared closeness value per relationship, writable by either
-- participant and readable by every member.
-- After:  a relationship only records that two people know each other and
-- whether both acknowledge it. Each participant's closeness lives in their own
-- private row of relationship_perspectives.
--
-- Nothing is deleted. The old shared value is kept as legacy_category.

-- 1. Keep the old shared value as history; it is no longer required or written.
ALTER TABLE "relationships" RENAME COLUMN "category" TO "legacy_category";
ALTER TABLE "relationships" ALTER COLUMN "legacy_category" DROP NOT NULL;
ALTER TABLE "relationships"
  RENAME CONSTRAINT "relationships_category_range" TO "relationships_legacy_category_range";

-- 2. When both participants acknowledged. For existing confirmed rows the
--    exact moment was never stored; updated_at is the latest it can have been.
ALTER TABLE "relationships" ADD COLUMN "confirmed_at" TIMESTAMPTZ(3);
UPDATE "relationships" SET "confirmed_at" = "updated_at" WHERE "confirmed";

-- 3. Per-participant perspectives.
CREATE TYPE "relationship_kind" AS ENUM ('FAMILY', 'PARTNER');

CREATE TABLE "relationship_perspectives" (
  "relationship_id" TEXT NOT NULL,
  "person_id" TEXT NOT NULL,
  "closeness" SMALLINT,
  "kinds" "relationship_kind"[] NOT NULL DEFAULT ARRAY[]::"relationship_kind"[],
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "relationship_perspectives_pkey" PRIMARY KEY ("relationship_id", "person_id"),
  CONSTRAINT "relationship_perspectives_closeness_range" CHECK ("closeness" BETWEEN 1 AND 5),
  CONSTRAINT "relationship_perspectives_relationship_id_fkey" FOREIGN KEY ("relationship_id")
    REFERENCES "relationships"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "relationship_perspectives_person_id_fkey" FOREIGN KEY ("person_id")
    REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "relationship_perspectives_person_id_idx" ON "relationship_perspectives"("person_id");

-- Only the two participants of a relationship can hold a perspective on it.
CREATE FUNCTION "relationship_perspectives_require_participant"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "relationships" AS r
    WHERE r."id" = NEW."relationship_id"
      AND NEW."person_id" IN (r."person_a_id", r."person_b_id")
  ) THEN
    RAISE EXCEPTION 'A perspective must belong to a participant of the relationship'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "relationship_perspectives_participant_check"
  BEFORE INSERT OR UPDATE OF "relationship_id", "person_id" ON "relationship_perspectives"
  FOR EACH ROW EXECUTE FUNCTION "relationship_perspectives_require_participant"();

-- 4. Backfill acknowledgments, and closeness only where its author is certain.
--
-- The proposer acknowledged the relationship by proposing it. The old value is
-- attributed to them only when nobody else can have written it:
--   * the relationship is unconfirmed, and
--   * the other person has no account (so could never sign in), or the row was
--     never edited after it was created.
-- Otherwise (confirmed relationships, or unconfirmed ones edited later while
-- the other person had an account) either participant may have set the value,
-- so no one is credited with it; it remains only in legacy_category.
INSERT INTO "relationship_perspectives" ("relationship_id", "person_id", "closeness", "created_at", "updated_at")
SELECT
  r."id",
  r."proposed_by_person_id",
  CASE
    WHEN NOT r."confirmed" AND (
      NOT EXISTS (
        SELECT 1 FROM "accounts" AS a
        WHERE a."person_id" = CASE
          WHEN r."proposed_by_person_id" = r."person_a_id" THEN r."person_b_id"
          ELSE r."person_a_id"
        END
      )
      OR r."updated_at" - r."created_at" <= INTERVAL '1 second'
    ) THEN r."legacy_category"
  END,
  r."created_at",
  r."updated_at"
FROM "relationships" AS r;

-- The other participant acknowledged by confirming. Their closeness is unknown.
INSERT INTO "relationship_perspectives" ("relationship_id", "person_id", "closeness", "created_at", "updated_at")
SELECT
  r."id",
  CASE WHEN r."proposed_by_person_id" = r."person_a_id" THEN r."person_b_id" ELSE r."person_a_id" END,
  NULL,
  r."confirmed_at",
  r."confirmed_at"
FROM "relationships" AS r
WHERE r."confirmed";

-- 5. Third-party observations: a member's suggestion that two other people
--    know each other. Deliberately holds no closeness or kind.
CREATE TABLE "relationship_observations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "observer_person_id" TEXT NOT NULL,
  "subject_a_id" TEXT NOT NULL,
  "subject_b_id" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "retracted_at" TIMESTAMPTZ(3),

  CONSTRAINT "relationship_observations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "relationship_observations_subjects_ordered" CHECK ("subject_a_id" < "subject_b_id"),
  CONSTRAINT "relationship_observations_observer_is_third_party" CHECK (
    "observer_person_id" <> "subject_a_id" AND "observer_person_id" <> "subject_b_id"
  ),
  CONSTRAINT "relationship_observations_observer_person_id_fkey" FOREIGN KEY ("observer_person_id")
    REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "relationship_observations_subject_a_id_fkey" FOREIGN KEY ("subject_a_id")
    REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "relationship_observations_subject_b_id_fkey" FOREIGN KEY ("subject_b_id")
    REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "relationship_observations_observer_pair_key"
  ON "relationship_observations"("observer_person_id", "subject_a_id", "subject_b_id");
CREATE INDEX "relationship_observations_subject_a_id_idx" ON "relationship_observations"("subject_a_id");
CREATE INDEX "relationship_observations_subject_b_id_idx" ON "relationship_observations"("subject_b_id");

-- 6. Private like every other table: the Next.js server is the only client.
ALTER TABLE "relationship_perspectives" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "relationship_observations" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "relationship_perspectives", "relationship_observations" FROM anon, authenticated;
