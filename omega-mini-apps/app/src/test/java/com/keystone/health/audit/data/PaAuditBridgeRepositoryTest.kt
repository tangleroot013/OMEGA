package com.keystone.health.audit.data

import com.keystone.health.audit.model.AppealDeadlineDto
import com.keystone.health.audit.model.AuditSupportEnvelopeDto
import com.keystone.health.audit.model.DisputeEligibilityDto
import com.keystone.health.audit.model.ReasonCodeDto
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PaAuditBridgeRepositoryTest {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    @Test
    fun dtoRoundTrip_preservesSupportItemsOneToThree() {
        val expected = AuditSupportEnvelopeDto(
            schemaVersion = 1,
            claimId = "CLM-2026-PA-0042",
            appealDeadline = AppealDeadlineDto(
                appealDeadlineIso = "2027-02-15",
                appealDaysRemaining = 52,
                windowBasis = "PLAN_EOC",
            ),
            eligibility = DisputeEligibilityDto(
                idrEligible = true,
                nsaProtected = true,
                noticeWindowDays = 30,
            ),
            reasonCodes = listOf(
                ReasonCodeDto(
                    code = "CO-45",
                    system = "CARC",
                    summary = "Charge exceeds fee schedule/maximum allowable.",
                    statuteRef = "45 CFR 149",
                ),
                ReasonCodeDto(
                    code = "N130",
                    system = "RARC",
                    summary = "Consult plan benefit documents.",
                    statuteRef = null,
                ),
            ),
        )

        val encoded = json.encodeToString(expected)
        val decoded = json.decodeFromString<AuditSupportEnvelopeDto>(encoded)

        assertEquals(expected, decoded)
    }

    @Test
    fun fetchSupportEnvelope_decodesBridgeJsonAndIgnoresExtraFields() = runTest {
        val dispatcher = StandardTestDispatcher()
        val bridgePayload = """
            {
              "schema_version": 1,
              "claim_id": "CLM-99",
              "engine_build": "pa_audit-dev",
              "appeal_deadline": {
                "appeal_deadline_iso": "2027-01-24",
                "appeal_days_remaining": 30,
                "window_basis": "PA_ACT_252"
              },
              "eligibility": {
                "idr_eligible": false,
                "nsa_protected": true,
                "notice_window_days": 14
              },
              "reason_codes": [
                {
                  "code": "PR-204",
                  "system": "CARC",
                  "summary": "This service/equipment/drug is not covered under the patient's current benefit plan."
                }
              ]
            }
        """.trimIndent()

        val repo = PaAuditBridgeRepository(
            invoker = BridgeInvoker { requestJson ->
                assertTrue(requestJson.contains("\"audit_record\""))
                bridgePayload
            },
            dispatcher = dispatcher,
            json = json,
        )

        val record = buildJsonObject {
            put("claim_id", "CLM-99")
        }

        val result = repo.fetchSupportEnvelope(record)

        assertTrue(result.isSuccess)
        val envelope = result.getOrThrow()
        assertEquals("CLM-99", envelope.claimId)
        assertEquals(30, envelope.appealDeadline.appealDaysRemaining)
        assertEquals(true, envelope.eligibility.nsaProtected)
        assertEquals(1, envelope.reasonCodes.size)
        assertEquals("PR-204", envelope.reasonCodes.first().code)
    }

    @Test
    fun fetchSupportEnvelope_returnsFailureOnMalformedJson() = runTest {
        val dispatcher = StandardTestDispatcher()
        val repo = PaAuditBridgeRepository(
            invoker = BridgeInvoker "{not-valid-json",
            dispatcher = dispatcher,
            json = json,
        )

        val result = repo.fetchSupportEnvelope(buildJsonObject { put("claim_id", "ERR-1") })

        assertTrue(result.isFailure)
    }
}
