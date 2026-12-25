package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class CarcRarcReasonDto(
    val code: String,
    val system: String,
    val summary: String,
    val statuteRef: String?
)
