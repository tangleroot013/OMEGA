package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class AuditErrorDto(val code: String, val message: String)
