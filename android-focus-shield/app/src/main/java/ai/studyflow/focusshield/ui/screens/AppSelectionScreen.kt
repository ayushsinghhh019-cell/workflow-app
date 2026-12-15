package ai.studyflow.focusshield.ui.screens

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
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
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.unit.dp
import ai.studyflow.focusshield.shield.AppCategoryStatus
import ai.studyflow.focusshield.shield.InstalledAppInfo
import ai.studyflow.focusshield.ui.components.PrimaryActionButton
import ai.studyflow.focusshield.ui.components.ShieldTopBar
import ai.studyflow.focusshield.ui.components.StatusPill
import ai.studyflow.focusshield.ui.components.StudyCard
import ai.studyflow.focusshield.ui.theme.AmberSoft
import ai.studyflow.focusshield.ui.theme.AmberWarning
import ai.studyflow.focusshield.ui.theme.EmeraldSoft
import ai.studyflow.focusshield.ui.theme.EmeraldSuccess
import ai.studyflow.focusshield.ui.theme.IndigoSoft

@Composable
fun AppSelectionScreen(
    apps: List<InstalledAppInfo>,
    loading: Boolean,
    onToggleApp: (InstalledAppInfo) -> Unit,
    onToggleAttachStudyApp: (InstalledAppInfo) -> Unit,
    onLockStudyAppsOnly: () -> Unit,
    onRestrictSocialAndGames: () -> Unit,
    onContinueToPermissions: () -> Unit,
    onBack: () -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }

    val filtered = remember(apps, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) apps
        else apps.filter {
            it.label.lowercase().contains(q) || it.packageName.lowercase().contains(q)
        }
    }

    val allowedCount = apps.count { it.status == AppCategoryStatus.ALLOWED }
    val restrictedCount = apps.count { it.status == AppCategoryStatus.RESTRICTED }
    val essentialCount = apps.count { it.status == AppCategoryStatus.ESSENTIAL_PROTECTED }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp)
    ) {
        Spacer(modifier = Modifier.height(6.dp))
        ShieldTopBar(
            title = "Allowed Applications",
            subtitle = "Step 2 of 3 · Toggle OFF apps to restrict",
            onBack = onBack
        )

        Spacer(modifier = Modifier.height(8.dp))

        StudyCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                StatusPill("$allowedCount Allowed", EmeraldSoft, EmeraldSuccess)
                StatusPill("$restrictedCount Restricted", AmberSoft, AmberWarning)
                StatusPill("$essentialCount Protected", IndigoSoft, MaterialTheme.colorScheme.primary)
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = "Tap the bookmark icon on your coaching/study apps (PW, Unacademy, Notes, PDF) to attach them for 1-tap launch & auto-tracked class hours. App rules stay 100% private on this phone.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(10.dp))
            Button(
                onClick = onLockStudyAppsOnly,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Lock Phone to Study Apps Only")
            }
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(
                onClick = onRestrictSocialAndGames,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Auto-Restrict Known Social & Game Apps")
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
            placeholder = { Text("Search installed apps...") },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(10.dp))

        if (loading) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                Spacer(modifier = Modifier.height(10.dp))
                Text("Loading launcher applications...")
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(filtered, key = { it.packageName }) { app ->
                    AppSelectionRow(
                        app = app,
                        onToggle = { onToggleApp(app) },
                        onToggleAttach = { onToggleAttachStudyApp(app) }
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
        PrimaryActionButton(
            text = "Continue to Permissions & Review",
            onClick = onContinueToPermissions
        )
        Spacer(modifier = Modifier.height(16.dp))
    }
}

@Composable
private fun AppSelectionRow(
    app: InstalledAppInfo,
    onToggle: () -> Unit,
    onToggleAttach: () -> Unit
) {
    val bitmap = remember(app.packageName) { drawableToBitmap(app.icon) }

    StudyCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                if (bitmap != null) {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = app.label,
                        modifier = Modifier.size(38.dp)
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = app.label,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(3.dp))
                    when (app.status) {
                        AppCategoryStatus.ALLOWED -> {
                            StatusPill(
                                text = when {
                                    app.isAttachedStudyApp && app.isAutoTrackEligible -> "Attached · Auto-Tracks Hours"
                                    app.isAttachedStudyApp -> "Attached Study App"
                                    app.isSuggestedStudy -> "Allowed · Study Tool"
                                    else -> "Allowed"
                                },
                                backgroundColor = if (app.isAttachedStudyApp) IndigoSoft else EmeraldSoft,
                                contentColor = if (app.isAttachedStudyApp) MaterialTheme.colorScheme.primary else EmeraldSuccess
                            )
                        }
                        AppCategoryStatus.RESTRICTED -> {
                            StatusPill(
                                text = "Restricted During Session",
                                backgroundColor = AmberSoft,
                                contentColor = AmberWarning
                            )
                        }
                        AppCategoryStatus.ESSENTIAL_PROTECTED -> {
                            StatusPill(
                                text = "Essential System Protected",
                                backgroundColor = IndigoSoft,
                                contentColor = MaterialTheme.colorScheme.primary,
                                icon = Icons.Rounded.Lock
                            )
                        }
                    }
                }
            }

            if (app.status == AppCategoryStatus.ESSENTIAL_PROTECTED) {
                Switch(checked = true, onCheckedChange = null, enabled = false)
            } else {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onToggleAttach) {
                        Icon(
                            imageVector = if (app.isAttachedStudyApp) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                            contentDescription = if (app.isAttachedStudyApp) "Detach study app" else "Attach as study app",
                            tint = if (app.isAttachedStudyApp) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    // Switch ON = Allowed during session; Switch OFF = Restricted
                    Switch(
                        checked = app.status == AppCategoryStatus.ALLOWED,
                        onCheckedChange = { onToggle() }
                    )
                }
            }
        }
    }
}

private fun drawableToBitmap(drawable: Drawable?): Bitmap? {
    if (drawable == null) return null
    val width = drawable.intrinsicWidth.takeIf { it > 0 } ?: 96
    val height = drawable.intrinsicHeight.takeIf { it > 0 } ?: 96
    val bmp = Bitmap.createBitmap(width.coerceAtMost(128), height.coerceAtMost(128), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    drawable.setBounds(0, 0, canvas.width, canvas.height)
    drawable.draw(canvas)
    return bmp
}
