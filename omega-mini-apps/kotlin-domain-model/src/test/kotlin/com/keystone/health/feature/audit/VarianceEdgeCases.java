/**
 * Parameterized JUnit tests for variance calculation edge cases.
 * Validates AllowedVariance variancePct, varianceDefined, and flags
 * across zero-prior, positive-prior, and tolerance boundaries.
 */
package com.keystone.health.feature.audit

import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DisplayName
import java.math.BigDecimal

class VarianceEdgeCases {

    @ParameterizedTest
    @MethodSource("varianceProvideData")
    @DisplayName("variance calculation edge cases")
    fun `variance \${description}(priorAllowed = \${priorAllowed}, eobAllowed = \${eobAllowed}, tolerancePct = \${tolerancePct})\"(
        priorAllowed: BigDecimal,
        eobAllowed: BigDecimal,
        expectedAllowed: BigDecimal,
        tolerancePct: BigDecimal,
        expectedFlags: Set<VarianceFlag>,
        expectedVarianceDefined: Boolean,
        expectedVariancePct: BigDecimal
    ) {
        val variance = com.keystone.health.feature.audit.AllowedVariance(
            priorAllowed = priorAllowed,
            eobAllowed = eobAllowed,
            expectedAllowed = expectedAllowed,
            tolerancePct = tolerancePct
        )

        assertEquals(expectedVarianceDefined, variance.varianceDefined)
        assertEquals(expectedVariancePct, variance.variancePct)
        assertEquals(expectedFlags, variance.flags)
    }

    companion object {
        @MethodSource fun varianceProvideData(): List<Array<Any>> {
            return listOf(
                // Zero prior, positive EOB allowed
                arrayOf(
                    BigDecimal.ZERO, BigDecimal("100.00"), BigDecimal("0.00"),
                    BigDecimal("15.00"), listOf(com.keystone.health.feature.audit.VarianceFlag.ZERO_PRIOR_WITH_POSITIVE_ALLOWED),
                    false, BigDecimal.UNKNOWN
                ),
                // Positive prior, within tolerance
                arrayOf(
                    BigDecimal("100.00"), BigDecimal("110.00"), BigDecimal("100.00"),
                    BigDecimal("15.00"), emptyList(), true, BigDecimal("10.00")
                ),
                // Positive prior, over tolerance
                arrayOf(
                    BigDecimal("100.00"), BigDecimal("120.00"), BigDecimal("100.00"),
                    BigDecimal("15.00"), listOf(com.keystone.health.feature.audit.VarianceFlag.OVER_TOLERANCE), true, BigDecimal("20.00")
                ),
                // Prior allowed zero, EOB allowed zero
                arrayOf(
                    BigDecimal("0.00"), BigDecimal("0.00"), BigDecimal("0.00"),
                    BigDecimal("15.00"), emptyList(), true, BigDecimal("0.00")
                ),
                // No prior, no EOB
                arrayOf(
                    BigDecimal("0.00"), BigDecimal("0.00"), BigDecimal("0.00"),
                    BigDecimal("0.00"), emptyList(), true, BigDecimal("0.00")
                )
            )
        }
    }
}
