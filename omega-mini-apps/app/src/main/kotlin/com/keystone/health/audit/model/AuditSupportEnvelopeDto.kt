package com.keystone.health.audit.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class AuditSupportEnvelopeDto(
    @SerialName("schema_version") val schemaVersion: Int = 1,
    @SerialName("claim_id") val claimId: String,
    @SerialName("appeal_deadline") val appealDeadline: AppealDeadlineDto,
    @SerialName("eligibility") val eligibility: DisputeEligibilityDto,
    @SerialName("reason_codes") val reasonCodes: List<ReasonCodeDto> = emptyList(),
)
