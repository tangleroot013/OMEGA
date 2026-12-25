package com.keystone.health.claimaudit

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class SolCountdownDto(
    val statute: String,
    @SerialName("service_date") val serviceDate: String,
    @SerialName("deadline_date") val deadlineDate: String,
    @SerialName("days_remaining") val daysRemaining: Int,
    val urgency: String,
)
