package com.keystone.health.data.diff

import androidx.room.withTransaction
import com.keystone.health.data.db.AuditDatabase
import com.keystone.health.data.db.dao.NcciDiffRow
import com.keystone.health.data.db.dao.PidDiffRow
import com.keystone.health.data.db.entity.PackDiffEntryEntity
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

enum class ChangeType { ADDED, REMOVED, MODIFIED }

data class DiffSummary(
    val basePackId: String,
    val targetPackId: String,
    val domain: String,
    val addedCount: Int,
    val removedCount: Int,
    val modifiedCount: Int,
    val diffDigestSha256: String
)

class RoomPackDiffEngine(
    private val db: AuditDatabase,
    private val clockMs: () -> Long = { System.currentTimeMillis() }
) {
    private val pidDao = db.pidRateFilingDao()
    private val ncciDao = db.ncciPtpEditDao()
    private val diffDao = db.packDiffDao()

    suspend fun diffPidRateFilings(
        basePackId: String,
        targetPackId: String,
        pageSize: Int = 1_500,
        keyChunkSize: Int = 500
    ): DiffSummary = computeDiff(
        basePackId = basePackId,
        targetPackId = targetPackId,
        domain = DOMAIN_PID_FILING,
        pageSize = pageSize,
        keyChunkSize = keyChunkSize,
        fetchTargetSlice = { afterKey, limit -> pidDao.fetchSliceAfter(targetPackId, afterKey, limit) },
        fetchBaseSlice = { afterKey, limit -> pidDao.fetchSliceAfter(basePackId, afterKey, limit) },
        fetchBaseByKeys = { keys -> keys.chunked(keyChunkSize).flatMap { chunk -> pidDao.fetchByNaturalKeys(basePackId, chunk) } },
        fetchTargetKeysPresent = { keys -> fetchTargetPidKeysPresent(targetPackId, keys, keyChunkSize) },
        keyOf = { it.naturalKey },
        hashOf = { it.rowHash },
        deltasJson = { base, target -> buildPidDeltasJson(base, target) }
    )

    suspend fun diffNcciPtpEdits(
        basePackId: String,
        targetPackId: String,
        pageSize: Int = 2_000,
        keyChunkSize: Int = 500
    ): DiffSummary = computeDiff(
        basePackId = basePackId,
        targetPackId = targetPackId,
        domain = DOMAIN_NCCI_PTP,
        pageSize = pageSize,
        keyChunkSize = keyChunkSize,
        fetchTargetSlice = { afterKey, limit -> ncciDao.fetchSliceAfter(targetPackId, afterKey, limit) },
        fetchBaseSlice = { afterKey, limit -> ncciDao.fetchSliceAfter(basePackId, afterKey, limit) },
        fetchBaseByKeys = { keys -> keys.chunked(keyChunkSize).flatMap { chunk -> ncciDao.fetchByNaturalKeys(basePackId, chunk) } },
        fetchTargetKeysPresent = { keys -> fetchTargetNcciKeysPresent(targetPackId, keys, keyChunkSize) },
        keyOf = { it.naturalKey },
        hashOf = { it.rowHash },
        deltasJson = { base, target -> buildNcciDeltasJson(base, target) }
    )

    private suspend fun <T> computeDiff(
        basePackId: String,
        targetPackId: String,
        domain: String,
        pageSize: Int,
        keyChunkSize: Int,
        fetchTargetSlice: suspend (afterKey: String, limit: Int) -> List<T>,
        fetchBaseSlice: suspend (afterKey: String, limit: Int) -> List<T>,
        fetchBaseByKeys: suspend (keys: List<String>) -> List<T>,
        fetchTargetKeysPresent: suspend (keys: List<String>) -> Set<String>,
        keyOf: (T) -> String,
        hashOf: (T) -> String,
        deltasJson: (base: T, target: T) -> String
    ): DiffSummary {
        require(pageSize > 0) { "pageSize must be > 0" }
        require(keyChunkSize in 1..500) { "keyChunkSize must be in 1..500 (SQLite bind limit safety)" }

        val computedAt = clockMs()
        val digest = MessageDigest.getInstance("SHA-256")
        val pendingWrites = ArrayList<PackDiffEntryEntity>(pageSize)

        var addedCount = 0
        var removedCount = 0
        var modifiedCount = 0

        // Pass 1: Target -> Base (ADDED & MODIFIED)
        var targetCursor = ""
        while (true) {
            val targetPage = fetchTargetSlice(targetCursor, pageSize)
            if (targetPage.isEmpty()) break

            val targetKeys = targetPage.map(keyOf)
            val baseMap = fetchBaseByKeys(targetKeys).associateBy(keyOf)

            for (targetRow in targetPage) {
                val key = keyOf(targetRow)
                val targetHash = hashOf(targetRow)
                val baseRow = baseMap[key]
                when {
                    baseRow == null -> {
                        addedCount++
                        val entry = PackDiffEntryEntity(
                            basePackId = basePackId,
                            targetPackId = targetPackId,
                            domain = domain,
                            naturalKey = key,
                            changeType = ChangeType.ADDED.name,
                            oldRowHash = null,
                            newRowHash = targetHash,
                            fieldDeltasJson = "{}",
                            computedAtEpochMs = computedAt
                        )
                        pendingWrites += entry
                        digest.updateEntry(entry)
                    }
                    hashOf(baseRow) != targetHash -> {
                        modifiedCount++
                        val entry = PackDiffEntryEntity(
                            basePackId = basePackId,
                            targetPackId = targetPackId,
                            domain = domain,
                            naturalKey = key,
                            changeType = ChangeType.MODIFIED.name,
                            oldRowHash = hashOf(baseRow),
                            newRowHash = targetHash,
                            fieldDeltasJson = deltasJson(baseRow, targetRow),
                            computedAtEpochMs = computedAt
                        )
                        pendingWrites += entry
                        digest.updateEntry(entry)
                    }
                }
            }
            targetCursor = keyOf(targetPage.last())
        }

        // Pass 2: Base -> Target (REMOVED)
        var baseCursor = ""
        while (true) {
            val basePage = fetchBaseSlice(baseCursor, pageSize)
            if (basePage.isEmpty()) break

            val baseKeys = basePage.map(keyOf)
            val presentInTarget = fetchTargetKeysPresent(baseKeys)

            for (baseRow in basePage) {
                val key = keyOf(baseRow)
                if (key !in presentInTarget) {
                    removedCount++
                    val entry = PackDiffEntryEntity(
                        basePackId = basePackId,
                        targetPackId = targetPackId,
                        domain = domain,
                        naturalKey = key,
                        changeType = ChangeType.REMOVED.name,
                        oldRowHash = hashOf(baseRow),
                        newRowHash = null,
                        fieldDeltasJson = "{}",
                        computedAtEpochMs = computedAt
                    )
                    pendingWrites += entry
                    digest.updateEntry(entry)
                }
            }
            baseCursor = keyOf(basePage.last())
        }

        // Single atomic commit: clear + insert in one transaction (no mid-run wipes).
        db.withTransaction {
            diffDao.clearDiff(basePackId, targetPackId, domain)
            pendingWrites.chunked(500).forEach { diffDao.upsertDiffEntries(it) }
        }

        return DiffSummary(
            basePackId = basePackId,
            targetPackId = targetPackId,
            domain = domain,
            addedCount = addedCount,
            removedCount = removedCount,
            modifiedCount = modifiedCount,
            diffDigestSha256 = digest.digest().toHex()
        )
    }

    private suspend fun fetchTargetPidKeysPresent(targetPackId: String, keys: List<String>, keyChunkSize: Int): Set<String> {
        val out = HashSet<String>(keys.size)
        keys.chunked(keyChunkSize).forEach { chunk ->
            pidDao.fetchByNaturalKeys(targetPackId, chunk).mapTo(out) { it.naturalKey }
        }
        return out
    }

    private suspend fun fetchTargetNcciKeysPresent(targetPackId: String, keys: List<String>, keyChunkSize: Int): Set<String> {
        val out = HashSet<String>(keys.size)
        keys.chunked(keyChunkSize).forEach { chunk ->
            ncciDao.fetchByNaturalKeys(targetPackId, chunk).mapTo(out) { it.naturalKey }
        }
        return out
    }

    private fun buildPidDeltasJson(base: PidDiffRow, target: PidDiffRow): String {
        val root = JSONObject()
        putIfChanged(root, "filingStage", base.filingStage, target.filingStage)
        putIfChanged(root, "requestedRateMicros", base.requestedRateMicros.toString(), target.requestedRateMicros.toString())
        putIfChanged(root, "approvedRateMicros", base.approvedRateMicros?.toString(), target.approvedRateMicros?.toString())
        putIfChanged(root, "priorRateMicros", base.priorRateMicros?.toString(), target.priorRateMicros?.toString())
        putIfChanged(root, "deltaPctScaled", base.deltaPctScaled?.toString(), target.deltaPctScaled?.toString())
        putIfChanged(root, "coinsuranceBps", base.coinsuranceBps?.toString(), target.coinsuranceBps?.toString())
        return root.toString()
    }

    private fun buildNcciDeltasJson(base: NcciDiffRow, target: NcciDiffRow): String {
        val root = JSONObject()
        putIfChanged(root, "modifierIndicator", base.modifierIndicator.toString(), target.modifierIndicator.toString())
        putIfChanged(root, "effectiveDate", base.effectiveDate, target.effectiveDate)
        putIfChanged(root, "deletionDate", base.deletionDate, target.deletionDate)
        putIfChanged(root, "priorTo1996", base.priorTo1996.toString(), target.priorTo1996.toString())
        putIfChanged(root, "rationaleCode", base.rationaleCode, target.rationaleCode)
        return root.toString()
    }

    private fun putIfChanged(root: JSONObject, field: String, oldVal: String?, newVal: String?) {
        if (oldVal == newVal) return
        val pair = JSONArray().put(oldVal ?: JSONObject.NULL).put(newVal ?: JSONObject.NULL)
        root.put(field, pair)
    }

    private fun MessageDigest.updateEntry(e: PackDiffEntryEntity) {
        val canonical = "${e.domain}|${e.naturalKey}|${e.changeType}|${e.oldRowHash.orEmpty()}|${e.newRowHash.orEmpty()}|${e.fieldDeltasJson}"
        update(canonical.toByteArray(Charsets.UTF_8))
    }

    private fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }

    companion object {
        const val DOMAIN_PID_FILING = "PID_FILING"
        const val DOMAIN_NCCI_PTP = "NCCI_PTP"
    }
}
