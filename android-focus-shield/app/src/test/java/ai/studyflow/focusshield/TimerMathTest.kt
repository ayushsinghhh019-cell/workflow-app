package ai.studyflow.focusshield

import ai.studyflow.focusshield.shield.TimerMath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TimerMathTest {

    @Test
    fun monotonicElapsedCalculationTracksRemainingAccurately() {
        val progress = TimerMath.calculateProgress(
            plannedDurationSeconds = 25 * 60,
            startWallClockMs = 1_000_000L,
            startElapsedRealtimeMs = 50_000L,
            nowWallClockMs = 1_600_000L,
            nowElapsedRealtimeMs = 650_000L // +600 seconds elapsed
        )

        assertEquals(600, progress.elapsedSeconds)
        assertEquals(900, progress.remainingSeconds)
        assertFalse(progress.isFinished)
    }

    @Test
    fun deviceRebootFallbackUsesWallClockWhenElapsedRealtimeResets() {
        val progress = TimerMath.calculateProgress(
            plannedDurationSeconds = 30 * 60,
            startWallClockMs = 10_000_000L,
            startElapsedRealtimeMs = 900_000L,
            nowWallClockMs = 10_900_000L, // +15 minutes wall time
            nowElapsedRealtimeMs = 12_000L // Rebooted! smaller than startElapsedRealtimeMs
        )

        assertEquals(900, progress.elapsedSeconds)
        assertEquals(900, progress.remainingSeconds)
        assertFalse(progress.isFinished)
    }

    @Test
    fun completionMathNeverLogsCancelledMicroSessions() {
        assertEquals(0, TimerMath.computeActualMinutes(elapsedSeconds = 20, completedNaturally = false, plannedMinutes = 25))
        assertEquals(12, TimerMath.computeActualMinutes(elapsedSeconds = 720, completedNaturally = false, plannedMinutes = 25))
        assertEquals(45, TimerMath.computeActualMinutes(elapsedSeconds = 2700, completedNaturally = true, plannedMinutes = 45))
        assertTrue(TimerMath.formatMmSs(3661) == "01:01:01")
    }
}
