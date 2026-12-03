package ai.studyflow.focusshield.shield

import kotlin.math.max
import kotlin.math.roundToInt

data class TimerProgress(
    val elapsedSeconds: Int,
    val remainingSeconds: Int,
    val progressFraction: Float,
    val isFinished: Boolean
)

/**
 * Pure drift-resistant timer math combining monotonic elapsedRealtime with
 * wall-clock fallback across device reboots.
 */
object TimerMath {

    fun calculateProgress(
        plannedDurationSeconds: Int,
        startWallClockMs: Long,
        startElapsedRealtimeMs: Long,
        nowWallClockMs: Long,
        nowElapsedRealtimeMs: Long
    ): TimerProgress {
        val safePlanned = max(60, plannedDurationSeconds)

        // Detect device reboot: elapsedRealtime resets below startElapsedRealtimeMs
        val rawElapsedMs = if (startElapsedRealtimeMs > 0L && nowElapsedRealtimeMs >= startElapsedRealtimeMs) {
            nowElapsedRealtimeMs - startElapsedRealtimeMs
        } else if (startWallClockMs > 0L) {
            max(0L, nowWallClockMs - startWallClockMs)
        } else {
            0L
        }

        val elapsedSec = (rawElapsedMs / 1000L).toInt().coerceIn(0, safePlanned)
        val remainingSec = (safePlanned - elapsedSec).coerceAtLeast(0)
        val progress = (elapsedSec.toFloat() / safePlanned.toFloat()).coerceIn(0f, 1f)

        return TimerProgress(
            elapsedSeconds = elapsedSec,
            remainingSeconds = remainingSec,
            progressFraction = progress,
            isFinished = remainingSec == 0
        )
    }

    fun formatMmSs(totalSeconds: Int): String {
        val clamped = totalSeconds.coerceAtLeast(0)
        val hours = clamped / 3600
        val mins = (clamped % 3600) / 60
        val secs = clamped % 60
        return if (hours > 0) {
            String.format("%02d:%02d:%02d", hours, mins, secs)
        } else {
            String.format("%02d:%02d", mins, secs)
        }
    }

    /**
     * Rounds studied minutes honestly; sessions abandoned under 60 seconds
     * yield 0 logged study minutes so inflated micro-sessions are never uploaded.
     */
    fun computeActualMinutes(elapsedSeconds: Int, completedNaturally: Boolean, plannedMinutes: Int): Int {
        if (completedNaturally) return max(1, plannedMinutes)
        if (elapsedSeconds < 60) return 0
        return max(1, (elapsedSeconds / 60.0).roundToInt())
    }
}
