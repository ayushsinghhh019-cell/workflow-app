package ai.studyflow.focusshield

import ai.studyflow.focusshield.shield.EssentialAppsPolicy
import ai.studyflow.focusshield.shield.StudyAppUsageMonitor
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class StudyAppUsageMonitorTest {

    @Test
    fun dedicatedCoachingAndPdfAppsQualifyForPassiveAutoTracking() {
        assertTrue(EssentialAppsPolicy.isDedicatedAutoTrackApp("xyz.penpencil.physicswala", "PW (Physics Wallah)"))
        assertTrue(EssentialAppsPolicy.isDedicatedAutoTrackApp("com.unacademyapp", "Unacademy"))
        assertTrue(EssentialAppsPolicy.isDedicatedAutoTrackApp("com.adobe.reader", "Adobe Acrobat"))
    }

    @Test
    fun generalVideoAndSocialAppsNeverQualifyForPassiveAutoTracking() {
        assertFalse(EssentialAppsPolicy.isDedicatedAutoTrackApp("com.google.android.youtube", "YouTube"))
        assertFalse(EssentialAppsPolicy.isDedicatedAutoTrackApp("com.android.chrome", "Chrome"))
        assertFalse(EssentialAppsPolicy.isDedicatedAutoTrackApp("com.instagram.android", "Instagram"))
    }

    @Test
    fun claimableMinutesRespectThresholdAndSubtractAlreadyClaimed() {
        // Under 5m threshold -> 0
        assertEquals(0, StudyAppUsageMonitor.computeClaimableMinutes(4 * 60_000L, 0))
        // 48m active, 0 claimed -> 48
        assertEquals(48, StudyAppUsageMonitor.computeClaimableMinutes(48 * 60_000L, 0))
        // 65m active, 48 claimed -> 17
        assertEquals(17, StudyAppUsageMonitor.computeClaimableMinutes(65 * 60_000L, 48))
        // 50m active, 48 claimed -> 2m diff (< 5m threshold) -> 0
        assertEquals(0, StudyAppUsageMonitor.computeClaimableMinutes(50 * 60_000L, 48))
    }
}
