package com.keystone.health.claimaudit

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class EvidenceFindingDto(
    val id: String,
    val code: String,
    val severity: String,
    val summary: String,
    @SerialName("billed_cents") val billedCents: Long,
    @SerialName("allowed_cents") val allowedCents: Long,
    val citations: List<String> = emptyList(),
    val redacted: Boolean = true,
)
