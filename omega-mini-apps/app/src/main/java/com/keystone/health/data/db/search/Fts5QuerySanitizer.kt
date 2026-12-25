package com.keystone.health.data.db.search

object Fts5QuerySanitizer {
    private val tokenRegex = Regex("[A-Za-z0-9_-]+")
    private val booleanKeywords = setOf("AND", "OR", "NOT", "NEAR")

    /**
     * Converts raw SearchBar input into a safe FTS5 MATCH expression.
     * Returns null if no non-operator tokens remain.
     */
    fun sanitize(rawInput: String, prefixSearch: Boolean = true): String? {
        val terms = tokenRegex.findAll(rawInput)
            .map { it.value }
            .filter { it.uppercase() !in booleanKeywords }
            .map { token ->
                val quoted = "\"${token.replace("\"", "")}\""
                if (prefixSearch) "$quoted*" else quoted
            }
            .distinct()
            .toList()

        if (terms.isEmpty()) return null
        return terms.joinToString(separator = " AND ")
    }
}
