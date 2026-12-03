package ai.studyflow.focusshield.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.service.ActiveRuntimeState
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.InstalledAppInfo
import ai.studyflow.focusshield.shield.PermissionStatusSnapshot
import ai.studyflow.focusshield.shield.TimerMath
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.SecondaryActionButton
import ai.studyflow.focusshield.ui.components.StatusPill
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.theme.AmberSoft
import ai.studyflow.focusshield.ui.theme.AmberWarning
import ai.studyflow.focusshield.ui.theme.EmeraldSoft
import ai.studyflow.focusshield.ui.theme.EmeraldSuccess
import ai.studyflow.focusshield.ui.theme.IndigoSoft
import ai.studyflow.focusshield.ui.viewmodel.AuthUiState
import ai.studyflow.focusshield.ui.viewmodel.SessionDraft

@Composable
fun HomeScreen(
    draft: SessionDraft,
    runtimeState: ActiveRuntimeState,
    permissions: PermissionStatusSnapshot,
    apps: List<InstalledAppInfo>,
    recentSessions: List<FocusSessionEntity>,
    authState: AuthUiState,
    onStartConfigure: () -> Unit,
    onResumeActive: () -> Unit,
    onOpenApps: () -> Unit,
    onOpenPermissions: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val allowedCount = apps.count { it.status == AppCategoryStatus.ALLOWED }
    val restrictedCount = apps.count { it.status == AppCategoryStatus.RESTRICTED }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(id = R.drawable.study_flow_logo),
                        contentDescription = "Study Flow AI Logo",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(13.dp))
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = "STUDY FLOW AI · FOCUS SHIELD",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Take control of your attention.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                IconButton(onClick = onOpenSettings) {
                    Icon(
                        imageVector = Icons.Rounded.Settings,
                        contentDescription = "Focus Shield Settings",
                        tint = MaterialTheme.colorScheme.onBackground
                    )
                }
            }
        }

        if (runtimeState.isActive) {
            item {
                StudyCard(
                    containerColor = MaterialTheme.colorScheme.primary,
                    borderColor = MaterialTheme.colorScheme.primary
                ) {
                    Text(
                        text = "ACTIVE FOCUS SESSION",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.8f)
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "${runtimeState.subject} · ${TimerMath.formatMmSs(runtimeState.remainingSeconds)} left",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                    if (runtimeState.studyGoal.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = runtimeState.studyGoal,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.85f)
                        )
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                    SecondaryActionButton(
                        text = "Return to Focus Sanctuary",
                        onClick = onResumeActive
                    )
                }
            }
        }

        item {
            StudyCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "READY TO STUDY",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                    StatusPill(
                        text = if (authState.session != null) "Account Connected" else "Offline Mode",
                        backgroundColor = if (authState.session != null) EmeraldSoft else MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = if (authState.session != null) EmeraldSuccess else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                Text(
                    text = "${draft.durationMinutes} min · ${draft.subject}",
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = if (draft.studyGoal.isNotBlank()) {
                        draft.studyGoal
                    } else {
                        "Set a study goal, pick allowed apps, and quiet interruptions."
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(modifier = Modifier.height(16.dp))

                PrimaryActionButton(
                    text = "Start a Focus Session",
                    icon = Icons.Rounded.PlayArrow,
                    onClick = onStartConfigure
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                StudyCard(modifier = Modifier.weight(1f)) {
                    Icon(
                        imageVector = Icons.Rounded.Apps,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "App Rules",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "$allowedCount allowed · $restrictedCount restricted",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    SecondaryActionButton(
                        text = "Customize",
                        onClick = onOpenApps
                    )
                }

                StudyCard(modifier = Modifier.weight(1f)) {
                    Icon(
                        imageVector = Icons.Rounded.VerifiedUser,
                        contentDescription = null,
                        tint = if (permissions.fullShieldReady) EmeraldSuccess else AmberWarning,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Shield Access",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (permissions.fullShieldReady) {
                            "DND & Guard ready"
                        } else if (permissions.coreProtectionReady) {
                            "Partial ready"
                        } else {
                            "Setup needed"
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    SecondaryActionButton(
                        text = "Permissions",
                        onClick = onOpenPermissions
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Recent Focus Shield Sessions",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                StatusPill(
                    text = "${recentSessions.size} logged",
                    backgroundColor = IndigoSoft,
                    contentColor = MaterialTheme.colorScheme.primary,
                    icon = Icons.Rounded.Tune
                )
            }
        }

        if (recentSessions.isEmpty()) {
            item {
                StudyCard {
                    Text(
                        text = "No completed sessions on this device yet.",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Your completed Focus Shield sessions will appear here and sync automatically to Study Flow AI when signed in.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            items(recentSessions.take(10), key = { it.id }) { itemSession ->
                StudyCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = itemSession.subject,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onBackground
                            )
                            if (itemSession.studyGoal.isNotBlank()) {
                                Text(
                                    text = itemSession.studyGoal,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "${itemSession.actualDurationMinutes}m studied (planned ${itemSession.plannedDurationMinutes}m) · ${itemSession.completionStatus}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        val synced = itemSession.syncStatus == SyncStatus.SYNCED.name
                        StatusPill(
                            text = if (synced) "Synced" else if (itemSession.syncStatus == SyncStatus.PENDING.name) "Pending" else "Local",
                            backgroundColor = if (synced) EmeraldSoft else AmberSoft,
                            contentColor = if (synced) EmeraldSuccess else AmberWarning,
                            icon = if (synced) Icons.Rounded.CheckCircle else null
                        )
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(24.dp)) }
    }
}
