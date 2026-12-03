package ai.studyflow.focusshield.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class AppRuleStatus {
    ALLOWED,
    RESTRICTED
}

enum class SessionCompletionStatus {
    COMPLETED,
    ENDED_EARLY,
    CANCELLED,
    RECOVERED
}

enum class SyncStatus {
    PENDING,
    SYNCED,
    FAILED,
    LOCAL_ONLY
}

/**
 * Local-only app restriction preference. Never uploaded to remote servers
 * as a full app inventory.
 */
@Entity(tableName = "app_rules")
data class AppRuleEntity(
    @PrimaryKey val packageName: String,
    val status: String, // "ALLOWED" or "RESTRICTED"
    val updatedAtEpochMs: Long
)

/**
 * Local source of truth for Focus Shield study sessions, surviving offline periods,
 * screen locks, crashes, and device restarts.
 */
@Entity(tableName = "focus_sessions")
data class FocusSessionEntity(
    @PrimaryKey val id: String,
    val userId: String?,
    val subject: String,
    val studyGoal: String,
    val environment: String,
    val plannedDurationMinutes: Int,
    val actualDurationMinutes: Int,
    val startTimestampIso: String,
    val endTimestampIso: String,
    val completionStatus: String,
    val dndActivated: Boolean,
    val appGuardActivated: Boolean,
    val guardRedirectsCount: Int,
    val allowedAppsCount: Int,
    val restrictedAppsCount: Int,
    val syncStatus: String,
    val syncError: String? = null
)
