import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.compose.compiler)
    alias(libs.plugins.ksp)
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun propOrEnv(key: String, defaultValue: String = ""): String {
    val value = localProps.getProperty(key) ?: System.getenv(key) ?: defaultValue
    return value.replace("\\", "\\\\").replace("\"", "\\\"")
}

android {
    namespace = "ai.studyflow.focusshield"
    compileSdkVersion = "android-36.1"

    defaultConfig {
        applicationId = "ai.studyflow.focusshield"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField("String", "SUPABASE_URL", "\"${propOrEnv("SUPABASE_URL")}\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"${propOrEnv("SUPABASE_ANON_KEY")}\"")
        buildConfigField(
            "String",
            "STUDYFLOW_WEB_BASE_URL",
            "\"${propOrEnv("STUDYFLOW_WEB_BASE_URL", "https://studyflow-silk-three.vercel.app")}\""
        )
    }

    val uploadStoreFileName = propOrEnv("UPLOAD_STORE_FILE", "studyflow-upload.jks")
    val uploadStoreFile = file(uploadStoreFileName)
    val uploadStorePassword = propOrEnv("UPLOAD_STORE_PASSWORD")
    val uploadKeyAlias = propOrEnv("UPLOAD_KEY_ALIAS", "studyflow-upload")
    val uploadKeyPassword = propOrEnv("UPLOAD_KEY_PASSWORD")
    val hasReleaseSigning = uploadStoreFile.exists() &&
        uploadStorePassword.isNotBlank() &&
        uploadKeyPassword.isNotBlank()

    signingConfigs {
        create("release") {
            if (hasReleaseSigning) {
                storeFile = uploadStoreFile
                storePassword = uploadStorePassword
                keyAlias = uploadKeyAlias
                keyPassword = uploadKeyPassword
                enableV1Signing = true
                enableV2Signing = true
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.kotlinx.coroutines.android)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons)
    debugImplementation(libs.androidx.compose.ui.tooling)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.androidx.security.crypto)
    implementation(libs.okhttp)

    testImplementation(libs.junit)
    testImplementation(libs.org.json.jvm)
}
