package com.keystone.health.audit.data

import com.chaquo.python.Python
import com.keystone.health.audit.model.AuditSupportEnvelopeDto
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

fun interface BridgeInvoker {
    fun invokeSupportEnvelope(requestJson: String): String
}

class ChaquopyBridgeInvoker(
    private val moduleName: String = "pa_audit_bridge",
    private val functionName: String = "serialize_support_envelope_json",
) : BridgeInvoker {
    override fun invokeSupportEnvelope(requestJson: String): String {
        val py = Python.getInstance()
        val module = py.getModule(moduleName)
        return module.callAttr(functionName, requestJson).toString()
    }
}

sealed interface BridgeError {
    data class Serialization(val detail: String) : BridgeError
    data class Runtime(val detail: String) : BridgeError
}

class PaAuditBridgeRepository(
    private val invoker: BridgeInvoker = ChaquopyBridgeInvoker(),
    private val dispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val json: Json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    },
) {
    suspend fun fetchSupportEnvelope(
        auditRecord: JsonObject,
    ): Result<AuditSupportEnvelopeDto> = withContext(dispatcher) {
        val requestJson = buildRequestJson(auditRecord)
        val rawResponse = runCatching { invoker.invokeSupportEnvelope(requestJson) }
            .getOrElse { ex ->
                return@withContext Result.failure(
                    IllegalStateException("Chaquopy bridge invocation failed: ${ex.message}", ex),
                )
            }

        parseEnvelopeJson(rawResponse)
    }

    fun buildRequestJson(auditRecord: JsonObject): String {
        val payload: JsonElement = buildJsonObject {
            put("audit_record", auditRecord)
        }
        return json.encodeToString(payload)
    }

    fun parseEnvelopeJson(responseJson: String): Result<AuditSupportEnvelopeDto> =
        try {
            Result.success(json.decodeFromString<AuditSupportEnvelopeDto>(responseJson))
        } catch (ex: SerializationException) {
            Result.failure(
                IllegalArgumentException("Malformed pa_audit_bridge JSON envelope: ${ex.message}", ex),
            )
        }
}
