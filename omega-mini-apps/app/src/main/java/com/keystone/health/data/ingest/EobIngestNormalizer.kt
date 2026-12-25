package com.keystone.health.data.ingest

import com.keystone.health.data.db.entity.EobLineItemEntity

/**
 * Deterministic ingest normalization for real-world EOB/835 feeds.
 * Prevents hash/diff churn and missed policy matches from casing, delimiter,
 * whitespace, duplicate, or zero-width-character drift.
 */
object EobIngestNormalizer {
    private val delimiterRegex = Regex("[,;|\\s]+")
    private val tokenCleanupRegex = Regex("[^A-Z0-9_-]")
    private val controlOrZeroWidthRegex = Regex("[\\u0000-\\u001F\\u007F\\u200B-\\u200D\\uFEFF]")
    private val prefixStripRegex = Regex("^(?:MOD|MODIFIER|CARC|RARC|CODE)[:\\s-]+")

    fun normalizeCsv(raw: String?, preserveNullWhenBlank: Boolean = false): String? {
        if (raw == null) return if (preserveNullWhenBlank) null else ""
        val cleaned = controlOrZeroWidthRegex.replace(raw, "")
        if (cleaned.isBlank()) return if (preserveNullWhenBlank) null else ""
        val tokens = delimiterRegex.split(cleaned.uppercase())
            .asSequence()
            .map { it.trim() }
            .map { prefixStripRegex.replace(it, "") }
            .map { tokenCleanupRegex.replace(it, "") }
            .filter { it.isNotEmpty() }
            .toSortedSet()
        if (tokens.isEmpty()) return if (preserveNullWhenBlank) null else ""
        return tokens.joinToString(separator = ",")
    }

    fun normalizeLineItem(item: EobLineItemEntity, preserveNullCarcWhenBlank: Boolean = true): EobLineItemEntity =
        item.copy(
            cptCode = item.cptCode.trim().uppercase(),
            modifiersCsv = normalizeCsv(item.modifiersCsv, preserveNullWhenBlank = false) ?: "",
            carcCodesCsv = normalizeCsv(item.carcCodesCsv, preserveNullWhenBlank = preserveNullCarcWhenBlank)
        )

    fun normalizeLineItems(items: List<EobLineItemEntity>, preserveNullCarcWhenBlank: Boolean = true): List<EobLineItemEntity> =
        items.map { normalizeLineItem(it, preserveNullCarcWhenBlank) }

    fun toTokenSet(raw: String?): Set<String> {
        val normalized = normalizeCsv(raw, preserveNullWhenBlank = true) ?: return emptySet()
        if (normalized.isEmpty()) return emptySet()
        return normalized.split(',').toSet()
    }
}
