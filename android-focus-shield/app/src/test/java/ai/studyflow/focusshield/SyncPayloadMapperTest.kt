package ai.studyflow.focusshield

import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.remote.SyncPayloadMapper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SyncPayloadMapperTest {

    @Test
    fun webAndShieldPayloadsPreserveDeterministicIdAndZeroPackageNames() {
        val entity = FocusSessionEntity(
            id = "11111111-2222-4333-8444-555555555555",
            userId = "user-uuid",
            subject = "Physics",
            studyGoal = "Complete 40 questions from Electrostatics.",
            environment = "Daylight Ivory",
            plannedDurationMinutes = 45,
            actualDurationMinutes = 45,
            startTimestampIso = "2026-12-03T10:00:00Z",
            endTimestampIso = "2026-12-03T10:45:00Z",
            completionStatus = "COMPLETED",
            dndActivated = true,
            appGuardActivated = true,
            guardRedirectsCount = 2,
            allowedAppsCount = 5,
            restrictedAppsCount = 4,
            syncStatus = "PENDING"
        )

        val webJson = SyncPayloadMapper.toWebStudySessionJson(entity, "user-uuid")
        assertEquals(entity.id, webJson.getString("id"))
        assertEquals(45, webJson.getInt("duration_minutes"))
        assertTrue(webJson.getString("session_type").startsWith("Focus Shield"))

        val shieldJson = SyncPayloadMapper.toFocusShieldSessionJson(entity, "user-uuid")
        val raw = shieldJson.toString()
        assertFalse(raw.contains("com.instagram"))
        assertEquals("COMPLETED", shieldJson.getString("completion_status"))
        assertEquals(2, shieldJson.getJSONObject("session_settings").getInt("guard_redirects_count"))
    }
}
