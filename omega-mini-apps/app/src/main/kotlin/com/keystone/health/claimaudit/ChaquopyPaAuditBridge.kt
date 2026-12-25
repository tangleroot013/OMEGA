package com.keystone.health.claimaudit

import com.chaquo.python.Python
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.decodeFromString

private val auditJson = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
}

class ChaquopyPaAuditBridge(
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
) {
    suspend fun evaluate(request: AuditRequestDto): AuditBundleDto = withContext(ioDispatcher) {
        val py = Python.getInstance()
        val reqStr = auditJson.encodeToString(AuditRequestDto.serializer(), request)
        val respStr = py.getModule("pa_audit.bridge")
            .callAttr("run_audit_json", reqStr)
            .toString()
        auditJson.decodeFromString(AuditBundleDto.serializer(), respStr)
    }
}