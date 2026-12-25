package com.keystone.health.data.db.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "rule_packs",
    indices = [Index(value = ["domain", "effective_from", "version_tag"], unique = true)]
)
data class RulePackEntity(
    @PrimaryKey val packId: String,
    val domain: String, // "PID_FILING" | "GPCI" | "NCCI_PTP" | "NCCI_MUE"
    val versionTag: String,
    val effectiveFrom: String, // YYYY-MM-DD
    val effectiveTo: String?,
    val sourceUri: String?,
    val bundleSha256: String,
    val importedAtEpochMs: Long,
    val signatureStatus: String // "VERIFIED" | "UNVERIFIED" | "MISMATCH"
)

@Entity(
    tableName = "pid_rate_filings",
    primaryKeys = ["packId", "serffTrackingId", "planId", "ratingArea", "ageBand"],
    foreignKeys = [ForeignKey(
        entity = RulePackEntity::class,
        parentColumns = ["packId"],
        childColumns = ["packId"],
        onDelete = ForeignKey.CASCADE
    )],
    indices = [
        Index(value = ["ratingArea", "metalLevel"]),
        Index(value = ["issuerNpiOrHios", "planId"]),
        Index(value = ["rowHash"])
    ]
)
data class PidRateFilingEntity(
    val packId: String,
    val serffTrackingId: String,
    val issuerName: String,
    val issuerNpiOrHios: String,
    val planId: String,
    val planName: String,
    val metalLevel: String,
    val ratingArea: String,
    val ageBand: String,
    val filingStage: String,
    val requestedRateMicros: Long,
    val approvedRateMicros: Long?,
    val priorRateMicros: Long?,
    val deltaPctScaled: Long?,
    val coinsuranceBps: Int?,
    val rowHash: String
)

@Entity(
    tableName = "gpci_localities",
    primaryKeys = ["packId", "localityCode", "carrierCode"],
    indices = [Index(value = ["stateCode", "localityCode"])]
)
data class GpciLocalityEntity(
    val packId: String,
    val stateCode: String,
    val carrierCode: String,
    val localityCode: String,
    val localityName: String,
    val workGpciScaled: Long,
    val peGpciScaled: Long,
    val pliGpciScaled: Long,
    val conversionFactorMicros: Long?,
    val rowHash: String
)

@Entity(
    tableName = "zip_to_gpci_locality",
    primaryKeys = ["packId", "zip5"],
    indices = [Index(value = ["localityCode"])]
)
data class ZipToLocalityEntity(
    val packId: String,
    val zip5: String,
    val countyFips: String?,
    val localityCode: String,
    val carrierCode: String,
    val rowHash: String
)

@Entity(
    tableName = "ncci_ptp_edits",
    primaryKeys = ["packId", "setting", "column1Cpt", "column2Cpt"],
    foreignKeys = [ForeignKey(
        entity = RulePackEntity::class,
        parentColumns = ["packId"],
        childColumns = ["packId"],
        onDelete = ForeignKey.CASCADE
    )],
    indices = [
        Index(value = ["column1Cpt"]),
        Index(value = ["column2Cpt"]),
        Index(value = ["rowHash"])
    ]
)
data class NcciPtpEditEntity(
    val packId: String,
    val setting: String, // "PRACTITIONER" | "HOSPITAL_OUTPATIENT"
    val column1Cpt: String,
    val column2Cpt: String,
    val priorTo1996: Boolean,
    val effectiveDate: String,
    val deletionDate: String?,
    val modifierIndicator: Int, // 0 disallowed, 1 allowed, 9 N/A
    val rationaleCode: String?,
    val rowHash: String
)

@Entity(
    tableName = "pack_diff_entries",
    primaryKeys = ["basePackId", "targetPackId", "domain", "naturalKey"],
    indices = [
        Index(value = ["targetPackId", "changeType"]),
        Index(value = ["domain", "changeType"])
    ]
)
data class PackDiffEntryEntity(
    val basePackId: String,
    val targetPackId: String,
    val domain: String,
    val naturalKey: String,
    val changeType: String, // "ADDED" | "REMOVED" | "MODIFIED"
    val oldRowHash: String?,
    val newRowHash: String?,
    val fieldDeltasJson: String,
    val computedAtEpochMs: Long
)
