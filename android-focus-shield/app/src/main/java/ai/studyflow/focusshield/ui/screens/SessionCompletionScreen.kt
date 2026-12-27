package ai.studyflow.focusshield.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.CloudQueue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.SecondaryActionButton
import ai.studyflow.focusshield.ui.components.StatusPill
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.theme.AmberSoft
import ai.studyflow.focusshield.ui.theme.AmberWarning
import ai.studyflow.focusshield.ui.theme.EmeraldSoft
import ai.studyflow.focusshield.ui.theme.EmeraldSuccess

@Composable
fun SessionCompletionScreen(
    session: FocusSessionEntity,
    onRetrySync: () -> Unit,
    onDoneHome: () -> Unit
) {
    val context = LocalContext.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(modifier = Modifier.height(28.dp))

        Box(contentAlignment = Alignment.Center) {
            Image(
                painter = painterResource(id = R.drawable.study_flow_logo),
                contentDescription = "Study Flow AI",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(22.dp))
            )
        }

        Text(
            text = "One less distraction. One step closer to your goal.",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onBackground,
            textAlign = TextAlign.Center
        )

        Text(
            text = "Any session notification or app restrictions activated by Focus Shield have been restored cleanly.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )

        StudyCard {
            DetailItem("Subject", session.subject)
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            DetailItem("Study Goal", session.studyGoal.ifBlank { "Focused Study Block" })
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            DetailItem("Planned Duration", "${session.plannedDurationMinutes} minutes")
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            DetailItem("Actual Focus Duration", "${session.actualDurationMinutes} minutes")
            HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
            DetailItem("Completion Status", session.completionStatus)

            if (session.appGuardActivated) {
                HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = MaterialTheme.colorScheme.outline)
                DetailItem(
                    "Observed Shield Redirects",
                    "${session.guardRedirectsCount} time(s) restricted apps were paused during this session"
                )
            }
        }

        StudyCard {
            val isSynced = session.syncStatus == SyncStatus.SYNCED.name
            val isPending = session.syncStatus == SyncStatus.PENDING.name
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Study Flow AI Sync",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                StatusPill(
                    text = when {
                        isSynced -> "Synced"
                        isPending -> "Queued"
                        else -> session.syncStatus
                    },
                    backgroundColor = if (isSynced) EmeraldSoft else AmberSoft,
                    contentColor = if (isSynced) EmeraldSuccess else AmberWarning,
                    icon = if (isSynced) Icons.Rounded.CloudDone else Icons.Rounded.CloudQueue
                )
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = when {
                    isSynced -> "Logged directly into your Study Flow AI study dashboard and XP progress."
                    session.syncError != null -> "Saved safely offline: ${session.syncError}"
                    else -> "Saved safely on this device. Sign in under Settings anytime to sync."
                },
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            if (!isSynced) {
                Spacer(modifier = Modifier.height(10.dp))
                SecondaryActionButton(text = "Retry Sync Now", onClick = onRetrySync)
            }
        }

        SecondaryActionButton(
            text = "Hear Nova Celebration",
            onClick = {
                val app = context.applicationContext as? FocusShieldApp
                app?.container?.novaVoiceReward?.celebrateCompletion(
                    subject = session.subject,
                    minutes = session.actualDurationMinutes.coerceAtLeast(session.plannedDurationMinutes)
                )
            }
        )

        PrimaryActionButton(
            text = "Back to Focus Shield Home",
            onClick = onDoneHome
        )

        Spacer(modifier = Modifier.height(24.dp))
    }
}

@Composable
private fun DetailItem(label: String, value: String) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
    }
}
