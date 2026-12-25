package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class OutpatientCoinsuranceCapDto(
    val cappedCents: Int,
    val billedShareCents: Int,
    val capRuleId: String
)
