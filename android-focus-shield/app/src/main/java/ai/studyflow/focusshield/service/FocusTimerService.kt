package ai.studyflow.focusshield.service

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.MainActivity
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SessionCompletionStatus
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.shield.DndController
import ai.studyflow.focusshield.shield.GuardSnapshot
import ai.studyflow.focusshield.shield.StandardWellbeingEnforcer
import ai.studyflow.focusshield.shield.TimerMath
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

data class ActiveRuntimeState(
    val isActive: Boolean = false,
    val sessionId: String? = null,
    val subject: String = "Physics",
    val studyGoal: String = "",
    val environment: String = "Daylight Ivory",
    val plannedMinutes: Int = 25,
    val remainingSeconds: Int = 25 * 60,
    val elapsedSeconds: Int = 0,
    val progressFraction: Float = 0f,
    val dndActivated: Boolean = false,
    val appGuardActivated: Boolean = false,
    val guardRedirectsCount: Int = 0,
    val lastFinishedSession: FocusSessionEntity? = null
)

/**
 * Foreground service anchoring reliable countdown timing, Do Not Disturb
 * management, and UsageStats distraction guarding across screen locks,
 * app backgrounding, and process restoration.
 */
class FocusTimerService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var tickerJob: Job? = null
    private var restrictedPackages: Set<String> = emptySet()
    private var allowedAppsCount: Int = 0
    private var dynamicHomePackages: Set<String> = emptySet()

    private lateinit var enforcer: StandardWellbeingEnforcer
    private lateinit var dndController: DndController

    override fun onCreate() {
        super.onCreate()
        val container = (application as FocusShieldApp).container
        enforcer = StandardWellbeingEnforcer(this)
        dndController = container.dndController
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> handleStart(intent)
            ACTION_RESUME -> handleResume()
            ACTION_COMPLETE_EARLY -> finishSession(completedNaturally = false, cancelled = false)
            ACTION_CANCEL -> finishSession(completedNaturally = false, cancelled = true)
            ACTION_EMERGENCY_RESET -> performEmergencyReset()
            else -> {
                // System restarted STICKY service after OS memory kill
                handleResume()
            }
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        tickerJob?.cancel()
        enforcer.release()
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun handleStart(intent: Intent) {
        val container = (application as FocusShieldApp).container
        val prefs = container.prefs

        val sessionId = intent.getStringExtra(EXTRA_SESSION_ID) ?: UUID.randomUUID().toString()
        val subject = intent.getStringExtra(EXTRA_SUBJECT) ?: "Physics"
        val goal = intent.getStringExtra(EXTRA_GOAL).orEmpty()
        val env = intent.getStringExtra(EXTRA_ENVIRONMENT) ?: "Daylight Ivory"
        val plannedMinutes = intent.getIntExtra(EXTRA_PLANNED_MINUTES, 25).coerceIn(1, 360)
        val useDnd = intent.getBooleanExtra(EXTRA_USE_DND, true)
        val useGuard = intent.getBooleanExtra(EXTRA_USE_GUARD, true)

        val dndActive = if (useDnd) dndController.activateSessionDnd() else false
        val startWall = System.currentTimeMillis()
        val startElapsed = SystemClock.elapsedRealtime()

        prefs.saveActiveSessionSnapshot(
            sessionId = sessionId,
            subject = subject,
            goal = goal,
            environment = env,
            plannedSeconds = plannedMinutes * 60,
            startWallMs = startWall,
            startElapsedMs = startElapsed,
            dndEnabled = dndActive,
            appGuardEnabled = useGuard
        )

        startForegroundSafely(buildTimerNotification(subject, TimerMath.formatMmSs(plannedMinutes * 60), dndActive))

        serviceScope.launch {
            loadLocalAppRulesSnapshot()
            startTickerLoop()
        }
    }

    private fun handleResume() {
        val container = (application as FocusShieldApp).container
        val prefs = container.prefs
        val sessionId = prefs.activeSessionId
        if (sessionId == null) {
            dndController.restorePriorDndState()
            stopSelfSafely()
            return
        }

        val progress = TimerMath.calculateProgress(
            plannedDurationSeconds = prefs.plannedDurationSeconds,
            startWallClockMs = prefs.startWallClockMs,
            startElapsedRealtimeMs = prefs.startElapsedRealtimeMs,
            nowWallClockMs = System.currentTimeMillis(),
            nowElapsedRealtimeMs = SystemClock.elapsedRealtime()
        )

        if (progress.isFinished) {
            // Session expired while process was dead: restore and record honestly
            startForegroundSafely(buildTimerNotification(prefs.activeSubject, "00:00", prefs.dndEnabledForSession))
            finishSession(completedNaturally = true, cancelled = false)
            return
        }

        if (prefs.dndEnabledForSession) {
            dndController.activateSessionDnd()
        }

        startForegroundSafely(
            buildTimerNotification(
                prefs.activeSubject,
                TimerMath.formatMmSs(progress.remainingSeconds),
                prefs.dndEnabledForSession
            )
        )

        serviceScope.launch {
            loadLocalAppRulesSnapshot()
            startTickerLoop()
        }
    }

    private suspend fun loadLocalAppRulesSnapshot() {
        val container = (application as FocusShieldApp).container
        val apps = container.appsRepository.loadLaunchableApps()
        dynamicHomePackages = container.appsRepository.getDynamicHomePackages()
        restrictedPackages = apps.filter {
            it.status == ai.studyflow.focusshield.shield.AppCategoryStatus.RESTRICTED
        }.map { it.packageName }.toSet()
        allowedAppsCount = apps.count {
            it.status == ai.studyflow.focusshield.shield.AppCategoryStatus.ALLOWED
        }
    }

    private fun startTickerLoop() {
        tickerJob?.cancel()
        tickerJob = serviceScope.launch {
            val container = (application as FocusShieldApp).container
            val prefs = container.prefs
            val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            while (isActive && prefs.activeSessionId != null) {
                val progress = TimerMath.calculateProgress(
                    plannedDurationSeconds = prefs.plannedDurationSeconds,
                    startWallClockMs = prefs.startWallClockMs,
                    startElapsedRealtimeMs = prefs.startElapsedRealtimeMs,
                    nowWallClockMs = System.currentTimeMillis(),
                    nowElapsedRealtimeMs = SystemClock.elapsedRealtime()
                )

                val guardActive = prefs.appGuardEnabledForSession &&
                    ai.studyflow.focusshield.shield.PermissionChecker.hasUsageStatsPermission(this@FocusTimerService)

                _runtimeState.value = _runtimeState.value.copy(
                    isActive = true,
                    sessionId = prefs.activeSessionId,
                    subject = prefs.activeSubject,
                    studyGoal = prefs.activeGoal,
                    environment = prefs.activeEnvironment,
                    plannedMinutes = (prefs.plannedDurationSeconds / 60).coerceAtLeast(1),
                    remainingSeconds = progress.remainingSeconds,
                    elapsedSeconds = progress.elapsedSeconds,
                    progressFraction = progress.progressFraction,
                    dndActivated = prefs.dndEnabledForSession && dndController.isAccessGranted(),
                    appGuardActivated = guardActive,
                    guardRedirectsCount = prefs.guardRedirectCount
                )

                if (progress.isFinished) {
                    finishSession(completedNaturally = true, cancelled = false)
                    break
                }

                val formatted = TimerMath.formatMmSs(progress.remainingSeconds)
                runCatching {
                    nm.notify(
                        NOTIFICATION_ID,
                        buildTimerNotification(prefs.activeSubject, formatted, prefs.dndEnabledForSession)
                    )
                }

                // Poll UsageStats only while device screen is awake
                if (guardActive && powerManager.isInteractive) {
                    enforcer.evaluateAndEnforce(
                        snapshot = GuardSnapshot(
                            subject = prefs.activeSubject,
                            studyGoal = prefs.activeGoal,
                            remainingFormatted = formatted,
                            restrictedPackages = restrictedPackages,
                            dynamicHomePackages = dynamicHomePackages
                        ),
                        onRedirectTriggered = {
                            prefs.guardRedirectCount = prefs.guardRedirectCount + 1
                        }
                    )
                }

                delay(1_000L)
            }
        }
    }

    private fun finishSession(completedNaturally: Boolean, cancelled: Boolean) {
        tickerJob?.cancel()
        enforcer.release()

        val container = (application as FocusShieldApp).container
        val prefs = container.prefs
        val sessionId = prefs.activeSessionId ?: UUID.randomUUID().toString()
        val subject = prefs.activeSubject
        val goal = prefs.activeGoal
        val environment = prefs.activeEnvironment
        val plannedMinutes = (prefs.plannedDurationSeconds / 60).coerceAtLeast(1)
        val startWallMs = prefs.startWallClockMs.takeIf { it > 0L } ?: System.currentTimeMillis()
        val startElapsedMs = prefs.startElapsedRealtimeMs
        val dndWasActive = prefs.dndEnabledForSession
        val guardWasActive = prefs.appGuardEnabledForSession &&
            ai.studyflow.focusshield.shield.PermissionChecker.hasUsageStatsPermission(this)
        val redirectsCount = prefs.guardRedirectCount

        val progress = TimerMath.calculateProgress(
            plannedDurationSeconds = prefs.plannedDurationSeconds,
            startWallClockMs = startWallMs,
            startElapsedRealtimeMs = startElapsedMs,
            nowWallClockMs = System.currentTimeMillis(),
            nowElapsedRealtimeMs = SystemClock.elapsedRealtime()
        )

        // Always restore DND state immediately
        dndController.restorePriorDndState()
        prefs.clearActiveSessionSnapshot()

        val actualMinutes = TimerMath.computeActualMinutes(
            elapsedSeconds = progress.elapsedSeconds,
            completedNaturally = completedNaturally,
            plannedMinutes = plannedMinutes
        )

        val status = when {
            completedNaturally -> SessionCompletionStatus.COMPLETED
            cancelled && actualMinutes == 0 -> SessionCompletionStatus.CANCELLED
            cancelled -> SessionCompletionStatus.ENDED_EARLY
            else -> SessionCompletionStatus.ENDED_EARLY
        }

        val endIso = Instant.now().toString()
        val startIso = Instant.ofEpochMilli(startWallMs).toString()

        serviceScope.launch {
            if (restrictedPackages.isEmpty() && allowedAppsCount == 0) {
                loadLocalAppRulesSnapshot()
            }

            val entity = FocusSessionEntity(
                id = sessionId,
                userId = container.tokenStore.getSession()?.userId,
                subject = subject,
                studyGoal = goal,
                environment = environment,
                plannedDurationMinutes = plannedMinutes,
                actualDurationMinutes = actualMinutes,
                startTimestampIso = startIso,
                endTimestampIso = endIso,
                completionStatus = status.name,
                dndActivated = dndWasActive,
                appGuardActivated = guardWasActive,
                guardRedirectsCount = redirectsCount,
                allowedAppsCount = allowedAppsCount,
                restrictedAppsCount = restrictedPackages.size,
                syncStatus = SyncStatus.PENDING.name
            )

            val saved = container.syncRepository.saveAndSyncSession(entity)

            _runtimeState.value = ActiveRuntimeState(
                isActive = false,
                sessionId = null,
                subject = subject,
                studyGoal = goal,
                environment = environment,
                plannedMinutes = plannedMinutes,
                remainingSeconds = 0,
                elapsedSeconds = progress.elapsedSeconds,
                progressFraction = if (completedNaturally) 1f else progress.progressFraction,
                dndActivated = false,
                appGuardActivated = false,
                guardRedirectsCount = redirectsCount,
                lastFinishedSession = saved
            )

            if (completedNaturally) {
                sendCompletionAlert(subject, plannedMinutes)
                container.novaVoiceReward.celebrateCompletion(subject, plannedMinutes)
            }

            stopSelfSafely()
        }
    }

    private fun performEmergencyReset() {
        tickerJob?.cancel()
        enforcer.release()
        dndController.restorePriorDndState()
        (application as FocusShieldApp).container.prefs.clearActiveSessionSnapshot()
        _runtimeState.value = ActiveRuntimeState(isActive = false)
        stopSelfSafely()
    }

    private fun startForegroundSafely(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun stopSelfSafely() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun buildTimerNotification(subject: String, remaining: String, dndOn: Boolean): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val contentIntent = PendingIntent.getActivity(
            this,
            100,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val subtext = if (dndOn) "Do Not Disturb active · Shield On" else "Shield active"
        return NotificationCompat.Builder(this, FocusShieldApp.CHANNEL_TIMER_ID)
            .setSmallIcon(R.drawable.ic_shield_notification)
            .setContentTitle("$subject · $remaining left")
            .setContentText(subtext)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(contentIntent)
            .build()
    }

    private fun sendCompletionAlert(subject: String, minutes: Int) {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            this,
            101,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notif = NotificationCompat.Builder(this, FocusShieldApp.CHANNEL_ALERTS_ID)
            .setSmallIcon(R.drawable.ic_shield_notification)
            .setContentTitle("Focus Shield Complete")
            .setContentText("One less distraction. ${minutes}m on $subject logged.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        runCatching { nm.notify(101, notif) }
    }

    companion object {
        const val NOTIFICATION_ID = 7001
        const val ACTION_START = "ai.studyflow.focusshield.action.START"
        const val ACTION_RESUME = "ai.studyflow.focusshield.action.RESUME"
        const val ACTION_COMPLETE_EARLY = "ai.studyflow.focusshield.action.COMPLETE_EARLY"
        const val ACTION_CANCEL = "ai.studyflow.focusshield.action.CANCEL"
        const val ACTION_EMERGENCY_RESET = "ai.studyflow.focusshield.action.EMERGENCY_RESET"

        const val EXTRA_SESSION_ID = "extra_session_id"
        const val EXTRA_SUBJECT = "extra_subject"
        const val EXTRA_GOAL = "extra_goal"
        const val EXTRA_ENVIRONMENT = "extra_environment"
        const val EXTRA_PLANNED_MINUTES = "extra_planned_minutes"
        const val EXTRA_USE_DND = "extra_use_dnd"
        const val EXTRA_USE_GUARD = "extra_use_guard"

        private val _runtimeState = MutableStateFlow(ActiveRuntimeState())
        val runtimeState: StateFlow<ActiveRuntimeState> = _runtimeState.asStateFlow()

        fun clearLastFinishedSession() {
            _runtimeState.value = _runtimeState.value.copy(lastFinishedSession = null)
        }

        fun startSession(
            context: Context,
            sessionId: String,
            subject: String,
            goal: String,
            environment: String,
            plannedMinutes: Int,
            useDnd: Boolean,
            useGuard: Boolean
        ) {
            val intent = Intent(context, FocusTimerService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_SESSION_ID, sessionId)
                putExtra(EXTRA_SUBJECT, subject)
                putExtra(EXTRA_GOAL, goal)
                putExtra(EXTRA_ENVIRONMENT, environment)
                putExtra(EXTRA_PLANNED_MINUTES, plannedMinutes)
                putExtra(EXTRA_USE_DND, useDnd)
                putExtra(EXTRA_USE_GUARD, useGuard)
            }
            context.startForegroundService(intent)
        }

        fun finishEarly(context: Context) {
            val intent = Intent(context, FocusTimerService::class.java).apply {
                action = ACTION_COMPLETE_EARLY
            }
            context.startService(intent)
        }

        fun cancelSession(context: Context) {
            val intent = Intent(context, FocusTimerService::class.java).apply {
                action = ACTION_CANCEL
            }
            context.startService(intent)
        }

        fun emergencyReset(context: Context) {
            val container = (context.applicationContext as FocusShieldApp).container
            container.dndController.restorePriorDndState()
            container.prefs.clearActiveSessionSnapshot()
            _runtimeState.value = ActiveRuntimeState(isActive = false)
            val intent = Intent(context, FocusTimerService::class.java).apply {
                action = ACTION_EMERGENCY_RESET
            }
            runCatching { context.startService(intent) }
        }
    }
}
