package ai.studyflow.focusshield.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val DaylightColorScheme = lightColorScheme(
    primary = IndigoPrimary,
    onPrimary = Color.White,
    primaryContainer = IndigoSoft,
    onPrimaryContainer = IndigoPrimaryHover,
    secondary = IndigoPrimaryHover,
    onSecondary = Color.White,
    secondaryContainer = IvorySurface3,
    onSecondaryContainer = InkText1,
    background = IvorySurface0,
    onBackground = InkText1,
    surface = IvorySurface1,
    onSurface = InkText1,
    surfaceVariant = IvorySurface3,
    onSurfaceVariant = InkText2,
    outline = IvorySurface4,
    error = RoseDanger,
    onError = Color.White
)

private val NightColorScheme = darkColorScheme(
    primary = NightIndigo,
    onPrimary = NightSurface0,
    primaryContainer = Color(0xFF282B54),
    onPrimaryContainer = NightText1,
    secondary = NightIndigo,
    onSecondary = NightSurface0,
    secondaryContainer = NightSurface2,
    onSecondaryContainer = NightText1,
    background = NightSurface0,
    onBackground = NightText1,
    surface = NightSurface1,
    onSurface = NightText1,
    surfaceVariant = NightSurface2,
    onSurfaceVariant = NightText2,
    outline = NightBorder,
    error = Color(0xFFF87171),
    onError = NightSurface0
)

@Composable
fun FocusShieldTheme(
    darkTheme: Boolean = false,
    followSystemTheme: Boolean = false,
    content: @Composable () -> Unit
) {
    val useDark = if (followSystemTheme) isSystemInDarkTheme() else darkTheme
    val colorScheme = if (useDark) NightColorScheme else DaylightColorScheme

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                @Suppress("DEPRECATION")
                window.statusBarColor = colorScheme.background.toArgb()
                @Suppress("DEPRECATION")
                window.navigationBarColor = colorScheme.background.toArgb()
                WindowCompat.getInsetsController(window, view).apply {
                    isAppearanceLightStatusBars = !useDark
                    isAppearanceLightNavigationBars = !useDark
                }
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = StudyFlowTypography,
        content = content
    )
}
