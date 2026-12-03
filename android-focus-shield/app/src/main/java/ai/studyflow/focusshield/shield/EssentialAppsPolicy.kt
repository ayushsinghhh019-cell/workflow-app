package ai.studyflow.focusshield.shield

/**
 * Hard safety net ensuring essential system utilities, emergency calling,
 * recovery Settings, accessibility services, and Focus Shield itself can
 * NEVER be restricted or redirected by the student or default rules.
 */
object EssentialAppsPolicy {

    const val OWN_PACKAGE = "ai.studyflow.focusshield"

    private val protectedExactPackages = setOf(
        OWN_PACKAGE,
        "android",
        "com.android.systemui",
        "com.android.settings",
        "com.android.phone",
        "com.android.server.telecom",
        "com.android.incallui",
        "com.android.dialer",
        "com.google.android.dialer",
        "com.samsung.android.dialer",
        "com.samsung.android.incallui",
        "com.android.contacts",
        "com.google.android.contacts",
        "com.android.emergency",
        "com.google.android.apps.safetyhub",
        "com.android.cellbroadcastreceiver",
        "com.google.android.cellbroadcastreceiver",
        "com.android.permissioncontroller",
        "com.google.android.permissioncontroller",
        "com.android.packageinstaller",
        "com.google.android.packageinstaller",
        "com.android.deskclock",
        "com.google.android.deskclock",
        "com.sec.android.app.clockpackage",
        "com.google.android.marvin.talkback",
        "com.google.android.apps.nexuslauncher",
        "com.sec.android.app.launcher",
        "com.miui.home",
        "com.oppo.launcher",
        "com.oneplus.launcher",
        "com.huawei.android.launcher",
        "com.android.launcher3",
        "com.android.vending"
    )

    private val protectedKeywords = listOf(
        "dialer",
        "telecom",
        "incallui",
        "emergency",
        "cellbroadcast",
        "permissioncontroller",
        "packageinstaller",
        "systemui",
        "talkback"
    )

    private val suggestedStudyKeywords = listOf(
        "calculator",
        "calc",
        "notes",
        "keep",
        "docs",
        "drive",
        "pdf",
        "acrobat",
        "reader",
        "notion",
        "obsidian",
        "anki",
        "khan",
        "coursera",
        "udemy",
        "duolingo",
        "physics",
        "dictionary",
        "translate",
        "classroom",
        "calendar",
        "studyflow",
        "workflow"
    )

    private val knownDistractionPackages = setOf(
        "com.instagram.android",
        "com.facebook.katana",
        "com.facebook.orca",
        "com.snapchat.android",
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill",
        "com.twitter.android",
        "com.reddit.frontpage",
        "com.netflix.mediaclient",
        "com.amazon.avod.thirdpartyclient",
        "in.startv.hotstar",
        "com.discord",
        "com.twitch.android.app",
        "com.supercell.clashofclans",
        "com.supercell.clashroyale",
        "com.pubg.imobile",
        "com.dts.freefireth"
    )

    fun isEssentialProtected(packageName: String, dynamicHomePackages: Set<String> = emptySet()): Boolean {
        val normalized = packageName.lowercase().trim()
        if (normalized.isEmpty()) return true
        if (normalized in protectedExactPackages || normalized in dynamicHomePackages) return true
        return protectedKeywords.any { normalized.contains(it) }
    }

    fun isSuggestedRestrictedByDefault(packageName: String): Boolean {
        val normalized = packageName.lowercase().trim()
        if (isEssentialProtected(normalized)) return false
        return normalized in knownDistractionPackages
    }

    fun isSuggestedStudyApp(packageName: String, label: String): Boolean {
        val haystack = "${packageName.lowercase()} ${label.lowercase()}"
        return suggestedStudyKeywords.any { haystack.contains(it) }
    }
}
