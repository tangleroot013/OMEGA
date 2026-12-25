package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class ExhibitManifestDto(
    val id: String,
    val label: String,
    val sha256: String,
    val mimeType: String
)
