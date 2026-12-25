/**
 * Parameterized JUnit tests for waterfall OOP inputs.
 * Validates OopInputs slices() across billed/allowed/deductible/coinsurance/patient responsibility.
 */
package com.keystone.health.feature.audit

import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DisplayName
import java.math.BigDecimal
import java.util.TreeMap

class OopWaterfallEdgeCases {

    @ParameterizedTest
    @MethodSource("oopProvideData")
    @DisplayName("waterfall OOP inputs slices")
    fun `waterfall \${description}(billed = \${billed}, allowed = \${allowed}, deductible = \${deductibleRemaining})\"(
        billed: BigDecimal,
        allowed: BigDecimal,
        deductibleRemaining: BigDecimal,
        coinsurancePct: BigDecimal,
        oopMaxRemaining: BigDecimal,
        expectedSlices: TreeMap<WaterfallSlice, BigDecimal>
    ) {
        val inputs = com.keystone.health.feature.audit.OopInputs(
            billed = billed,
            allowed = allowed,
            deductibleRemaining = deductibleRemaining,
            coinsurancePct = coinsurancePct,
            oopMaxRemaining = oopMaxRemaining
        )

        val actualSlices = inputs.slices()
        assertEquals(expectedSlices, actualSlices)
    }

    companion object {
        @MethodSource fun oopProvideData(): List<Array<Any>> {
            return listOf(
                // Basic case: billed > allowed, no deductible, 20% coinsurance
                arrayOf(
                    BigDecimal("500.00"), BigDecimal("400.00"), BigDecimal("0.00"),
                    BigDecimal("20"), BigDecimal("1000.00"),
                    treeMap(
                        WaterfallSlice.BILLED to BigDecimal("500.00"),
                        WaterfallSlice.ALLOWED to BigDecimal("400.00"),
                        WaterfallSlice.DEDUCTIBLE to BigDecimal("0.00"),
                        WaterfallSlice.COINSURANCE to BigDecimal("80.00"),
                        WaterfallSlice.PATIENT_RESPONSIBILITY to BigDecimal("400.00")
                    )
                ),
                // Case with deductible applied
                arrayOf(
                    BigDecimal("500.00"), BigDecimal("500.00"), BigDecimal("200.00"),
                    BigDecimal("20"), BigDecimal("1000.00"),
                    treeMap(
                        WaterfallSlice.BILLED to BigDecimal("500.00"),
                        WaterfallSlice.ALLOWED to BigDecimal("500.00"),
                        WaterfallSlice.DEDUCTIBLE to BigDecimal("200.00"),
                        WaterfallSlice.COINSURANCE to BigDecimal("60.00"),
                        WaterfallSlice.PATIENT_RESPONSIBILITY to BigDecimal("260.00")
                    )
                ),
                // Case with coinsurance cap at oopMax
                arrayOf(
                    BigDecimal("1000.00"), BigDecimal("800.00"), BigDecimal("100.00"),
                    BigDecimal("50"), BigDecimal("200.00"),
                    treeMap(
                        WaterfallSlice.BILLED to BigDecimal("1000.00"),
                        WaterfallSlice.ALLOWED to BigDecimal("800.00"),
                        WaterfallSlice.DEDUCTIBLE to BigDecimal("100.00"),
                        WaterfallSlice.COINSURANCE to BigDecimal("350.00"),
                        WaterfallSlice.PATIENT_RESPONSIBILITY to BigDecimal("200.00")
                    )
                )
            )
        }
    }
}
