package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class RedactionStatusDto(
    val scrubAlgorithm: String,
    val redactedFieldCount: Int,
    val verified: Boolean
)
