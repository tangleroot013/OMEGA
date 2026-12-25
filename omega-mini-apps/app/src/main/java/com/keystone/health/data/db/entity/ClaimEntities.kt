package com.keystone.health.data.db.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index

@Entity(
    tableName = "audit_claims",
    primaryKeys = ["claimId"],
    indices = [Index(value = ["serffTrackingId", "planId", "ratingArea"])]
)
data class AuditClaimEntity(
    val claimId: String,
    val dateOfService: String, // YYYY-MM-DD
    val setting: String, // "PRACTITIONER" | "HOSPITAL_OUTPATIENT"
    val serffTrackingId: String?,
    val planId: String?,
    val ratingArea: String?,
    val ageBand: String?,
    val billedTotalMicros: Long,
    val allowedTotalMicros: Long?,
    val patientRespMicros: Long?,
    val pinnedPackDigest: String?
)

@Entity(
    tableName = "eob_line_items",
    primaryKeys = ["claimId", "lineNumber"],
    foreignKeys = [ForeignKey(
        entity = AuditClaimEntity::class,
        parentColumns = ["claimId"],
        childColumns = ["claimId"],
        onDelete = ForeignKey.CASCADE
    )],
    indices = [
        Index(value = ["claimId", "cptCode"]),
        Index(value = ["cptCode"])
    ]
)
data class EobLineItemEntity(
    val claimId: String,
    val lineNumber: Int,
    val cptCode: String,
    val modifiersCsv: String, // normalized: sorted/deduped/uppercase, e.g. "25,59"
    val units: Int,
    val billedMicros: Long,
    val allowedMicros: Long?,
    val coinsuranceMicros: Long?,
    val carcCodesCsv: String? // normalized: sorted/deduped numeric codes, e.g. "97,236"
)

@Entity(
    tableName = "claim_impact_findings",
    primaryKeys = ["claimId", "diffBasePackId", "diffTargetPackId", "domain", "naturalKey", "ruleCode"],
    foreignKeys = [
        ForeignKey(
            entity = AuditClaimEntity::class,
            parentColumns = ["claimId"],
            childColumns = ["claimId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = RulePackEntity::class,
            parentColumns = ["packId"],
            childColumns = ["diffTargetPackId"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["diffTargetPackId", "severity"]),
        Index(value = ["claimId", "actionability"])
    ]
)
data class ClaimImpactFindingEntity(
    val claimId: String,
    val diffBasePackId: String,
    val diffTargetPackId: String,
    val domain: String, // "NCCI_PTP" | "PID_FILING"
    val naturalKey: String,
    val ruleCode: String,
    val changeType: String, // "ADDED" | "REMOVED" | "MODIFIED"
    val severity: String, // "HIGH" | "MEDIUM" | "LOW" | "INFO"
    val actionability: String, // "APPEAL_CANDIDATE" | "REAUDIT_REFUND" | "MODIFIER_CHECK" | "NO_ACTION"
    val affectedLinesJson: String,
    val estimatedDeltaMicros: Long?,
    val rationale: String,
    val diffDigestSha256: String,
    val matchedAtEpochMs: Long
)
