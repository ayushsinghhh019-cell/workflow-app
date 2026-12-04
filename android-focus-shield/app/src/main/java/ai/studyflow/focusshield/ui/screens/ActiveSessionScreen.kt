package ai.studyflow.focusshield.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.service.ActiveRuntimeState
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.InstalledAppInfo
import ai.studyflow.focusshield.shield.TimerMath
import ai.studyflow.focusshield.ui.components.StatusPill
import ai.studyflow.focusshield.ui.theme.IndigoPrimaryHover
import ai.studyflow.focusshield.ui.theme.NightSurface0
import ai.studyflow.focusshield.ui.theme.NightText1

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ActiveSessionScreen(
    runtimeState: ActiveRuntimeState,
    apps: List<InstalledAppInfo>,
    onLaunchAllowedApp: (String) -> Unit,
    onEndSessionEarly: () -> Unit,
    onCancelSession: () -> Unit,
    onNavigateHome: () -> Unit
) {
    var showEndDialog by remember { mutableStateOf(false) }

    val allowedStudyTools = remember(apps) {
        apps.filter { it.status == AppCategoryStatus.ALLOWED }
            .sortedByDescending { it.isSuggestedStudy }
            .take(6)
    }

    val isNightEnv = runtimeState.environment == "Night Study"
    val bgColor = when (runtimeState.environment) {
        "Night Study" -> NightSurface0
        "Quiet Library" -> Color(0xFFF3EFE6)
        else -> MaterialTheme.colorScheme.background
    }
    val fgPrimary = if (isNightEnv) NightText1 else MaterialTheme.colorScheme.onBackground
    val fgMuted = if (isNightEnv) Color(0xFFA5A7BE) else MaterialTheme.colorScheme.onSurfaceVariant
    val accentColor = if (isNightEnv) Color(0xFFA5B4FC) else MaterialTheme.colorScheme.primary

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = bgColor
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 24.dp, vertical = 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top calm status strip
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(id = R.drawable.study_flow_logo),
                        contentDescription = "Study Flow AI",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(28.dp)
                            .clip(RoundedCornerShape(8.dp))
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    StatusPill(
                        text = runtimeState.environment,
                        backgroundColor = accentColor.copy(alpha = 0.12f),
                        contentColor = accentColor,
                        icon = Icons.Rounded.Shield
                    )
                }
                StatusPill(
                    text = buildString {
                        append(if (runtimeState.dndActivated) "DND On" else "Timer Active")
                        if (runtimeState.appGuardActivated) append(" · Guard On")
                    },
                    backgroundColor = accentColor.copy(alpha = 0.12f),
                    contentColor = accentColor,
                    icon = if (runtimeState.dndActivated) Icons.Rounded.NotificationsOff else null
                )
            }

            // Center focal sanctuary: subject, huge countdown, goal, calm progress
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = runtimeState.subject.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = accentColor,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = TimerMath.formatMmSs(runtimeState.remainingSeconds),
                    style = MaterialTheme.typography.displayLarge,
                    color = fgPrimary
                )
                Spacer(modifier = Modifier.height(14.dp))
                LinearProgressIndicator(
                    progress = { runtimeState.progressFraction.coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth(0.78f)
                        .height(6.dp),
                    color = accentColor,
                    trackColor = accentColor.copy(alpha = 0.15f)
                )
                Spacer(modifier = Modifier.height(16.dp))
                if (runtimeState.studyGoal.isNotBlank()) {
                    Text(
                        text = runtimeState.studyGoal,
                        style = MaterialTheme.typography.titleMedium,
                        color = fgPrimary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 12.dp)
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                }
                Text(
                    text = "${runtimeState.elapsedSeconds / 60}m completed of ${runtimeState.plannedMinutes}m planned",
                    style = MaterialTheme.typography.bodyMedium,
                    color = fgMuted
                )
            }

            // Bottom allowed applications dock + restrained Exit control
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (allowedStudyTools.isNotEmpty()) {
                    Text(
                        text = "ALLOWED STUDY TOOLS",
                        style = MaterialTheme.typography.labelSmall,
                        color = fgMuted
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        allowedStudyTools.forEach { app ->
                            AssistChip(
                                onClick = { onLaunchAllowedApp(app.packageName) },
                                label = { Text(app.label, color = fgPrimary) },
                                leadingIcon = {
                                    androidx.compose.material3.Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.OpenInNew,
                                        contentDescription = null,
                                        tint = accentColor
                                    )
                                }
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(18.dp))
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onNavigateHome,
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, fgMuted.copy(alpha = 0.35f))
                    ) {
                        Text("Home", color = fgMuted)
                    }
                    OutlinedButton(
                        onClick = { showEndDialog = true },
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, IndigoPrimaryHover.copy(alpha = 0.35f))
                    ) {
                        Text("End Session", color = fgPrimary)
                    }
                }
            }
        }
    }

    if (showEndDialog) {
        val hasLoggableMinutes = runtimeState.elapsedSeconds >= 60
        AlertDialog(
            onDismissRequest = { showEndDialog = false },
            title = { Text("Finish Focus Shield?") },
            text = {
                Text(
                    if (hasLoggableMinutes) {
                        "You have studied ${runtimeState.elapsedSeconds / 60} minutes so far. Ending restores Do Not Disturb and saves your progress."
                    } else {
                        "Less than 1 minute has elapsed. Cancelling restores Do Not Disturb cleanly without logging incomplete study time."
                    }
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showEndDialog = false
                        if (hasLoggableMinutes) onEndSessionEarly() else onCancelSession()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                ) {
                    Text(if (hasLoggableMinutes) "End & Save" else "Cancel Session")
                }
            },
            dismissButton = {
                TextButton(onClick = { showEndDialog = false }) {
                    Text("Keep Focusing")
                }
            }
        )
    }
}
