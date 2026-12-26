import java.security.MessageDigest

plugins {
    id("com.android.application")
    id("com.chaquo.python")
    kotlin("android")
    kotlin("kapt")
    kotlin("plugin.serialization") version "1.9.24"
}

repositories {
    google()
    mavenCentral()
}

kapt {
    correctErrorTypes = true
    arguments {
        arg("room.schemaLocation", "$projectDir/schemas")
        arg("room.incremental", "false")
    }
}

android {
    namespace = "com.keystone.health"
    compileSdk = 35
    defaultConfig {
        ndk {
            abiFilters += listOf("arm64-v8a", "x86_64")
        }

        applicationId = "com.keystone.health"
        minSdk = 26
        targetSdk = 35
        versionCode = 11
        versionName = "1.1.0"
    }
    buildFeatures {
        compose = true
    }
    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.14"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    packaging {
        resources {
            excludes += setOf("META-INF/AL2.0", "META-INF/LGPL2.1")
        }
    }
}

chaquopy {
    defaultConfig {
        version = "3.11"
        pip {
            // Stdlib-only Python bridge: no third-party packages.
        }
    }
    sourceSets {
        get("main").srcDir("src/main/python")
    }
}

dependencies {
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.6.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    kapt("androidx.room:room-compiler:2.6.1")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.8.1")
    testImplementation("androidx.room:room-testing:2.6.1")
    testImplementation("androidx.test:core:1.6.1")
    testImplementation("org.robolectric:robolectric:4.13")
}

tasks.register<DefaultTask>("verifyGoldenFixturesManifest") {
    val repoRoot = rootProject.projectDir.toPath()
    val fixturesDir = repoRoot.resolve("tests/fixtures")
    val resourcesFixturesDir = project.projectDir.toPath().resolve("src/test/resources/fixtures")
    val manifestFile = fixturesDir.resolve("FIXTURES.sha256").toFile()

    inputs.dir(fixturesDir.toFile())
    inputs.dir(resourcesFixturesDir.toFile())

    doLast {
        require(manifestFile.isFile) { "Missing manifest: ${manifestFile.absolutePath}" }
        val lineRegex = Regex("""^([0-9a-f]{64})  ([A-Za-z0-9._-]+)$""")
        val entries = manifestFile.readLines(Charsets.UTF_8)
            .filter { it.isNotBlank() }
            .map { line ->
                val m = lineRegex.matchEntire(line)
                    ?: throw GradleException("Malformed manifest line: $line")
                m.groupValues[1] to m.groupValues[2]
            }

        val names = entries.map { it.second }
        check(names == names.sorted()) { "FIXTURES.sha256 must be sorted in byte order" }

        fun sha256Hex(file: java.io.File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(65536)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }

        val expectedMap = entries.toMap()
        listOf(fixturesDir.toFile(), resourcesFixturesDir.toFile()).forEach { dir ->
            check(dir.isDirectory) { "Missing fixtures directory: ${dir.absolutePath}" }
            val actualFiles = dir.listFiles()
                ?.filter { it.isFile && it.name != "FIXTURES.sha256" }
                ?.map { it.name }
                ?.sorted()
                ?: emptyList()
            check(actualFiles == names.sorted()) {
                "Fixture set mismatch in ${dir.path}: $actualFiles vs ${names.sorted()}"
            }
            expectedMap.forEach { (expectedHex, fileName) ->
                val target = dir.resolve(fileName)
                val actualHex = sha256Hex(target)
                check(MessageDigest.isEqual(actualHex.toByteArray(), expectedHex.toByteArray())) {
                    "SHA-256 mismatch for ${target.path}: expected $expectedHex, got $actualHex"
                }
            }
        }
    }
}

tasks.register<DefaultTask>("verifyRealWorldDataManifest") {
    val assetsDir = project.projectDir.toPath().resolve("src/main/assets/real_world")
    val pondDir = rootProject.projectDir.toPath().resolve("data-pond/real-world")
    val manifest = assetsDir.resolve("REAL_WORLD.sha256").toFile()

    inputs.dir(assetsDir.toFile())
    inputs.dir(pondDir.toFile())

    doLast {
        require(manifest.isFile) { "Missing manifest: ${manifest.absolutePath}" }
        val lineRegex = Regex("""^([0-9a-f]{64})  ([A-Za-z0-9._-]+)$""")
        val entries = manifest.readLines(Charsets.UTF_8).filter { it.isNotBlank() }.map { line ->
            val m = lineRegex.matchEntire(line) ?: throw GradleException("Malformed real-world manifest line: $line")
            m.groupValues[1] to m.groupValues[2]
        }
        val names = entries.map { it.second }
        check(names == names.sorted()) { "REAL_WORLD.sha256 must be LC_ALL=C sorted" }
        fun sha256Hex(file: java.io.File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(65536)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }
        listOf(assetsDir.toFile(), pondDir.toFile()).forEach { dir ->
            val actual = dir.listFiles()?.filter { it.isFile }?.map { it.name }?.sorted() ?: emptyList()
            check(actual == names.sorted()) { "Real-world dataset file set mismatch in ${dir.path}" }
            entries.forEach { (expected, name) ->
                val file = dir.resolve(name)
                val actualHex = sha256Hex(file)
                check(MessageDigest.isEqual(actualHex.toByteArray(), expected.toByteArray())) {
                    "SHA-256 mismatch for ${file.path}: expected $expected, got $actualHex"
                }
            }
        }
    }
}

tasks.withType<Test>().configureEach {
    dependsOn("verifyGoldenFixturesManifest")
    dependsOn("verifyRealWorldDataManifest")
}