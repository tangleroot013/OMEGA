package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class NcciPtpEditWarningDto(
    val ncciConflict: Boolean,
    val pairedCpt: String,
    val modifierIndicator: String?
)
