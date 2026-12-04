package ai.studyflow.focusshield.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.ShieldTopBar
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.viewmodel.FocusShieldViewModel
import ai.studyflow.focusshield.ui.viewmodel.SessionDraft

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SessionConfigScreen(
    draft: SessionDraft,
    onUpdateDuration: (Int) -> Unit,
    onUpdateSubject: (String) -> Unit,
    onUpdateGoal: (String) -> Unit,
    onUpdateEnvironment: (String) -> Unit,
    onUpdateUseDnd: (Boolean) -> Unit,
    onUpdateUseGuard: (Boolean) -> Unit,
    onNextSelectApps: () -> Unit,
    onSkipToConfirm: () -> Unit,
    onBack: () -> Unit
) {
    var customMinutesText by remember(draft.durationMinutes) {
        mutableStateOf(
            if (draft.durationMinutes !in FocusShieldViewModel.DURATION_PRESETS) {
                draft.durationMinutes.toString()
            } else {
                ""
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(modifier = Modifier.height(6.dp))
        ShieldTopBar(
            title = "Start Focus Session",
            subtitle = "Step 1 of 3 · Duration, subject & goal",
            onBack = onBack
        )

        StudyCard {
            Text(
                text = "SESSION DURATION",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FocusShieldViewModel.DURATION_PRESETS.forEach { preset ->
                    val selected = draft.durationMinutes == preset
                    FilterChip(
                        selected = selected,
                        onClick = {
                            customMinutesText = ""
                            onUpdateDuration(preset)
                        },
                        label = { Text("$preset min") },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primary,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    )
                }
            }
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = customMinutesText,
                onValueChange = { raw ->
                    val filtered = raw.filter { it.isDigit() }.take(3)
                    customMinutesText = filtered
                    filtered.toIntOrNull()?.let { mins ->
                        if (mins in 1..360) onUpdateDuration(mins)
                    }
                },
                label = { Text("Custom duration (minutes)") },
                placeholder = { Text("e.g. 50") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        StudyCard {
            Text(
                text = "SUBJECT",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FocusShieldViewModel.SUBJECT_OPTIONS.forEach { subj ->
                    FilterChip(
                        selected = draft.subject == subj,
                        onClick = { onUpdateSubject(subj) },
                        label = { Text(subj) },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primary,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = draft.studyGoal,
                onValueChange = onUpdateGoal,
                label = { Text("Study Goal") },
                placeholder = { Text("Complete 40 questions from Electrostatics.") },
                minLines = 2,
                maxLines = 3,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        StudyCard {
            Text(
                text = "SHIELD & ENVIRONMENT",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FocusShieldViewModel.ENVIRONMENTS.forEach { env ->
                    FilterChip(
                        selected = draft.environment == env,
                        onClick = { onUpdateEnvironment(env) },
                        label = { Text(env) },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primary,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Do Not Disturb Silencing",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = "Quiet non-urgent notifications while you study; restored automatically when finished.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = draft.enableDnd, onCheckedChange = onUpdateUseDnd)
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Distraction App Guard",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = "Redirect back to Focus Shield when a restricted app is opened.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = draft.enableAppGuard, onCheckedChange = onUpdateUseGuard)
            }
        }

        PrimaryActionButton(
            text = "Choose Allowed Applications",
            icon = Icons.AutoMirrored.Rounded.ArrowForward,
            onClick = onNextSelectApps
        )

        androidx.compose.material3.TextButton(
            onClick = onSkipToConfirm,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        ) {
            Text("Keep current app list & continue to review")
        }

        Spacer(modifier = Modifier.height(24.dp))
    }
}
