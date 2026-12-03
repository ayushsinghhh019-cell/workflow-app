package ai.studyflow.focusshield.ui.viewmodel

import android.app.Application
import android.content.Intent
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.data.local.AppRuleStatus
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.prefs.AuthSession
import ai.studyflow.focusshield.data.remote.ApiResult
import ai.studyflow.focusshield.service.ActiveRuntimeState
import ai.studyflow.focusshield.service.FocusTimerService
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.InstalledAppInfo
import ai.studyflow.focusshield.shield.PermissionChecker
import ai.studyflow.focusshield.shield.PermissionStatusSnapshot
import ai.studyflow.focusshield.shield.TimerMath
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

data class SessionDraft(
    val durationMinutes: Int = 25,
    val subject: String = "Physics",
    val studyGoal: String = "",
    val environment: String = "Daylight Ivory",
    val enableDnd: Boolean = true,
    val enableAppGuard: Boolean = true
)

data class AuthUiState(
    val session: AuthSession? = null,
    val isLoading: Boolean = false,
    val statusMessage: String? = null,
    val errorMessage: String? = null
)

class FocusShieldViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as FocusShieldApp
    private val container = app.container

    val runtimeState: StateFlow<ActiveRuntimeState> = FocusTimerService.runtimeState

    val recentSessions: StateFlow<List<FocusSessionEntity>> =
        container.sessionDao.observeRecentSessions()
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _draft = MutableStateFlow(
        SessionDraft(
            environment = container.prefs.preferredEnvironment,
            enableDnd = container.prefs.defaultDndEnabled,
            enableAppGuard = container.prefs.defaultAppGuardEnabled
        )
    )
    val draft: StateFlow<SessionDraft> = _draft.asStateFlow()

    private val _apps = MutableStateFlow<List<InstalledAppInfo>>(emptyList())
    val apps: StateFlow<List<InstalledAppInfo>> = _apps.asStateFlow()

    private val _appsLoading = MutableStateFlow(false)
    val appsLoading: StateFlow<Boolean> = _appsLoading.asStateFlow()

    private val _permissions = MutableStateFlow(PermissionChecker.inspect(app))
    val permissions: StateFlow<PermissionStatusSnapshot> = _permissions.asStateFlow()

    private val _authState = MutableStateFlow(AuthUiState(session = container.tokenStore.getSession()))
    val authState: StateFlow<AuthUiState> = _authState.asStateFlow()

    private val _darkSanctuary = MutableStateFlow(container.prefs.darkSanctuaryEnabled)
    val darkSanctuary: StateFlow<Boolean> = _darkSanctuary.asStateFlow()

    private val _syncMessage = MutableStateFlow<String?>(null)
    val syncMessage: StateFlow<String?> = _syncMessage.asStateFlow()

    val isBackendConfigured: Boolean
        get() = container.apiClient.isConfigured

    init {
        refreshPermissions()
        refreshInstalledApps()
        restoreOrReconcileInterruptedSession()
    }

    fun refreshPermissions() {
        _permissions.value = PermissionChecker.inspect(app)
    }

    fun refreshInstalledApps() {
        viewModelScope.launch {
            _appsLoading.value = true
            _apps.value = container.appsRepository.loadLaunchableApps()
            _appsLoading.value = false
        }
    }

    fun toggleAppRule(appInfo: InstalledAppInfo) {
        if (appInfo.status == AppCategoryStatus.ESSENTIAL_PROTECTED) return
        val nextStatus = if (appInfo.status == AppCategoryStatus.RESTRICTED) {
            AppRuleStatus.ALLOWED
        } else {
            AppRuleStatus.RESTRICTED
        }
        viewModelScope.launch {
            container.appsRepository.setAppStatus(appInfo.packageName, nextStatus)
            _apps.value = container.appsRepository.loadLaunchableApps()
        }
    }

    fun restrictCommonDistractions() {
        viewModelScope.launch {
            container.appsRepository.restrictKnownDistractions(_apps.value)
            _apps.value = container.appsRepository.loadLaunchableApps()
        }
    }

    fun updateDuration(minutes: Int) {
        _draft.value = _draft.value.copy(durationMinutes = minutes.coerceIn(1, 360))
    }

    fun updateSubject(subject: String) {
        _draft.value = _draft.value.copy(subject = subject)
    }

    fun updateGoal(goal: String) {
        _draft.value = _draft.value.copy(studyGoal = goal)
    }

    fun updateEnvironment(env: String) {
        container.prefs.preferredEnvironment = env
        _draft.value = _draft.value.copy(environment = env)
    }

    fun updateUseDnd(enabled: Boolean) {
        container.prefs.defaultDndEnabled = enabled
        _draft.value = _draft.value.copy(enableDnd = enabled)
    }

    fun updateUseAppGuard(enabled: Boolean) {
        container.prefs.defaultAppGuardEnabled = enabled
        _draft.value = _draft.value.copy(enableAppGuard = enabled)
    }

    fun toggleDarkSanctuary(enabled: Boolean) {
        container.prefs.darkSanctuaryEnabled = enabled
        _darkSanctuary.value = enabled
    }

    fun activateSession() {
        val current = _draft.value
        FocusTimerService.clearLastFinishedSession()
        FocusTimerService.startSession(
            context = app,
            sessionId = UUID.randomUUID().toString(),
            subject = current.subject,
            goal = current.studyGoal.trim(),
            environment = current.environment,
            plannedMinutes = current.durationMinutes,
            useDnd = current.enableDnd,
            useGuard = current.enableAppGuard
        )
    }

    fun endSessionEarly() {
        FocusTimerService.finishEarly(app)
    }

    fun cancelSession() {
        FocusTimerService.cancelSession(app)
    }

    fun clearCompletionState() {
        FocusTimerService.clearLastFinishedSession()
    }

    fun launchAllowedApp(packageName: String): Boolean {
        return container.appsRepository.launchApp(packageName)
    }

    fun emergencyResetRestrictions() {
        FocusTimerService.emergencyReset(app)
        refreshPermissions()
        _syncMessage.value = "Restored notification policy and cleared active lock."
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            _authState.value = _authState.value.copy(isLoading = true, errorMessage = null, statusMessage = null)
            when (val res = container.apiClient.signInWithPassword(email, password)) {
                is ApiResult.Success -> {
                    _authState.value = AuthUiState(
                        session = res.data,
                        isLoading = false,
                        statusMessage = "Signed in as ${res.data.email}"
                    )
                    flushSyncQueue()
                }
                is ApiResult.Error -> {
                    _authState.value = _authState.value.copy(
                        isLoading = false,
                        errorMessage = res.message
                    )
                }
            }
        }
    }

    fun signUp(email: String, password: String, fullName: String) {
        viewModelScope.launch {
            _authState.value = _authState.value.copy(isLoading = true, errorMessage = null, statusMessage = null)
            when (val res = container.apiClient.signUp(email, password, fullName)) {
                is ApiResult.Success -> {
                    _authState.value = AuthUiState(
                        session = container.tokenStore.getSession(),
                        isLoading = false,
                        statusMessage = res.data
                    )
                }
                is ApiResult.Error -> {
                    _authState.value = _authState.value.copy(
                        isLoading = false,
                        errorMessage = res.message
                    )
                }
            }
        }
    }

    fun signOut() {
        container.tokenStore.clearSession()
        _authState.value = AuthUiState(session = null, statusMessage = "Signed out safely.")
    }

    fun flushSyncQueue() {
        viewModelScope.launch {
            val count = container.syncRepository.flushPendingQueue()
            _syncMessage.value = if (count > 0) {
                "Synced $count pending Focus Shield session(s) to Work Flow AI."
            } else {
                "All sessions are up to date."
            }
        }
    }

    fun clearSyncMessage() {
        _syncMessage.value = null
    }

    /**
     * When reopening the app after process death, ensures FocusTimerService
     * resumes an unfinished session OR completes/restores an expired one.
     */
    private fun restoreOrReconcileInterruptedSession() {
        val prefs = container.prefs
        val activeId = prefs.activeSessionId
        if (activeId != null && !runtimeState.value.isActive) {
            val progress = TimerMath.calculateProgress(
                plannedDurationSeconds = prefs.plannedDurationSeconds,
                startWallClockMs = prefs.startWallClockMs,
                startElapsedRealtimeMs = prefs.startElapsedRealtimeMs,
                nowWallClockMs = System.currentTimeMillis(),
                nowElapsedRealtimeMs = android.os.SystemClock.elapsedRealtime()
            )
            val resumeIntent = Intent(app, FocusTimerService::class.java).apply {
                action = if (progress.isFinished) FocusTimerService.ACTION_RESUME else FocusTimerService.ACTION_RESUME
            }
            runCatching { app.startForegroundService(resumeIntent) }
        }
    }

    companion object {
        val SUBJECT_OPTIONS = listOf(
            "Physics",
            "Chemistry",
            "Mathematics",
            "Biology",
            "English",
            "Computer Science",
            "Other"
        )

        val DURATION_PRESETS = listOf(25, 30, 45, 60, 90, 120)

        val ENVIRONMENTS = listOf(
            "Daylight Ivory",
            "Quiet Library",
            "Night Study"
        )
    }
}
