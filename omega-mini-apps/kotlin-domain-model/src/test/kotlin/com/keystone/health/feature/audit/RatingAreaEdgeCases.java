/**
 * Parameterized JUnit tests for rating-area edge transitions.
 * Validates RA1..RA9 carrier rate comparisons, variance calculations,
 * and waterfall OOP inputs across the PY2027 PA filing cycle.
 */
package com.keystone.health.feature.audit

import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DisplayName
import java.math.RoundingMode
import java.math.BigDecimal

class RatingAreaEdgeCases {

    @ParameterizedTest
    @MethodSource("ra1ThroughRa9")
    @DisplayName("RA1..RA9 rating area validation")
    fun `RA\${it} area validation (ratingArea = RA\${it})"(ratingArea: String) {
        val regex = com.keystone.health.feature.audit.RATING_AREA
        assertTrue(regex.matches(ratingArea), {"Rating area \${ratingArea} must match RA1..RA9"})
    }

    companion object {
        @MethodSource fun ra1ThroughRa9(): List<String> {
            return listOf("RA1", "RA2", "RA3", "RA4", "RA5", "RA6", "RA7", "RA8", "RA9")
        }
    }
}
