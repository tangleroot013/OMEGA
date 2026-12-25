package com.keystone.health.claimaudit

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class AuditRequestDto(
    @SerialName("schema_version") val schemaVersion: Int = 1,
    @SerialName("claim_id") val claimId: String,
    @SerialName("service_date") val serviceDate: String,
)
