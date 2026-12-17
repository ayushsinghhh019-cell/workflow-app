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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Launch
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.BuildConfig
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.shield.PermissionChecker
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.SecondaryActionButton
import ai.studyflow.focusshield.ui.components.ShieldTopBar
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.theme.RoseDanger
import ai.studyflow.focusshield.ui.viewmodel.AuthUiState

@Composable
fun SettingsScreen(
    authState: AuthUiState,
    isBackendConfigured: Boolean,
    darkSanctuary: Boolean,
    syncMessage: String?,
    onToggleDarkSanctuary: (Boolean) -> Unit,
    onSignIn: (String, String) -> Unit,
    onSignUp: (String, String, String) -> Unit,
    onResendConfirmation: (String) -> Unit,
    onSendPasswordReset: (String) -> Unit,
    onSignOut: () -> Unit,
    onFlushSync: () -> Unit,
    onOpenPermissions: () -> Unit,
    onOpenWebOs: () -> Unit,
    onOpenPrivacyPolicy: () -> Unit,
    onEmergencyReset: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current

    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var isSignUpMode by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(modifier = Modifier.height(6.dp))
        ShieldTopBar(
            title = "Focus Shield Settings",
            subtitle = "Study Flow AI account, sync & safety controls",
            onBack = onBack
        )

        StudyCard {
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
                Text(
                    text = "STUDY FLOW AI ACCOUNT",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            Spacer(modifier = Modifier.height(8.dp))

            if (authState.session != null) {
                Text(
                    text = "Signed in as ${authState.session.email}",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Completed Focus Shield sessions sync directly to your Study Flow AI web dashboard without duplicating records.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(12.dp))
                SecondaryActionButton(
                    text = "Sync Pending Sessions Now",
                    icon = Icons.Rounded.Sync,
                    onClick = onFlushSync
                )
                Spacer(modifier = Modifier.height(8.dp))
                TextButton(onClick = onSignOut) {
                    Text("Sign Out", color = RoseDanger)
                }
            } else {
                if (!isBackendConfigured) {
                    Text(
                        text = "Backend credentials are not embedded in this build yet. Add SUPABASE_URL & SUPABASE_ANON_KEY to local.properties to enable cloud sync.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }
                if (isSignUpMode) {
                    OutlinedTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        label = { Text("Full Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Study Flow AI Email") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password (6+ chars)") },
                    singleLine = true,
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = if (showPassword) "Hide password" else "Show password"
                            )
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
                PrimaryActionButton(
                    text = if (authState.isLoading) {
                        "Connecting..."
                    } else if (isSignUpMode) {
                        "Create Study Flow AI Account"
                    } else {
                        "Sign In to Sync"
                    },
                    enabled = !authState.isLoading && email.isNotBlank() && password.length >= 6,
                    onClick = {
                        if (isSignUpMode) onSignUp(email, password, fullName)
                        else onSignIn(email, password)
                    }
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(
                        enabled = !authState.isLoading,
                        onClick = { isSignUpMode = !isSignUpMode }
                    ) {
                        Text(
                            if (isSignUpMode) "Already registered? Sign In" else "Create Account"
                        )
                    }
                    if (!isSignUpMode) {
                        TextButton(
                            enabled = !authState.isLoading && email.isNotBlank(),
                            onClick = { onSendPasswordReset(email) }
                        ) {
                            Text("Forgot Password?")
                        }
                    }
                }
                if (authState.showResendVerification) {
                    TextButton(
                        enabled = !authState.isLoading && email.isNotBlank(),
                        onClick = { onResendConfirmation(email) },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text("Resend Verification Email")
                    }
                }
                Text(
                    text = "Used Google Sign-In on the Web OS? Enter that Gmail above and tap Forgot Password? once to set a sync password here.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            if (authState.errorMessage != null) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = authState.errorMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = RoseDanger
                )
            }
            if (authState.statusMessage != null) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = authState.statusMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            if (syncMessage != null) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = syncMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }

        StudyCard {
            Text(
                text = "APPEARANCE & PERMISSIONS",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Calm Night Theme",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = "Use Slate-Indigo dark palette instead of Warm Daylight Ivory.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = darkSanctuary, onCheckedChange = onToggleDarkSanctuary)
            }

            Spacer(modifier = Modifier.height(12.dp))
            SecondaryActionButton(
                text = "Open Full Study Flow AI Web OS",
                icon = Icons.AutoMirrored.Rounded.Launch,
                onClick = onOpenWebOs
            )
            Spacer(modifier = Modifier.height(8.dp))
            SecondaryActionButton(
                text = "Manage Shield Permissions & Consent",
                onClick = onOpenPermissions
            )
            Spacer(modifier = Modifier.height(8.dp))
            SecondaryActionButton(
                text = "Open Android App Settings (Revoke / Uninstall)",
                onClick = {
                    runCatching { context.startActivity(PermissionChecker.createAppDetailsIntent(context)) }
                }
            )
        }

        StudyCard {
            Text(
                text = "RECOVERY & PRIVACY",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "If notifications ever feel stuck after a battery shutdown, tap below to restore Do Not Disturb and clear any active Focus Shield lock immediately.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(10.dp))
            Button(
                onClick = onEmergencyReset,
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                androidx.compose.material3.Icon(
                    imageVector = Icons.Rounded.Refresh,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onBackground
                )
                Spacer(modifier = Modifier.padding(4.dp))
                Text("Restore DND & Reset Active Lock", color = MaterialTheme.colorScheme.onBackground)
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = "Privacy Guarantee: Your installed app list never leaves this device. Auth tokens are stored in Android Keystore EncryptedSharedPreferences.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(10.dp))
            SecondaryActionButton(
                text = "Privacy Policy & Data Deletion",
                icon = Icons.AutoMirrored.Rounded.Launch,
                onClick = onOpenPrivacyPolicy
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Study Flow AI: Focus Shield · v${BuildConfig.VERSION_NAME} (build ${BuildConfig.VERSION_CODE})",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        Spacer(modifier = Modifier.height(24.dp))
    }
}
