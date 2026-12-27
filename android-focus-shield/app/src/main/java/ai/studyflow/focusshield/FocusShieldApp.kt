package ai.studyflow.focusshield

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import ai.studyflow.focusshield.data.local.FocusShieldDatabase
import ai.studyflow.focusshield.data.prefs.SecureTokenStore
import ai.studyflow.focusshield.data.prefs.ShieldPreferences
import ai.studyflow.focusshield.data.remote.FocusSyncRepository
import ai.studyflow.focusshield.data.remote.SupabaseApiClient
import ai.studyflow.focusshield.shield.DndController
import ai.studyflow.focusshield.shield.InstalledAppsRepository
import ai.studyflow.focusshield.shield.NovaVoiceReward
import ai.studyflow.focusshield.shield.StudyAppUsageMonitor

class AppContainer(context: Context) {
    val prefs = ShieldPreferences(context)
    val tokenStore = SecureTokenStore(context)
    val database = FocusShieldDatabase.getInstance(context)
    val appRuleDao = database.appRuleDao()
    val sessionDao = database.focusSessionDao()
    val dndController = DndController(context, prefs)
    val appsRepository = InstalledAppsRepository(context, appRuleDao, prefs)
    val studyAppUsageMonitor = StudyAppUsageMonitor(context, prefs)
    val apiClient = SupabaseApiClient(tokenStore)
    val syncRepository = FocusSyncRepository(context, sessionDao, tokenStore, apiClient)
    val novaVoiceReward = NovaVoiceReward(context.applicationContext)
}

class FocusShieldApp : Application() {

    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        createNotificationChannels()

        // Crash-safe invariant: never leave DND altered if no active session is recorded
        if (container.prefs.activeSessionId == null && container.prefs.hasSavedPriorDndFilter) {
            container.dndController.restorePriorDndState()
        }
    }

    private fun createNotificationChannels() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val timerChannel = NotificationChannel(
            CHANNEL_TIMER_ID,
            getString(R.string.channel_timer_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = getString(R.string.channel_timer_desc)
            setShowBadge(false)
        }

        val alertChannel = NotificationChannel(
            CHANNEL_ALERTS_ID,
            getString(R.string.channel_alerts_name),
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = getString(R.string.channel_alerts_desc)
        }

        nm.createNotificationChannel(timerChannel)
        nm.createNotificationChannel(alertChannel)
    }

    companion object {
        const val CHANNEL_TIMER_ID = "focus_shield_timer_channel"
        const val CHANNEL_ALERTS_ID = "focus_shield_alerts_channel"
    }
}
