package com.keystone.health.claimaudit

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

fun interface AuditJsonTransport {
    fun invokeBridge(requestJson: String): String
}

class ConfigurableAuditBridge(
    private val transport: AuditJsonTransport,
    private val json: Json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    },
) {
    fun evaluate(request: AuditRequestDto): AuditBundleDto = withContext(Dispatchers.IO) {
        val reqStr = json.encodeToString(AuditRequestDto.serializer(), request)
        val respStr = transport.invokeBridge(reqStr)
        json.decodeFromString(AuditBundleDto.serializer(), respStr)
    }
}

private fun loadFixture(name: String): String {
    val stream = requireNotNull(
        javaClass.classLoader?.getResourceAsStream("fixtures/$name"),
    ) { "Missing test fixture: fixtures/$name" }
    return stream.bufferedReader().use { it.readText() }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ClaimAuditBridgeTest {

    @Test
    fun `viewmodel hydrates sol findings and preserves active evidence across refresh`() = runTest {
        val dispatcher = StandardTestDispatcher()
        val okFixture = loadFixture("audit_bundle_ok.v1.json")
        val bridge = ConfigurableAuditBridge(transport = { okFixture })

        val vm = ClaimAuditViewModel(
            bridge = object : ChaquopyPaAuditBridge(dispatcher) {
                override suspend fun evaluate(request: AuditRequestDto): AuditBundleDto =
                    bridge.evaluate(request)
            },
        )

        vm.runAudit(claimId = "CLM-2026-0001", serviceDateIso = "2025-03-10")
        val afterFirstRun = vm.uiState.value
        assertEquals(false, afterFirstRun.isLoading)
        assertNull(afterFirstRun.errorMessage)
        val firstFinding = afterFirstRun.findings.first()
        assertEquals(25000L, firstFinding.billedCents)
        assertEquals(18000L, firstFinding.allowedCents)

        vm.openEvidence(firstFinding)
        assertEquals("F-01", vm.uiState.value.activeEvidence?.id)

        vm.runAudit(claimId = "CLM-2026-0001", serviceDateIso = "2025-03-10")
        assertEquals("F-01", vm.uiState.value.activeEvidence?.id)
        assertNotNull(vm.uiState.value.sol)

        vm.dismissEvidence()
        assertNull(vm.uiState.value.activeEvidence)
    }

    @Test
    fun `viewmodel surfaces error envelope without clobbering prior findings`() = runTest {
        val dispatcher = StandardTestDispatcher()
        val okFixture = loadFixture("audit_bundle_ok.v1.json")
        val errFixture = loadFixture("audit_bundle_error.v1.json")
        var nextPayload = okFixture

        val bridge = ConfigurableAuditBridge(transport = { nextPayload })
        val vm = ClaimAuditViewModel(
            bridge = object : ChaquopyPaAuditBridge(dispatcher) {
                override suspend fun evaluate(request: AuditRequestDto): AuditBundleDto =
                    bridge.evaluate(request)
            },
        )

        vm.runAudit(claimId = "CLM-2026-0001", serviceDateIso = "2025-03-10")
        assertEquals(1, vm.uiState.value.findings.size)

        nextPayload = errFixture
        vm.runAudit(claimId = "CLM-2026-0001", serviceDateIso = "2025-03-10")

        val state = vm.uiState.value
        assertEquals(false, state.isLoading)
        assertEquals("Unsupported request schema_version", state.errorMessage)
        assertEquals(1, state.findings.size)
    }
}