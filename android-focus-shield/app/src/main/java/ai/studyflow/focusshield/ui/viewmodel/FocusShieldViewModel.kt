package ai.studyflow.focusshield.ui.viewmodel

import android.app.Application
import android.content.Intent
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.data.local.AppRuleStatus
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SessionCompletionStatus
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.data.prefs.AuthSession
import ai.studyflow.focusshield.data.remote.ApiResult
import ai.studyflow.focusshield.service.ActiveRuntimeState
import ai.studyflow.focusshield.service.FocusTimerService
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.DetectedStudyAppUsage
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
import java.time.Instant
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
    val showResendVerification: Boolean = false,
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

    private val _detectedStudyUsages = MutableStateFlow<List<DetectedStudyAppUsage>>(emptyList())
    val detectedStudyUsages: StateFlow<List<DetectedStudyAppUsage>> = _detectedStudyUsages.asStateFlow()

    val isBackendConfigured: Boolean
        get() = container.apiClient.isConfigured

    init {
        refreshPermissions()
        refreshInstalledApps()
        restoreOrReconcileInterruptedSession()
    }

    fun refreshPermissions() {
        _permissions.value = PermissionChecker.inspect(app)
        refreshDetectedStudyUsage()
    }

    fun refreshInstalledApps() {
        viewModelScope.launch {
            _appsLoading.value = true
            val loaded = container.appsRepository.loadLaunchableApps()
            _apps.value = loaded
            _appsLoading.value = false
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(loaded)
        }
    }

    fun refreshDetectedStudyUsage() {
        val loaded = _apps.value
        if (loaded.isEmpty()) return
        viewModelScope.launch {
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(loaded)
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
            val loaded = container.appsRepository.loadLaunchableApps()
            _apps.value = loaded
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(loaded)
        }
    }

    fun toggleAttachStudyApp(appInfo: InstalledAppInfo) {
        if (appInfo.status == AppCategoryStatus.ESSENTIAL_PROTECTED) return
        viewModelScope.launch {
            val attached = container.appsRepository.toggleAttachedStudyApp(appInfo.packageName)
            if (attached && appInfo.status == AppCategoryStatus.RESTRICTED) {
                container.appsRepository.setAppStatus(appInfo.packageName, AppRuleStatus.ALLOWED)
            }
            val loaded = container.appsRepository.loadLaunchableApps()
            _apps.value = loaded
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(loaded)
        }
    }

    fun lockPhoneToStudyAppsOnly() {
        viewModelScope.launch {
            val attached = container.prefs.attachedStudyPackages
            container.appsRepository.applyStudyAppsOnlyWhitelist(_apps.value, attached)
            val loaded = container.appsRepository.loadLaunchableApps()
            _apps.value = loaded
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(loaded)
        }
    }

    fun restrictCommonDistractions() {
        viewModelScope.launch {
            container.appsRepository.restrictKnownDistractions(_apps.value)
            val loaded = container.appsRepository.loadLaunchableApps()
            _apps.value = loaded
        }
    }

    fun claimStudyAppHours(usage: DetectedStudyAppUsage) {
        if (usage.unclaimedMinutes <= 0) return
        viewModelScope.launch {
            val now = Instant.now()
            val start = now.minusSeconds(usage.unclaimedMinutes.toLong() * 60L)
            val entity = FocusSessionEntity(
                id = UUID.randomUUID().toString(),
                userId = container.tokenStore.getSession()?.userId,
                subject = _draft.value.subject,
                studyGoal = "Class session · ${usage.label}",
                environment = _draft.value.environment,
                plannedDurationMinutes = usage.unclaimedMinutes,
                actualDurationMinutes = usage.unclaimedMinutes,
                startTimestampIso = start.toString(),
                endTimestampIso = now.toString(),
                completionStatus = SessionCompletionStatus.COMPLETED.name,
                dndActivated = false,
                appGuardActivated = true,
                guardRedirectsCount = 0,
                allowedAppsCount = container.prefs.attachedStudyPackages.size.coerceAtLeast(1),
                restrictedAppsCount = _apps.value.count { it.status == AppCategoryStatus.RESTRICTED },
                syncStatus = SyncStatus.PENDING.name
            )
            container.studyAppUsageMonitor.markClaimedToday(usage.packageName, usage.unclaimedMinutes)
            val saved = container.syncRepository.saveAndSyncSession(entity)
            _syncMessage.value = if (saved.syncStatus == SyncStatus.SYNCED.name) {
                "Logged & synced ${usage.unclaimedMinutes}m from ${usage.label}."
            } else {
                "Saved ${usage.unclaimedMinutes}m from ${usage.label} locally (queued to sync)."
            }
            _detectedStudyUsages.value = container.studyAppUsageMonitor.inspectAttachedStudyApps(_apps.value)
        }
    }

    fun activateSessionAndLaunchAttached() {
        activateSession()
        val firstAttached = _apps.value.firstOrNull { it.isAttachedStudyApp && it.status == AppCategoryStatus.ALLOWED }
        if (firstAttached != null) {
            container.appsRepository.launchApp(firstAttached.packageName)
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
        val trimmedEmail = email.trim().lowercase()
        if (!trimmedEmail.contains("@")) {
            _authState.value = _authState.value.copy(errorMessage = "Enter a valid email address.", statusMessage = null)
            return
        }
        viewModelScope.launch {
            _authState.value = _authState.value.copy(
                isLoading = true,
                errorMessage = null,
                statusMessage = null,
                showResendVerification = false
            )
            when (val res = container.apiClient.signInWithPassword(trimmedEmail, password)) {
                is ApiResult.Success -> {
                    _authState.value = AuthUiState(
                        session = res.data,
                        isLoading = false,
                        statusMessage = "Signed in as ${res.data.email}"
                    )
                    flushSyncQueue()
                }
                is ApiResult.Error -> {
                    val needsVerify = res.message.contains("verification", ignoreCase = true) ||
                        res.message.contains("confirm", ignoreCase = true)
                    _authState.value = _authState.value.copy(
                        isLoading = false,
                        showResendVerification = needsVerify,
                        errorMessage = res.message
                    )
                }
            }
        }
    }

    fun signUp(email: String, password: String, fullName: String) {
        val trimmedEmail = email.trim().lowercase()
        if (!trimmedEmail.contains("@")) {
            _authState.value = _authState.value.copy(errorMessage = "Enter a valid email address.", statusMessage = null)
            return
        }
        viewModelScope.launch {
            _authState.value = _authState.value.copy(
                isLoading = true,
                errorMessage = null,
                statusMessage = null,
                showResendVerification = false
            )
            when (val res = container.apiClient.signUp(trimmedEmail, password, fullName)) {
                is ApiResult.Success -> {
                    val active = container.tokenStore.getSession()
                    _authState.value = AuthUiState(
                        session = active,
                        isLoading = false,
                        showResendVerification = active == null,
                        statusMessage = res.data
                    )
                }
                is ApiResult.Error -> {
                    _authState.value = _authState.value.copy(
                        isLoading = false,
                        showResendVerification = res.message.contains("already exists", ignoreCase = true),
                        errorMessage = res.message
                    )
                }
            }
        }
    }

    fun resendConfirmation(email: String) {
        val trimmedEmail = email.trim().lowercase()
        if (!trimmedEmail.contains("@")) {
            _authState.value = _authState.value.copy(errorMessage = "Enter your email first to resend confirmation.")
            return
        }
        viewModelScope.launch {
            _authState.value = _authState.value.copy(isLoading = true, errorMessage = null, statusMessage = null)
            when (val res = container.apiClient.resendSignupConfirmation(trimmedEmail)) {
                is ApiResult.Success -> {
                    _authState.value = _authState.value.copy(
                        isLoading = false,
                        showResendVerification = false,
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

    fun sendPasswordReset(email: String) {
        val trimmedEmail = email.trim().lowercase()
        if (!trimmedEmail.contains("@")) {
            _authState.value = _authState.value.copy(errorMessage = "Enter your email first so we can send a reset link.")
            return
        }
        viewModelScope.launch {
            _authState.value = _authState.value.copy(isLoading = true, errorMessage = null, statusMessage = null)
            when (val res = container.apiClient.resetPasswordForEmail(trimmedEmail)) {
                is ApiResult.Success -> {
                    _authState.value = _authState.value.copy(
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
            val refreshedSession = container.tokenStore.getSession()
            if (refreshedSession == null && _authState.value.session != null) {
                _authState.value = AuthUiState(
                    session = null,
                    errorMessage = "Your session expired. Please sign in again to sync."
                )
            }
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
