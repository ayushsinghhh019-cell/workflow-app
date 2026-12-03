package ai.studyflow.focusshield.ui.screens

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.shield.PermissionChecker
import ai.studyflow.focusshield.shield.PermissionStatusSnapshot
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.SecondaryActionButton
import ai.studyflow.focusshield.ui.components.ShieldTopBar
import ai.studyflow.focusshield.ui.components.StatusPill
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.theme.AmberSoft
import ai.studyflow.focusshield.ui.theme.AmberWarning
import ai.studyflow.focusshield.ui.theme.EmeraldSoft
import ai.studyflow.focusshield.ui.theme.EmeraldSuccess
import ai.studyflow.focusshield.ui.theme.IndigoSoft

@Composable
fun PermissionSetupScreen(
    permissions: PermissionStatusSnapshot,
    onRefreshPermissions: () -> Unit,
    onContinueToConfirm: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current

    val notifLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        onRefreshPermissions()
    }

    var consentDnd by remember { mutableStateOf(permissions.dndAccessGranted) }
    var consentUsage by remember { mutableStateOf(permissions.usageAccessGranted) }
    var consentOverlay by remember { mutableStateOf(permissions.overlayAccessGranted) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Spacer(modifier = Modifier.height(6.dp))
        ShieldTopBar(
            title = "Permission Setup",
            subtitle = "Explicit consent & clear Android disclosures",
            onBack = onBack
        )

        StudyCard(
            containerColor = IndigoSoft,
            borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                androidx.compose.material3.Icon(
                    imageVector = Icons.Rounded.Shield,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary
                )
                Spacer(modifier = Modifier.padding(4.dp))
                Text(
                    text = "Privacy-First Permissions",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Focus Shield uses standard, Play-compliant Android permissions and works gracefully even if you skip optional controls. We intentionally do NOT request AccessibilityService or NotificationListener access, so private messages and screen content are never read.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        PermissionDisclosureCard(
            title = "1. Do Not Disturb Access",
            granted = permissions.dndAccessGranted,
            whyRequired = "Silences distracting calls and notification chimes only while a Focus Shield session is active.",
            whatAccessed = "Notification interruption filter state (captured before starting so your original setting is restored automatically afterward).",
            consentChecked = consentDnd || permissions.dndAccessGranted,
            onConsentChange = { consentDnd = it },
            actionEnabled = consentDnd || permissions.dndAccessGranted,
            grantLabel = "Open Do Not Disturb Settings",
            revokeLabel = "Manage or Revoke DND Access",
            onOpenSettings = {
                runCatching { context.startActivity(PermissionChecker.createDndSettingsIntent()) }
            }
        )

        PermissionDisclosureCard(
            title = "2. Usage Access (App Guard)",
            granted = permissions.usageAccessGranted,
            whyRequired = "Observes when an app you marked Restricted comes to the foreground during an active study session.",
            whatAccessed = "Foreground package transition events only during active sessions. App lists stay strictly on your device and are never uploaded.",
            consentChecked = consentUsage || permissions.usageAccessGranted,
            onConsentChange = { consentUsage = it },
            actionEnabled = consentUsage || permissions.usageAccessGranted,
            grantLabel = "Open Usage Access Settings",
            revokeLabel = "Manage or Revoke Usage Access",
            onOpenSettings = {
                runCatching {
                    context.startActivity(PermissionChecker.createUsageAccessSettingsIntent(context))
                }.onFailure {
                    runCatching { context.startActivity(PermissionChecker.createUsageAccessFallbackIntent()) }
                }
            }
        )

        PermissionDisclosureCard(
            title = "3. Shield Reminder Overlay (Optional)",
            granted = permissions.overlayAccessGranted,
            whyRequired = "Displays the calm 'Take a breath' study reminder screen when you open a restricted app during a session.",
            whatAccessed = "Does not read your screen. Without this permission, Focus Shield falls back smoothly to a quiet heads-up reminder notification.",
            consentChecked = consentOverlay || permissions.overlayAccessGranted,
            onConsentChange = { consentOverlay = it },
            actionEnabled = consentOverlay || permissions.overlayAccessGranted,
            grantLabel = "Allow Display Over Other Apps",
            revokeLabel = "Manage or Revoke Overlay",
            onOpenSettings = {
                runCatching { context.startActivity(PermissionChecker.createOverlaySettingsIntent(context)) }
            }
        )

        StudyCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "4. Timer & Battery Reliability",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                StatusPill(
                    text = if (permissions.postNotificationsGranted) "Ready" else "Needed",
                    backgroundColor = if (permissions.postNotificationsGranted) EmeraldSoft else AmberSoft,
                    contentColor = if (permissions.postNotificationsGranted) EmeraldSuccess else AmberWarning
                )
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Keeps the foreground countdown notification visible and prevents OEM battery savers from stopping your timer when the screen locks.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(10.dp))
            if (!permissions.postNotificationsGranted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                SecondaryActionButton(
                    text = "Allow Timer Notifications",
                    onClick = { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                )
                Spacer(modifier = Modifier.height(8.dp))
            }
            SecondaryActionButton(
                text = if (permissions.ignoringBatteryOptimizations) {
                    "Battery Unrestricted (Manage)"
                } else {
                    "Check Battery Optimization Settings"
                },
                onClick = {
                    runCatching {
                        context.startActivity(PermissionChecker.createBatteryOptimizationSettingsIntent())
                    }.onFailure {
                        runCatching { context.startActivity(PermissionChecker.createAppDetailsIntent(context)) }
                    }
                }
            )
        }

        PrimaryActionButton(
            text = if (permissions.coreProtectionReady) {
                "Review & Activate Session"
            } else {
                "Continue with Timer-Only Mode"
            },
            onClick = onContinueToConfirm
        )

        Spacer(modifier = Modifier.height(24.dp))
    }
}

@Composable
private fun PermissionDisclosureCard(
    title: String,
    granted: Boolean,
    whyRequired: String,
    whatAccessed: String,
    consentChecked: Boolean,
    onConsentChange: (Boolean) -> Unit,
    actionEnabled: Boolean,
    grantLabel: String,
    revokeLabel: String,
    onOpenSettings: () -> Unit
) {
    StudyCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.weight(1f)
            )
            StatusPill(
                text = if (granted) "Granted" else "Optional / Not Set",
                backgroundColor = if (granted) EmeraldSoft else AmberSoft,
                contentColor = if (granted) EmeraldSuccess else AmberWarning,
                icon = if (granted) Icons.Rounded.CheckCircle else Icons.Rounded.Info
            )
        }

        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = "Why: $whyRequired",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Data accessed: $whatAccessed",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        if (!granted) {
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Checkbox(
                    checked = consentChecked,
                    onCheckedChange = onConsentChange
                )
                Text(
                    text = "I understand and wish to configure this permission.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
        SecondaryActionButton(
            text = if (granted) revokeLabel else grantLabel,
            onClick = { if (actionEnabled) onOpenSettings() }
        )
    }
}
