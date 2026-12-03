package ai.studyflow.focusshield.data.remote

import ai.studyflow.focusshield.data.local.FocusSessionEntity
import org.json.JSONObject

/**
 * Maps local FocusSessionEntity objects to Work Flow AI Supabase tables
 * cleanly and idempotently without transmitting any installed-app inventory.
 */
object SyncPayloadMapper {

    fun buildSessionTypeTag(studyGoal: String): String {
        val cleaned = studyGoal.trim()
        return if (cleaned.isNotEmpty()) {
            "Focus Shield · ${cleaned.take(60)}"
        } else {
            "Focus Shield"
        }
    }

    fun toWebStudySessionJson(session: FocusSessionEntity, userId: String): JSONObject {
        return JSONObject().apply {
            // Reusing deterministic UUID id ensures idempotent retries never duplicate sessions
            put("id", session.id)
            put("user_id", userId)
            put("subject", session.subject)
            put("duration_minutes", session.actualDurationMinutes.coerceAtLeast(1))
            put("session_type", buildSessionTypeTag(session.studyGoal))
            put("created_at", session.endTimestampIso)
        }
    }

    fun toFocusShieldSessionJson(session: FocusSessionEntity, userId: String): JSONObject {
        val settingsObj = JSONObject().apply {
            put("dnd_activated", session.dndActivated)
            put("app_guard_activated", session.appGuardActivated)
            put("guard_redirects_count", session.guardRedirectsCount)
            put("allowed_apps_count", session.allowedAppsCount)
            put("restricted_apps_count", session.restrictedAppsCount)
            put("environment", session.environment)
        }

        return JSONObject().apply {
            put("id", session.id)
            put("user_id", userId)
            put("focus_session_id", session.id)
            put("subject", session.subject)
            put("study_goal", session.studyGoal)
            put("planned_duration_minutes", session.plannedDurationMinutes)
            put("actual_duration_minutes", session.actualDurationMinutes)
            put("started_at", session.startTimestampIso)
            put("ended_at", session.endTimestampIso)
            put("completion_status", session.completionStatus)
            put("session_settings", settingsObj)
        }
    }
}
