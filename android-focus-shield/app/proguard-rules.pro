# Annotations & line numbers for clear crash stack traces in Play Console
-keepattributes *Annotation*,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Entry points & Android manifest components
-keep class ai.studyflow.focusshield.FocusShieldApp { *; }
-keep class ai.studyflow.focusshield.MainActivity { *; }
-keep class ai.studyflow.focusshield.service.** { *; }
-keep class ai.studyflow.focusshield.shield.ShieldInterstitialActivity { *; }

# Room entities, DAOs & generated implementations
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class * { *; }
-keep class ai.studyflow.focusshield.data.local.** { *; }

# ViewModel & AndroidX Security Crypto / Tink
-keepclassmembers class * extends androidx.lifecycle.ViewModel {
    <init>(...);
}
-keep class com.google.crypto.tink.** { *; }
-dontwarn com.google.api.client.**
-dontwarn org.joda.time.**
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**

# OkHttp & Okio
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**
-dontwarn org.bouncycastle.**
