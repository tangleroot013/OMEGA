package com.keystone.health.data.export

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.content.FileProvider
import java.io.Closeable
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.atomic.AtomicBoolean

data class StagedExportArtifact(
    val payloadFile: File,
    val manifestFile: File,
    val payloadUri: Uri,
    val manifestUri: Uri,
    val payloadSha256: String,
    val manifestSha256: String,
    val grantedPackages: Set<String>
)

class ExportGrantSession internal constructor(
    private val context: Context,
    val artifact: StagedExportArtifact,
    private val onClosed: (ExportGrantSession) -> Unit
) : Closeable {
    private val closed = AtomicBoolean(false)

    fun attachToIntent(intent: Intent, includeManifest: Boolean = true) {
        check(!closed.get()) { "ExportGrantSession is already closed" }
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        val clipData = ClipData.newUri(context.contentResolver, artifact.payloadFile.name, artifact.payloadUri)
        if (includeManifest) clipData.addItem(ClipData.Item(artifact.manifestUri))
        intent.clipData = clipData
    }

    fun grantReadToPackage(targetPackage: String, includeManifest: Boolean = true) {
        check(!closed.get()) { "ExportGrantSession is already closed" }
        require(targetPackage.isNotBlank()) { "targetPackage must not be blank" }
        context.grantUriPermission(targetPackage, artifact.payloadUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (includeManifest) {
            context.grantUriPermission(targetPackage, artifact.manifestUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    override fun close() {
        if (!closed.compareAndSet(false, true)) return
        revokeGrants()
        deleteQuietly(artifact.payloadFile)
        deleteQuietly(artifact.manifestFile)
        onClosed(this)
    }

    private fun revokeGrants() {
        val uris = listOf(artifact.payloadUri, artifact.manifestUri)
        for (uri in uris) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && artifact.grantedPackages.isNotEmpty()) {
                for (pkg in artifact.grantedPackages) {
                    runCatching { context.revokeUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
                }
            }
            @Suppress("DEPRECATION")
            runCatching { context.revokeUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
        }
    }

    private fun deleteQuietly(file: File) {
        runCatching { if (file.exists()) file.delete() }
    }
}

class ScopedExportGrantManager(
    private val appContext: Context,
    private val authority: String = "${appContext.packageName}.fileprovider",
    private val secureRandom: SecureRandom = SecureRandom()
) {
    private val activeSessions = LinkedHashSet<ExportGrantSession>()

    fun exportsDirectory(): File = File(appContext.cacheDir, EXPORTS_SUBDIR).apply { if (!exists()) mkdirs() }

    @Throws(IOException::class)
    fun stageAndGrant(
        baseName: String,
        extension: String,
        payloadBytes: ByteArray,
        targetPackages: Set<String>,
        extraManifestEntries: Map<String, String> = emptyMap()
    ): ExportGrantSession {
        val canonicalExportsDir = exportsDirectory().canonicalFile
        val safeBase = sanitizeBaseName(baseName)
        val safeExt = sanitizeExtension(extension)
        val nonce = randomHex(8)

        val payloadFile = resolveContainedFile(canonicalExportsDir, "${safeBase}_${nonce}.$safeExt")
        val manifestFile = resolveContainedFile(canonicalExportsDir, "${safeBase}_${nonce}.sha256")
        val stagingPayload = resolveContainedFile(canonicalExportsDir, ".tmp_p_${nonce}.part")
        val stagingManifest = resolveContainedFile(canonicalExportsDir, ".tmp_m_${nonce}.part")

        try {
            writeBytesAtomic(stagingPayload, payloadFile, payloadBytes)
            val payloadHash = sha256Hex(payloadBytes)
            val manifestLines = buildList {
                add("$payloadHash  ${payloadFile.name}")
                for ((entryName, entryHash) in extraManifestEntries.toSortedMap()) {
                    add("${entryHash.lowercase()}  ${sanitizeBaseName(entryName)}")
                }
            }.sorted()
            val manifestBytes = (manifestLines.joinToString("\n") + "\n").toByteArray(StandardCharsets.UTF_8)
            writeBytesAtomic(stagingManifest, manifestFile, manifestBytes)
            val manifestHash = sha256Hex(manifestBytes)

            val payloadUri = FileProvider.getUriForFile(appContext, authority, payloadFile)
            val manifestUri = FileProvider.getUriForFile(appContext, authority, manifestFile)
            for (pkg in targetPackages) {
                require(pkg.isNotBlank()) { "targetPackages must not contain blank entries" }
                appContext.grantUriPermission(pkg, payloadUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                appContext.grantUriPermission(pkg, manifestUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            val artifact = StagedExportArtifact(payloadFile, manifestFile, payloadUri, manifestUri, payloadHash, manifestHash, targetPackages.toSet())
            val session = ExportGrantSession(appContext, artifact) { closed -> synchronized(activeSessions) { activeSessions.remove(closed) } }
            synchronized(activeSessions) { activeSessions.add(session) }
            return session
        } catch (t: Throwable) {
            runCatching { stagingPayload.delete() }
            runCatching { stagingManifest.delete() }
            runCatching { payloadFile.delete() }
            runCatching { manifestFile.delete() }
            throw t
        }
    }

    fun closeAllSessionsAndSweepOrphans() {
        val snapshot = synchronized(activeSessions) { activeSessions.toList() }
        for (session in snapshot) session.close()
        exportsDirectory().listFiles()?.forEach { child -> runCatching { child.delete() } }
    }

    private fun resolveContainedFile(canonicalDir: File, fileName: String): File {
        require(!fileName.contains('/') && !fileName.contains('\\') && !fileName.contains('\u0000')) { "Invalid export filename: $fileName" }
        val candidate = File(canonicalDir, fileName).canonicalFile
        require(candidate.parentFile == canonicalDir) { "Path traversal escaped exports directory: $fileName" }
        return candidate
    }

    private fun writeBytesAtomic(tempFile: File, targetFile: File, bytes: ByteArray) {
        FileOutputStream(tempFile).use { out -> out.write(bytes); out.fd.sync() }
        tempFile.setReadable(true, true); tempFile.setWritable(true, true)
        if (!tempFile.renameTo(targetFile)) { tempFile.delete(); throw IOException("Failed to atomically stage export file ${targetFile.name}") }
    }

    private fun sanitizeBaseName(raw: String): String = raw.replace(Regex("[^A-Za-z0-9._-]"), "_").trim('_').ifEmpty { "audit_export" }
    private fun sanitizeExtension(raw: String): String = raw.lowercase().replace(Regex("[^a-z0-9]"), "").ifEmpty { "jsonl" }
    private fun randomHex(byteCount: Int): String { val buf = ByteArray(byteCount); secureRandom.nextBytes(buf); return buf.joinToString("") { "%02x".format(it) } }
    private fun sha256Hex(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    companion object { private const val EXPORTS_SUBDIR = "exports" }
}
