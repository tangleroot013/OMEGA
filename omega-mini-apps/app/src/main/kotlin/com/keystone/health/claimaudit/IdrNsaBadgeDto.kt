package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class IdrNsaBadgeDto(
    val idrEligible: Boolean,
    val nsaProtected: Boolean,
    val noticeWindowDays: Int
)
