package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class AppealDeadlineDto(
    val appealDeadlineIso: String,
    val appealDaysRemaining: Int,
    val windowBasis: String
)
