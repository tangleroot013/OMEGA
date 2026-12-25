package com.keystone.health.data.impact

import androidx.room.withTransaction
import com.keystone.health.data.db.AuditDatabase
import com.keystone.health.data.db.entity.AuditClaimEntity
import com.keystone.health.data.db.entity.ClaimImpactFindingEntity
import com.keystone.health.data.db.entity.EobLineItemEntity
import com.keystone.health.data.db.entity.PackDiffEntryEntity
import com.keystone.health.data.diff.ChangeType
import com.keystone.health.data.diff.DiffSummary
import org.json.JSONArray
import org.json.JSONObject

object NcciModifierPolicy {
    val overrideModifiers = setOf("59", "XE", "XP", "XS", "XU")
    val bundlingCarcCodes = setOf("97", "236")

    fun hasOverrideModifier(line: EobLineItemEntity): Boolean {
        val normalized = ClaimNormalization.normalizeModifiersCsv(line.modifiersCsv)
        if (normalized.isBlank()) return false
        return normalized.split(',').any { it in overrideModifiers }
    }

    fun hasBundlingCarc(line: EobLineItemEntity): Boolean {
        val normalized = ClaimNormalization.normalizeCarcCodesCsv(line.carcCodesCsv) ?: return false
        return normalized.split(',').any { it in bundlingCarcCodes }
    }
}

private data class ParsedNcciKey(val setting: String, val col1: String, val col2: String)
private data class ParsedPidKey(val serffTrackingId: String, val planId: String, val ratingArea: String, val ageBand: String)

