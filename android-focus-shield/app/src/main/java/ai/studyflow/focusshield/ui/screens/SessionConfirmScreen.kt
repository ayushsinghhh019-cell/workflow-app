package ai.studyflow.focusshield.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Launch
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.InstalledAppInfo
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
import ai.studyflow.focusshield.ui.viewmodel.SessionDraft

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SessionConfirmScreen(
    draft: SessionDraft,
    apps: List<InstalledAppInfo>,
    permissions: PermissionStatusSnapshot,
    onActivateFocusShield: () -> Unit,
    onActivateAndOpenAttached: () -> Unit,
    onOpenPermissions: () -> Unit,
    onBack: () -> Unit
) {
    val allowedApps = apps.filter { it.status == AppCategoryStatus.ALLOWED }
    val restrictedApps = apps.filter { it.status == AppCategoryStatus.RESTRICTED }
    val attachedStudyApps = allowedApps.filter { it.isAttachedStudyApp }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(modifier = Modifier.height(6.dp))
        ShieldTopBar(
            title = "Ready to Focus",
            subtitle = "Step 3 of 3 · Session overview",
            onBack = onBack
        )

        StudyCard(
            containerColor = IndigoSoft,
            borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.study_flow_logo),
                    contentDescription = "Study Flow AI",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(12.dp))
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = "Your focus session is ready. Let's make these minutes count.",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Environment: ${draft.environment}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        StudyCard {
            SummaryRow("Subject", draft.subject)
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            SummaryRow("Duration", "${draft.durationMinutes} minutes")
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            SummaryRow(
                "Study Goal",
                draft.studyGoal.ifBlank { "Deep focused study block" }
            )
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)

            val notifSummary = when {
                !draft.enableDnd -> "Off (User setting)"
                permissions.dndAccessGranted -> "Do Not Disturb will activate cleanly"
                else -> "Permission not granted (Timer still runs)"
            }
            SummaryRow("Notification Control", notifSummary)
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)

            val guardSummary = when {
                !draft.enableAppGuard -> "Off (User setting)"
                permissions.usageAccessGranted && permissions.overlayAccessGranted -> "UsageStats + Shield Overlay active"
                permissions.usageAccessGranted -> "UsageStats + Quiet Notification reminder"
                else -> "Usage Access not granted (DND / Timer only)"
            }
            SummaryRow("App Guard Mode", guardSummary)
        }

        StudyCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Allowed Applications (${allowedApps.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                StatusPill("Accessible", EmeraldSoft, EmeraldSuccess)
            }
            Spacer(modifier = Modifier.height(8.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                allowedApps.take(8).forEach { app ->
                    StatusPill(app.label, MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface)
                }
                if (allowedApps.size > 8) {
                    StatusPill("+${allowedApps.size - 8} more", EmeraldSoft, EmeraldSuccess)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Restricted Applications (${restrictedApps.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                StatusPill("Guarded", AmberSoft, AmberWarning)
            }
            Spacer(modifier = Modifier.height(8.dp))
            if (restrictedApps.isEmpty()) {
                Text(
                    text = "No restricted apps selected. You can restrict distracting apps from Application Selection anytime.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    restrictedApps.take(10).forEach { app ->
                        StatusPill(app.label, AmberSoft, AmberWarning)
                    }
                    if (restrictedApps.size > 10) {
                        StatusPill("+${restrictedApps.size - 10} more", AmberSoft, AmberWarning)
                    }
                }
            }
        }

        if (!permissions.fullShieldReady && (draft.enableDnd || draft.enableAppGuard)) {
            SecondaryActionButton(
                text = "Configure Missing Shield Permissions",
                onClick = onOpenPermissions
            )
        }

        if (attachedStudyApps.isNotEmpty()) {
            SecondaryActionButton(
                text = "ACTIVATE & OPEN ${attachedStudyApps.first().label.uppercase()}",
                icon = Icons.AutoMirrored.Rounded.Launch,
                onClick = onActivateAndOpenAttached
            )
        }

        PrimaryActionButton(
            text = "ACTIVATE FOCUS SHIELD",
            icon = Icons.Rounded.Shield,
            onClick = onActivateFocusShield
        )

        Spacer(modifier = Modifier.height(24.dp))
    }
}

@Composable
private fun SummaryRow(label: String, value: String) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
    }
}
