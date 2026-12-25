package com.keystone.health.data.db.migration

import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

/**
 * Reference migration for v4 -> v5 when upgrading an existing install.
 * The current baseline DB is version 1 (fresh installs get full schema).
 * Wire this into Room.databaseBuilder(...).addMigrations(...) when bumping from v4.
 */
val MIGRATION_4_5 = object : Migration(startVersion = 4, endVersion = 5) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("PRAGMA foreign_keys = ON;")

        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS audit_claims (
                claimId TEXT NOT NULL PRIMARY KEY,
                dateOfService TEXT NOT NULL,
                setting TEXT NOT NULL,
                serffTrackingId TEXT,
                planId TEXT,
                ratingArea TEXT,
                ageBand TEXT,
                billedTotalMicros INTEGER NOT NULL,
                allowedTotalMicros INTEGER,
                patientRespMicros INTEGER,
                pinnedPackDigest TEXT
            );
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE INDEX IF NOT EXISTS index_audit_claims_serffTrackingId_planId_ratingArea
            ON audit_claims (serffTrackingId, planId, ratingArea);
            """.trimIndent()
        )

        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS eob_line_items (
                claimId TEXT NOT NULL,
                lineNumber INTEGER NOT NULL,
                cptCode TEXT NOT NULL,
                modifiersCsv TEXT NOT NULL,
                units INTEGER NOT NULL,
                billedMicros INTEGER NOT NULL,
                allowedMicros INTEGER,
                coinsuranceMicros INTEGER,
                carcCodesCsv TEXT,
                PRIMARY KEY (claimId, lineNumber),
                FOREIGN KEY (claimId) REFERENCES audit_claims(claimId)
                    ON UPDATE NO ACTION
                    ON DELETE CASCADE
            );
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE INDEX IF NOT EXISTS index_eob_line_items_claimId_cptCode
            ON eob_line_items (claimId, cptCode);
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE INDEX IF NOT EXISTS index_eob_line_items_cptCode
            ON eob_line_items (cptCode);
            """.trimIndent()
        )

        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS claim_impact_findings (
                claimId TEXT NOT NULL,
                diffBasePackId TEXT NOT NULL,
                diffTargetPackId TEXT NOT NULL,
                domain TEXT NOT NULL,
                naturalKey TEXT NOT NULL,
                ruleCode TEXT NOT NULL,
                changeType TEXT NOT NULL,
                severity TEXT NOT NULL,
                actionability TEXT NOT NULL,
                affectedLinesJson TEXT NOT NULL,
                estimatedDeltaMicros INTEGER,
                rationale TEXT NOT NULL,
                diffDigestSha256 TEXT NOT NULL,
                matchedAtEpochMs INTEGER NOT NULL,
                PRIMARY KEY (claimId, diffBasePackId, diffTargetPackId, domain, naturalKey, ruleCode),
                FOREIGN KEY (claimId) REFERENCES audit_claims(claimId)
                    ON UPDATE NO ACTION
                    ON DELETE CASCADE,
                FOREIGN KEY (diffTargetPackId) REFERENCES rule_packs(packId)
                    ON UPDATE NO ACTION
                    ON DELETE RESTRICT
            );
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE INDEX IF NOT EXISTS index_claim_impact_findings_diffTargetPackId_severity
            ON claim_impact_findings (diffTargetPackId, severity);
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE INDEX IF NOT EXISTS index_claim_impact_findings_claimId_actionability
            ON claim_impact_findings (claimId, actionability);
            """.trimIndent()
        )
    }
}
