package ai.studyflow.focusshield.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import ai.studyflow.focusshield.BuildConfig

object StudyFlowWebLauncher {

    private const val EXTRA_CUSTOM_TABS_SESSION = "android.support.customtabs.extra.SESSION"
    private const val EXTRA_CUSTOM_TABS_TOOLBAR_COLOR = "android.support.customtabs.extra.TOOLBAR_COLOR"

    /**
     * Opens the full Study Flow AI Web OS (AI Tutor, Mistake Vault, Planner, Journal) in a clean
     * Chrome Custom Tab styled with Daylight Ivory, falling back cleanly to the default browser.
     */
    fun openWebApp(context: Context, path: String = ""): Boolean {
        val base = BuildConfig.STUDYFLOW_WEB_BASE_URL.trimEnd('/')
        val url = if (path.isBlank()) base else "$base/${path.trimStart('/')}"

        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val customTabsExtras = Bundle().apply {
                putBinder(EXTRA_CUSTOM_TABS_SESSION, null)
                putInt(EXTRA_CUSTOM_TABS_TOOLBAR_COLOR, 0xFFFAF8F3.toInt())
            }
            putExtras(customTabsExtras)
        }
        return runCatching {
            context.startActivity(intent)
            true
        }.getOrDefault(false)
    }
}
