package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class BridgeDiagnosticsDto(
    val schemaVersion: String,
    val engineVersion: String,
    val lastErrorCode: String?
)
