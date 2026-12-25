package com.keystone.health.audit.data

import android.content.Context
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import java.security.MessageDigest

@Serializable
data class RealWorldSourceRef(
    @SerialName("data_pond_source_id") val dataPondSourceId: String,
    val url: String,
    val publisher: String,
    @SerialName("verified_date") val verifiedDate: String,
)

@Serializable
data class RealWorldParameter(
    val value: JsonElement? = null,
    val valuesByHouseholdSize: Map<String, Int>? = null,
    val effectiveDate: String? = null,
    val source: RealWorldSourceRef,
)

@Serializable
data class RealWorldProgramParameters(
    @SerialName("dataset_id") val datasetId: String,
    val title: String,
    @SerialName("verified_date") val verifiedDate: String,
    val parameters: Map<String, RealWorldParameter>,
)

@Serializable
data class Py2027RateFiling(
    val company: String,
    @SerialName("tracking_no") val trackingNo: String,
    @SerialName("on_pennie") val onPennie: Boolean,
    @SerialName("requested_pct") val requestedPct: String,
    @SerialName("approved_pct") val approvedPct: String,
    @SerialName("market_share_2026_pct") val marketShare2026Pct: String,
    @SerialName("delta_pp") val deltaPp: String,
    val market: String,
    @SerialName("summary_pdf_url") val summaryPdfUrl: String? = null,
    @SerialName("decision_pdf_url") val decisionPdfUrl: String? = null,
)

@Serializable
data class Py2027RateFilingsDataset(
    @SerialName("dataset_id") val datasetId: String,
    @SerialName("record_count") val recordCount: Int,
    val provenance: RealWorldSourceRef,
    val filings: List<Py2027RateFiling>,
)

/** Read-only loader for bundled real-world primary-source datasets on Dispatchers.IO. */
class RealWorldDataCatalog(
    private val context: Context,
    private val assetDir: String = "real_world",
    private val json: Json = Json { ignoreUnknownKeys = true },
) {
    private fun readAsset(name: String): String =
        context.assets.open("$assetDir/$name").bufferedReader(Charsets.UTF_8).use { it.readText() }

    fun verifyManifest(): Boolean {
        val manifest = readAsset("REAL_WORLD.sha256")
        return manifest.lineSequence().all { line ->
            val parts = line.split("  ", limit = 2)
            if (parts.size != 2) return@all false
            val expected = parts[0]
            val bytes = readAsset(parts[1]).toByteArray(Charsets.UTF_8)
            val actual = MessageDigest.getInstance("SHA-256").digest(bytes)
                .joinToString("") { "%02x".format(it) }
            MessageDigest.isEqual(actual.toByteArray(), expected.toByteArray())
        }
    }

    fun loadProgramParameters(): RealWorldProgramParameters =
        json.decodeFromString(readAsset("pa_2027_program_parameters.json"))

    fun loadPy2027RateFilings(): Py2027RateFilingsDataset =
        json.decodeFromString(readAsset("pa_py2027_rate_filings.json"))
}
