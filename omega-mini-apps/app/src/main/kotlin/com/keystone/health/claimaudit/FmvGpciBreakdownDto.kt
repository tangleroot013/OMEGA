package com.keystone.health.claimaudit

import kotlinx.serialization.Serializable

@Serializable
data class FmvGpciBreakdownDto(
    val fmvCents: Int,
    val gpciMultiplier: Double,
    val ratingArea: String
)
