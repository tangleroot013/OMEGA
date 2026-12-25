package com.keystone.health.data.impact

object ClaimNormalization {
    fun normalizeModifiersCsv(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        return raw.split(',', ';', ' ', '|')
            .map { it.trim().uppercase() }
            .filter { it.isNotEmpty() }
            .distinct()
            .sorted()
            .joinToString(",")
    }

    fun normalizeCarcCodesCsv(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val codes = raw.split(',', ';', ' ', '|')
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .map { it.trimStart('0').ifEmpty { "0" } }
            .distinct()
            .sorted()
        return codes.takeIf { it.isNotEmpty() }?.joinToString(",")
    }
}