class ClaimImpactMatcher(
    internal val db: AuditDatabase,
    private val clockMs: () -> Long = { System.currentTimeMillis() }
) {
    private val diffDao = db.packDiffDao()
    private val claimDao = db.claimAuditDao()

    suspend fun matchNcciDiff(
        summary: DiffSummary,
        claimFromDate: String,
        claimToDate: String,
        allowReversedOrder: Boolean = false
    ): List<ClaimImpactFindingEntity> {
        val added = diffDao.entriesByType(summary.basePackId, summary.targetPackId, summary.domain, ChangeType.ADDED.name)
        val removed = diffDao.entriesByType(summary.basePackId, summary.targetPackId, summary.domain, ChangeType.REMOVED.name)
        val modified = diffDao.entriesByType(summary.basePackId, summary.targetPackId, summary.domain, ChangeType.MODIFIED.name)
        val entries = added + removed + modified
        if (entries.isEmpty()) return emptyList()

        val claims = claimDao.claimsInDateRange(claimFromDate, claimToDate)
        if (claims.isEmpty()) return emptyList()
        val linesByClaim = claimDao.linesForClaims(claims.map { it.claimId }).groupBy { it.claimId }
        val findings = ArrayList<ClaimImpactFindingEntity>()
        val matchedAt = clockMs()
        val parsedEntries = entries.mapNotNull { entry -> parseNcciKey(entry.naturalKey)?.let { entry to it } }

        for (claim in claims) {
            val lines = linesByClaim[claim.claimId].orEmpty()
            if (lines.size < 2) continue
            for ((entry, key) in parsedEntries) {
                if (key.setting != claim.setting) continue
                evaluateNcciOrientation(claim, entry, key, key.col1, key.col2, lines, summary.diffDigestSha256, matchedAt)?.let { findings += it }
                if (allowReversedOrder) {
                    evaluateNcciOrientation(claim, entry, key, key.col2, key.col1, lines, summary.diffDigestSha256, matchedAt)?.let { findings += it }
                }
            }
        }

        db.withTransaction {
            claimDao.clearFindings(summary.basePackId, summary.targetPackId, summary.domain)
            findings.chunked(500).forEach { claimDao.upsertFindings(it) }
        }
        return findings
    }

    private fun evaluateNcciOrientation(
        claim: AuditClaimEntity,
        entry: PackDiffEntryEntity,
        key: ParsedNcciKey,
        col1Code: String,
        col2Code: String,
        lines: List<EobLineItemEntity>,
        diffDigest: String,
        matchedAt: Long
    ): ClaimImpactFindingEntity? {
        val col1Lines = lines.filter { it.cptCode == col1Code }
        val col2Lines = lines.filter { it.cptCode == col2Code }
        if (col1Lines.isEmpty() || col2Lines.isEmpty()) return null

        val deltas = JSONObject(entry.fieldDeltasJson.ifBlank { "{}" })
        val newIndicator = deltas.optJSONArray("modifierIndicator")?.optIntOrNull(1) ?: -1
        val oldIndicator = deltas.optJSONArray("modifierIndicator")?.optIntOrNull(0) ?: -1
        val col2HasOverride = col2Lines.any { NcciModifierPolicy.hasOverrideModifier(it) }
        val affectedLines = JSONArray().apply { (col1Lines + col2Lines).map { it.lineNumber }.distinct().sorted().forEach { put(it) } }.toString()
        val col2ExposureMicros = col2Lines.sumOf { it.allowedMicros ?: it.billedMicros }

        return when (ChangeType.valueOf(entry.changeType)) {
            ChangeType.ADDED -> {
                val blocked = !col2HasOverride
                ClaimImpactFindingEntity(
                    claimId = claim.claimId,
                    diffBasePackId = entry.basePackId,
                    diffTargetPackId = entry.targetPackId,
                    domain = entry.domain,
                    naturalKey = entry.naturalKey,
                    ruleCode = if (blocked) "NCCI_PAIR_ADDED_UNMODIFIED" else "NCCI_PAIR_ADDED_CHECK_MOD",
                    changeType = entry.changeType,
                    severity = if (blocked) "HIGH" else "MEDIUM",
                    actionability = if (blocked) "APPEAL_CANDIDATE" else "MODIFIER_CHECK",
                    affectedLinesJson = affectedLines,
                    estimatedDeltaMicros = if (blocked) col2ExposureMicros else null,
                    rationale = if (blocked) {
                        "New NCCI PTP bundle (${key.col1}/${key.col2}) applies; no 59/XE/XP/XS/XU modifier on secondary line."
                    } else {
                        "New NCCI PTP bundle (${key.col1}/${key.col2}) applies; verify documentation for override modifier."
                    },
                    diffDigestSha256 = diffDigest,
                    matchedAtEpochMs = matchedAt
                )
            }
            ChangeType.MODIFIED -> {
                val tightenedToZero = oldIndicator != 0 && newIndicator == 0
                val tightenedNoOverride = newIndicator == 1 && !col2HasOverride
                if (!tightenedToZero && !tightenedNoOverride) return null
                ClaimImpactFindingEntity(
                    claimId = claim.claimId,
                    diffBasePackId = entry.basePackId,
                    diffTargetPackId = entry.targetPackId,
                    domain = entry.domain,
                    naturalKey = entry.naturalKey,
                    ruleCode = if (tightenedToZero) "NCCI_MOD_DISALLOWED" else "NCCI_MOD_REQUIRED",
                    changeType = entry.changeType,
                    severity = if (tightenedToZero) "HIGH" else "MEDIUM",
                    actionability = "APPEAL_CANDIDATE",
                    affectedLinesJson = affectedLines,
                    estimatedDeltaMicros = col2ExposureMicros,
                    rationale = "NCCI modifier indicator changed $oldIndicator -> $newIndicator for ${key.col1}/${key.col2}.",
                    diffDigestSha256 = diffDigest,
                    matchedAtEpochMs = matchedAt
                )
            }
            ChangeType.REMOVED -> {
                val hadBundlingCarc = (col1Lines + col2Lines).any { NcciModifierPolicy.hasBundlingCarc(it) }
                if (!hadBundlingCarc) return null
                ClaimImpactFindingEntity(
                    claimId = claim.claimId,
                    diffBasePackId = entry.basePackId,
                    diffTargetPackId = entry.targetPackId,
                    domain = entry.domain,
                    naturalKey = entry.naturalKey,
                    ruleCode = "NCCI_PAIR_DELETED_CARC_REVIEW",
                    changeType = entry.changeType,
                    severity = "MEDIUM",
                    actionability = "REAUDIT_REFUND",
                    affectedLinesJson = affectedLines,
                    estimatedDeltaMicros = col2ExposureMicros,
                    rationale = "PTP edit ${key.col1}/${key.col2} removed while EOB shows CARC 97/236 bundling denial.",
                    diffDigestSha256 = diffDigest,
                    matchedAtEpochMs = matchedAt
                )
            }
        }
    }

    suspend fun matchPidDiff(
        summary: DiffSummary,
        claimFromDate: String,
        claimToDate: String
    ): List<ClaimImpactFindingEntity> {
        val entries = listOf(ChangeType.ADDED, ChangeType.REMOVED, ChangeType.MODIFIED)
            .flatMap { type -> diffDao.entriesByType(summary.basePackId, summary.targetPackId, summary.domain, type.name) }
        if (entries.isEmpty()) return emptyList()

        val claims = claimDao.claimsInDateRange(claimFromDate, claimToDate)
        if (claims.isEmpty()) return emptyList()
        val linesByClaim = claimDao.linesForClaims(claims.map { it.claimId }).groupBy { it.claimId }
        val matchedAt = clockMs()
        val findings = ArrayList<ClaimImpactFindingEntity>()
        val parsedEntries = entries.mapNotNull { entry -> parsePidKey(entry.naturalKey)?.let { entry to it } }

        for (claim in claims) {
            val claimSerff = claim.serffTrackingId ?: continue
            val claimPlan = claim.planId ?: continue
            val claimArea = claim.ratingArea ?: continue
            val claimAge = claim.ageBand ?: continue
            val lines = linesByClaim[claim.claimId].orEmpty()
            val affectedLinesJson = JSONArray().apply { lines.map { it.lineNumber }.sorted().forEach { put(it) } }.toString()
            for ((entry, key) in parsedEntries) {
                if (key.serffTrackingId != claimSerff || key.planId != claimPlan || key.ratingArea != claimArea || key.ageBand != claimAge) continue
                evaluatePidEntry(claim, lines, entry, key, affectedLinesJson, summary.diffDigestSha256, matchedAt)?.let { findings += it }
            }
        }

        db.withTransaction {
            claimDao.clearFindings(summary.basePackId, summary.targetPackId, summary.domain)
            findings.chunked(500).forEach { claimDao.upsertFindings(it) }
        }
        return findings
    }

    private fun evaluatePidEntry(
        claim: AuditClaimEntity,
        lines: List<EobLineItemEntity>,
        entry: PackDiffEntryEntity,
        key: ParsedPidKey,
        affectedLinesJson: String,
        diffDigest: String,
        matchedAt: Long
    ): ClaimImpactFindingEntity? {
        val deltas = JSONObject(entry.fieldDeltasJson.ifBlank { "{}" })
        val oldApproved = deltas.optJSONArray("approvedRateMicros")?.optLongOrNull(0)
        val newApproved = deltas.optJSONArray("approvedRateMicros")?.optLongOrNull(1)
        val oldCoinsBps = deltas.optJSONArray("coinsuranceBps")?.optIntOrNull(0)
        val newCoinsBps = deltas.optJSONArray("coinsuranceBps")?.optIntOrNull(1)
        val newStage = deltas.optJSONArray("filingStage")?.optStringOrNull(1)
        val rateDeltaMicros = if (oldApproved != null && newApproved != null) newApproved - oldApproved else null
        val coinsDeltaBps = if (oldCoinsBps != null && newCoinsBps != null) newCoinsBps - oldCoinsBps else null
        val coinsExposureMicros = if (coinsDeltaBps != null && coinsDeltaBps > 0) {
            val baseAmount = claim.allowedTotalMicros ?: claim.billedTotalMicros
            (baseAmount * coinsDeltaBps) / 10_000L
        } else 0L
        val hasSettledPatientResp = (claim.patientRespMicros ?: 0L) > 0L
        val hasCoinsuranceLine = lines.any { (it.coinsuranceMicros ?: 0L) > 0L }

        return when (ChangeType.valueOf(entry.changeType)) {
            ChangeType.MODIFIED -> {
                val rateReduced = (rateDeltaMicros ?: 0L) < 0L
                val coinsIncreased = (coinsDeltaBps ?: 0) > 0
                val finalized = newStage == "APPROVED"
                if (!rateReduced && !coinsIncreased && !finalized) return null
                val ruleCode = when {
                    coinsIncreased -> "PID_COINSURANCE_INCREASED"
                    rateReduced -> "PID_APPROVED_RATE_REDUCED"
                    else -> "PID_FILING_FINALIZED"
                }
                val severity = when {
                    coinsIncreased || rateReduced -> if (hasSettledPatientResp || hasCoinsuranceLine) "HIGH" else "MEDIUM"
                    else -> "INFO"
                }
                val actionability = when {
                    hasSettledPatientResp && (coinsIncreased || rateReduced) -> "REAUDIT_REFUND"
                    coinsIncreased || rateReduced -> "APPEAL_CANDIDATE"
                    else -> "NO_ACTION"
                }
                val estimatedDelta = when {
                    coinsIncreased -> coinsExposureMicros
                    rateReduced -> rateDeltaMicros
                    else -> null
                }
                ClaimImpactFindingEntity(
                    claimId = claim.claimId,
                    diffBasePackId = entry.basePackId,
                    diffTargetPackId = entry.targetPackId,
                    domain = entry.domain,
                    naturalKey = entry.naturalKey,
                    ruleCode = ruleCode,
                    changeType = entry.changeType,
                    severity = severity,
                    actionability = actionability,
                    affectedLinesJson = affectedLinesJson,
                    estimatedDeltaMicros = estimatedDelta,
                    rationale = "PID ${key.serffTrackingId} (${key.ratingArea}) delta: approvedRateDelta=${rateDeltaMicros ?: 0}, coinsuranceDeltaBps=${coinsDeltaBps ?: 0}, stage=${newStage ?: "UNCHANGED"}.",
                    diffDigestSha256 = diffDigest,
                    matchedAtEpochMs = matchedAt
                )
            }
            ChangeType.ADDED -> ClaimImpactFindingEntity(
                claimId = claim.claimId,
                diffBasePackId = entry.basePackId,
                diffTargetPackId = entry.targetPackId,
                domain = entry.domain,
                naturalKey = entry.naturalKey,
                ruleCode = "PID_FILING_ADDED",
                changeType = entry.changeType,
                severity = "INFO",
                actionability = "NO_ACTION",
                affectedLinesJson = affectedLinesJson,
                estimatedDeltaMicros = null,
                rationale = "Added PID rate filing ${key.serffTrackingId} for plan ${key.planId} (${key.ratingArea}).",
                diffDigestSha256 = diffDigest,
                matchedAtEpochMs = matchedAt
            )
            ChangeType.REMOVED -> ClaimImpactFindingEntity(
                claimId = claim.claimId,
                diffBasePackId = entry.basePackId,
                diffTargetPackId = entry.targetPackId,
                domain = entry.domain,
                naturalKey = entry.naturalKey,
                ruleCode = "PID_FILING_REMOVED",
                changeType = entry.changeType,
                severity = "MEDIUM",
                actionability = "APPEAL_CANDIDATE",
                affectedLinesJson = affectedLinesJson,
                estimatedDeltaMicros = null,
                rationale = "Prior PID filing ${key.serffTrackingId} removed from target pack; verify plan continuity.",
                diffDigestSha256 = diffDigest,
                matchedAtEpochMs = matchedAt
            )
        }
    }

    private fun parseNcciKey(naturalKey: String): ParsedNcciKey? {
        val parts = naturalKey.split('|')
        if (parts.size != 3) return null
        return ParsedNcciKey(parts[0], parts[1], parts[2])
    }

    private fun parsePidKey(naturalKey: String): ParsedPidKey? {
        val parts = naturalKey.split('|')
        if (parts.size != 4) return null
        return ParsedPidKey(parts[0], parts[1], parts[2], parts[3])
    }
}

private fun JSONArray.optLongOrNull(index: Int): Long? = if (isNull(index)) null else opt(index)?.toString()?.toLongOrNull()
private fun JSONArray.optIntOrNull(index: Int): Int? = if (isNull(index)) null else opt(index)?.toString()?.toIntOrNull()
private fun JSONArray.optStringOrNull(index: Int): String? = if (isNull(index)) null else opt(index)?.takeIf { it != JSONObject.NULL }?.toString()
