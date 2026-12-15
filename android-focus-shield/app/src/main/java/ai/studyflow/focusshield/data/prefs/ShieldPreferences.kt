package ai.studyflow.focusshield.data.prefs

import android.content.Context
import android.content.SharedPreferences

/**
 * Persists lightweight runtime session snapshots and DND restoration state
 * synchronously so sudden process death or device restart never leaves
 * the phone stuck in Do Not Disturb or loses elapsed study time.
 */
class ShieldPreferences(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences("focus_shield_runtime_prefs", Context.MODE_PRIVATE)

    var activeSessionId: String?
        get() = prefs.getString(KEY_ACTIVE_SESSION_ID, null)
        set(value) = prefs.edit().putString(KEY_ACTIVE_SESSION_ID, value).apply()

    var activeSubject: String
        get() = prefs.getString(KEY_ACTIVE_SUBJECT, "Physics") ?: "Physics"
        set(value) = prefs.edit().putString(KEY_ACTIVE_SUBJECT, value).apply()

    var activeGoal: String
        get() = prefs.getString(KEY_ACTIVE_GOAL, "") ?: ""
        set(value) = prefs.edit().putString(KEY_ACTIVE_GOAL, value).apply()

    var activeEnvironment: String
        get() = prefs.getString(KEY_ACTIVE_ENV, "Daylight Ivory") ?: "Daylight Ivory"
        set(value) = prefs.edit().putString(KEY_ACTIVE_ENV, value).apply()

    var plannedDurationSeconds: Int
        get() = prefs.getInt(KEY_PLANNED_SECONDS, 25 * 60)
        set(value) = prefs.edit().putInt(KEY_PLANNED_SECONDS, value).apply()

    var startWallClockMs: Long
        get() = prefs.getLong(KEY_START_WALL_MS, 0L)
        set(value) = prefs.edit().putLong(KEY_START_WALL_MS, value).apply()

    var startElapsedRealtimeMs: Long
        get() = prefs.getLong(KEY_START_ELAPSED_MS, 0L)
        set(value) = prefs.edit().putLong(KEY_START_ELAPSED_MS, value).apply()

    var dndEnabledForSession: Boolean
        get() = prefs.getBoolean(KEY_DND_SESSION_FLAG, false)
        set(value) = prefs.edit().putBoolean(KEY_DND_SESSION_FLAG, value).apply()

    var appGuardEnabledForSession: Boolean
        get() = prefs.getBoolean(KEY_GUARD_SESSION_FLAG, false)
        set(value) = prefs.edit().putBoolean(KEY_GUARD_SESSION_FLAG, value).apply()

    var guardRedirectCount: Int
        get() = prefs.getInt(KEY_GUARD_REDIRECTS, 0)
        set(value) = prefs.edit().putInt(KEY_GUARD_REDIRECTS, value).apply()

    // Explicit prior DND snapshot so crash recovery can always restore cleanly
    var hasSavedPriorDndFilter: Boolean
        get() = prefs.getBoolean(KEY_HAS_PRIOR_DND, false)
        set(value) = prefs.edit().putBoolean(KEY_HAS_PRIOR_DND, value).commit().let { Unit }

    var priorDndFilter: Int
        get() = prefs.getInt(KEY_PRIOR_DND_FILTER, -1)
        set(value) = prefs.edit().putInt(KEY_PRIOR_DND_FILTER, value).commit().let { Unit }

    // User default settings
    var defaultDndEnabled: Boolean
        get() = prefs.getBoolean(KEY_DEFAULT_DND, true)
        set(value) = prefs.edit().putBoolean(KEY_DEFAULT_DND, value).apply()

    var defaultAppGuardEnabled: Boolean
        get() = prefs.getBoolean(KEY_DEFAULT_GUARD, true)
        set(value) = prefs.edit().putBoolean(KEY_DEFAULT_GUARD, value).apply()

    var darkSanctuaryEnabled: Boolean
        get() = prefs.getBoolean(KEY_DARK_THEME, false)
        set(value) = prefs.edit().putBoolean(KEY_DARK_THEME, value).apply()

    var preferredEnvironment: String
        get() = prefs.getString(KEY_PREFERRED_ENV, "Daylight Ivory") ?: "Daylight Ivory"
        set(value) = prefs.edit().putString(KEY_PREFERRED_ENV, value).apply()

    var consentUsageAccessExplained: Boolean
        get() = prefs.getBoolean(KEY_CONSENT_USAGE, false)
        set(value) = prefs.edit().putBoolean(KEY_CONSENT_USAGE, value).apply()

    var consentDndExplained: Boolean
        get() = prefs.getBoolean(KEY_CONSENT_DND, false)
        set(value) = prefs.edit().putBoolean(KEY_CONSENT_DND, value).apply()

    var consentOverlayExplained: Boolean
        get() = prefs.getBoolean(KEY_CONSENT_OVERLAY, false)
        set(value) = prefs.edit().putBoolean(KEY_CONSENT_OVERLAY, value).apply()

    // Attached preferred study apps (e.g. PW, Unacademy, PDF reader) for quick launch & auto-hour claim
    var attachedStudyPackages: Set<String>
        get() = prefs.getStringSet(KEY_ATTACHED_STUDY_APPS, emptySet())?.toSet() ?: emptySet()
        set(value) = prefs.edit().putStringSet(KEY_ATTACHED_STUDY_APPS, value.toSet()).apply()

    fun getClaimedMinutesToday(packageName: String, todayDateKey: String): Int {
        return prefs.getInt("${KEY_CLAIMED_MINUTES_PREFIX}${todayDateKey}_$packageName", 0)
    }

    fun addClaimedMinutesToday(packageName: String, todayDateKey: String, deltaMinutes: Int) {
        if (deltaMinutes <= 0) return
        val current = getClaimedMinutesToday(packageName, todayDateKey)
        prefs.edit()
            .putInt("${KEY_CLAIMED_MINUTES_PREFIX}${todayDateKey}_$packageName", current + deltaMinutes)
            .apply()
    }

    fun saveActiveSessionSnapshot(
        sessionId: String,
        subject: String,
        goal: String,
        environment: String,
        plannedSeconds: Int,
        startWallMs: Long,
        startElapsedMs: Long,
        dndEnabled: Boolean,
        appGuardEnabled: Boolean
    ) {
        prefs.edit()
            .putString(KEY_ACTIVE_SESSION_ID, sessionId)
            .putString(KEY_ACTIVE_SUBJECT, subject)
            .putString(KEY_ACTIVE_GOAL, goal)
            .putString(KEY_ACTIVE_ENV, environment)
            .putInt(KEY_PLANNED_SECONDS, plannedSeconds)
            .putLong(KEY_START_WALL_MS, startWallMs)
            .putLong(KEY_START_ELAPSED_MS, startElapsedMs)
            .putBoolean(KEY_DND_SESSION_FLAG, dndEnabled)
            .putBoolean(KEY_GUARD_SESSION_FLAG, appGuardEnabled)
            .putInt(KEY_GUARD_REDIRECTS, 0)
            .commit()
    }

    fun clearActiveSessionSnapshot() {
        prefs.edit()
            .remove(KEY_ACTIVE_SESSION_ID)
            .remove(KEY_ACTIVE_SUBJECT)
            .remove(KEY_ACTIVE_GOAL)
            .remove(KEY_ACTIVE_ENV)
            .remove(KEY_PLANNED_SECONDS)
            .remove(KEY_START_WALL_MS)
            .remove(KEY_START_ELAPSED_MS)
            .remove(KEY_DND_SESSION_FLAG)
            .remove(KEY_GUARD_SESSION_FLAG)
            .remove(KEY_GUARD_REDIRECTS)
            .commit()
    }

    companion object {
        private const val KEY_ACTIVE_SESSION_ID = "active_session_id"
        private const val KEY_ACTIVE_SUBJECT = "active_subject"
        private const val KEY_ACTIVE_GOAL = "active_goal"
        private const val KEY_ACTIVE_ENV = "active_environment"
        private const val KEY_PLANNED_SECONDS = "planned_seconds"
        private const val KEY_START_WALL_MS = "start_wall_ms"
        private const val KEY_START_ELAPSED_MS = "start_elapsed_ms"
        private const val KEY_DND_SESSION_FLAG = "dnd_session_flag"
        private const val KEY_GUARD_SESSION_FLAG = "guard_session_flag"
        private const val KEY_GUARD_REDIRECTS = "guard_redirects"
        private const val KEY_HAS_PRIOR_DND = "has_prior_dnd"
        private const val KEY_PRIOR_DND_FILTER = "prior_dnd_filter"
        private const val KEY_DEFAULT_DND = "default_dnd"
        private const val KEY_DEFAULT_GUARD = "default_guard"
        private const val KEY_DARK_THEME = "dark_theme"
        private const val KEY_PREFERRED_ENV = "preferred_env"
        private const val KEY_CONSENT_USAGE = "consent_usage"
        private const val KEY_CONSENT_DND = "consent_dnd"
        private const val KEY_CONSENT_OVERLAY = "consent_overlay"
        private const val KEY_ATTACHED_STUDY_APPS = "attached_study_apps_v1"
        private const val KEY_CLAIMED_MINUTES_PREFIX = "claimed_study_mins_"
    }
}
