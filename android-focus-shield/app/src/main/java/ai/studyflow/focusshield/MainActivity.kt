package ai.studyflow.focusshield

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import ai.studyflow.focusshield.ui.StudyFlowWebLauncher
import ai.studyflow.focusshield.ui.navigation.ShieldRoute
import ai.studyflow.focusshield.ui.screens.ActiveSessionScreen
import ai.studyflow.focusshield.ui.screens.AppSelectionScreen
import ai.studyflow.focusshield.ui.screens.HomeScreen
import ai.studyflow.focusshield.ui.screens.PermissionSetupScreen
import ai.studyflow.focusshield.ui.screens.SessionCompletionScreen
import ai.studyflow.focusshield.ui.screens.SessionConfigScreen
import ai.studyflow.focusshield.ui.screens.SessionConfirmScreen
import ai.studyflow.focusshield.ui.screens.SettingsScreen
import ai.studyflow.focusshield.ui.theme.FocusShieldTheme
import ai.studyflow.focusshield.ui.viewmodel.FocusShieldViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            val viewModel: FocusShieldViewModel = viewModel()
            val darkSanctuary by viewModel.darkSanctuary.collectAsStateWithLifecycle()
            val runtimeState by viewModel.runtimeState.collectAsStateWithLifecycle()
            val draft by viewModel.draft.collectAsStateWithLifecycle()
            val apps by viewModel.apps.collectAsStateWithLifecycle()
            val appsLoading by viewModel.appsLoading.collectAsStateWithLifecycle()
            val permissions by viewModel.permissions.collectAsStateWithLifecycle()
            val recentSessions by viewModel.recentSessions.collectAsStateWithLifecycle()
            val authState by viewModel.authState.collectAsStateWithLifecycle()
            val syncMessage by viewModel.syncMessage.collectAsStateWithLifecycle()
            val detectedStudyUsages by viewModel.detectedStudyUsages.collectAsStateWithLifecycle()

            LaunchedEffect(darkSanctuary) {
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.isAppearanceLightStatusBars = !darkSanctuary
                controller.isAppearanceLightNavigationBars = !darkSanctuary
            }

            val navController = rememberNavController()
            val backStackEntry by navController.currentBackStackEntryAsState()
            val currentRoute = backStackEntry?.destination?.route

            // Automatically refresh OS permission state when returning from Android Settings
            val lifecycleOwner = LocalLifecycleOwner.current
            DisposableEffect(lifecycleOwner) {
                val observer = LifecycleEventObserver { _, event ->
                    if (event == Lifecycle.Event.ON_RESUME) {
                        viewModel.refreshPermissions()
                    }
                }
                lifecycleOwner.lifecycle.addObserver(observer)
                onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
            }

            // Transition automatically to Completion when a running session ends
            LaunchedEffect(runtimeState.lastFinishedSession?.id, runtimeState.isActive) {
                val finished = runtimeState.lastFinishedSession
                if (finished != null && !runtimeState.isActive && currentRoute == ShieldRoute.ACTIVE.route) {
                    navController.navigate(ShieldRoute.COMPLETE.route) {
                        popUpTo(ShieldRoute.HOME.route)
                    }
                }
            }

            FocusShieldTheme(darkTheme = darkSanctuary) {
                Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                    NavHost(
                        navController = navController,
                        startDestination = if (runtimeState.isActive) ShieldRoute.ACTIVE.route else ShieldRoute.HOME.route,
                        modifier = Modifier.padding(innerPadding)
                    ) {
                        composable(ShieldRoute.HOME.route) {
                            HomeScreen(
                                draft = draft,
                                runtimeState = runtimeState,
                                permissions = permissions,
                                apps = apps,
                                detectedUsages = detectedStudyUsages,
                                recentSessions = recentSessions,
                                authState = authState,
                                onStartConfigure = { navController.navigate(ShieldRoute.CONFIGURE.route) },
                                onLaunchAttachedAndStart = {
                                    viewModel.activateSessionAndLaunchAttached()
                                    navController.navigate(ShieldRoute.ACTIVE.route) {
                                        popUpTo(ShieldRoute.HOME.route)
                                    }
                                },
                                onClaimStudyUsage = viewModel::claimStudyAppHours,
                                onOpenFullWebOs = { StudyFlowWebLauncher.openWebApp(this@MainActivity) },
                                onResumeActive = { navController.navigate(ShieldRoute.ACTIVE.route) },
                                onOpenApps = { navController.navigate(ShieldRoute.APPS.route) },
                                onOpenPermissions = { navController.navigate(ShieldRoute.PERMISSIONS.route) },
                                onOpenSettings = { navController.navigate(ShieldRoute.SETTINGS.route) }
                            )
                        }

                        composable(ShieldRoute.CONFIGURE.route) {
                            SessionConfigScreen(
                                draft = draft,
                                onUpdateDuration = viewModel::updateDuration,
                                onUpdateSubject = viewModel::updateSubject,
                                onUpdateGoal = viewModel::updateGoal,
                                onUpdateEnvironment = viewModel::updateEnvironment,
                                onUpdateUseDnd = viewModel::updateUseDnd,
                                onUpdateUseGuard = viewModel::updateUseAppGuard,
                                onNextSelectApps = { navController.navigate(ShieldRoute.APPS.route) },
                                onSkipToConfirm = { navController.navigate(ShieldRoute.CONFIRM.route) },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(ShieldRoute.APPS.route) {
                            AppSelectionScreen(
                                apps = apps,
                                loading = appsLoading,
                                onToggleApp = viewModel::toggleAppRule,
                                onToggleAttachStudyApp = viewModel::toggleAttachStudyApp,
                                onLockStudyAppsOnly = viewModel::lockPhoneToStudyAppsOnly,
                                onRestrictSocialAndGames = viewModel::restrictCommonDistractions,
                                onContinueToPermissions = { navController.navigate(ShieldRoute.PERMISSIONS.route) },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(ShieldRoute.PERMISSIONS.route) {
                            PermissionSetupScreen(
                                permissions = permissions,
                                onRefreshPermissions = viewModel::refreshPermissions,
                                onContinueToConfirm = { navController.navigate(ShieldRoute.CONFIRM.route) },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(ShieldRoute.CONFIRM.route) {
                            SessionConfirmScreen(
                                draft = draft,
                                apps = apps,
                                permissions = permissions,
                                onActivateFocusShield = {
                                    viewModel.activateSession()
                                    navController.navigate(ShieldRoute.ACTIVE.route) {
                                        popUpTo(ShieldRoute.HOME.route)
                                    }
                                },
                                onActivateAndOpenAttached = {
                                    viewModel.activateSessionAndLaunchAttached()
                                    navController.navigate(ShieldRoute.ACTIVE.route) {
                                        popUpTo(ShieldRoute.HOME.route)
                                    }
                                },
                                onOpenPermissions = { navController.navigate(ShieldRoute.PERMISSIONS.route) },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(ShieldRoute.ACTIVE.route) {
                            ActiveSessionScreen(
                                runtimeState = runtimeState,
                                apps = apps,
                                onLaunchAllowedApp = { pkg -> viewModel.launchAllowedApp(pkg) },
                                onEndSessionEarly = { viewModel.endSessionEarly() },
                                onCancelSession = {
                                    viewModel.cancelSession()
                                    navController.navigate(ShieldRoute.HOME.route) {
                                        popUpTo(ShieldRoute.HOME.route) { inclusive = true }
                                    }
                                },
                                onNavigateHome = {
                                    navController.navigate(ShieldRoute.HOME.route) {
                                        popUpTo(ShieldRoute.HOME.route) { inclusive = true }
                                    }
                                }
                            )
                        }

                        composable(ShieldRoute.COMPLETE.route) {
                            val finished = runtimeState.lastFinishedSession ?: recentSessions.firstOrNull()
                            if (finished != null) {
                                SessionCompletionScreen(
                                    session = finished,
                                    onRetrySync = { viewModel.flushSyncQueue() },
                                    onDoneHome = {
                                        viewModel.clearCompletionState()
                                        navController.navigate(ShieldRoute.HOME.route) {
                                            popUpTo(ShieldRoute.HOME.route) { inclusive = true }
                                        }
                                    }
                                )
                            } else {
                                HomeScreen(
                                    draft = draft,
                                    runtimeState = runtimeState,
                                    permissions = permissions,
                                    apps = apps,
                                    detectedUsages = detectedStudyUsages,
                                    recentSessions = recentSessions,
                                    authState = authState,
                                    onStartConfigure = { navController.navigate(ShieldRoute.CONFIGURE.route) },
                                    onLaunchAttachedAndStart = {
                                        viewModel.activateSessionAndLaunchAttached()
                                        navController.navigate(ShieldRoute.ACTIVE.route) {
                                            popUpTo(ShieldRoute.HOME.route)
                                        }
                                    },
                                    onClaimStudyUsage = viewModel::claimStudyAppHours,
                                    onOpenFullWebOs = { StudyFlowWebLauncher.openWebApp(this@MainActivity) },
                                    onResumeActive = { navController.navigate(ShieldRoute.ACTIVE.route) },
                                    onOpenApps = { navController.navigate(ShieldRoute.APPS.route) },
                                    onOpenPermissions = { navController.navigate(ShieldRoute.PERMISSIONS.route) },
                                    onOpenSettings = { navController.navigate(ShieldRoute.SETTINGS.route) }
                                )
                            }
                        }

                        composable(ShieldRoute.SETTINGS.route) {
                            SettingsScreen(
                                authState = authState,
                                isBackendConfigured = viewModel.isBackendConfigured,
                                darkSanctuary = darkSanctuary,
                                syncMessage = syncMessage,
                                onToggleDarkSanctuary = viewModel::toggleDarkSanctuary,
                                onSignIn = viewModel::signIn,
                                onSignUp = viewModel::signUp,
                                onResendConfirmation = viewModel::resendConfirmation,
                                onSendPasswordReset = viewModel::sendPasswordReset,
                                onSignOut = viewModel::signOut,
                                onFlushSync = viewModel::flushSyncQueue,
                                onOpenPermissions = { navController.navigate(ShieldRoute.PERMISSIONS.route) },
                                onOpenWebOs = { StudyFlowWebLauncher.openWebApp(this@MainActivity) },
                                onOpenPrivacyPolicy = { StudyFlowWebLauncher.openWebApp(this@MainActivity, "privacy") },
                                onEmergencyReset = viewModel::emergencyResetRestrictions,
                                onBack = {
                                    viewModel.clearSyncMessage()
                                    navController.popBackStack()
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}
