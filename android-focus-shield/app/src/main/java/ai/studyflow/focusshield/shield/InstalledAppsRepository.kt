package ai.studyflow.focusshield.shield

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Drawable
import android.os.Build
import ai.studyflow.focusshield.data.local.AppRuleDao
import ai.studyflow.focusshield.data.local.AppRuleEntity
import ai.studyflow.focusshield.data.local.AppRuleStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class AppCategoryStatus {
    ALLOWED,
    RESTRICTED,
    ESSENTIAL_PROTECTED
}

data class InstalledAppInfo(
    val packageName: String,
    val label: String,
    val status: AppCategoryStatus,
    val icon: Drawable?,
    val isSuggestedStudy: Boolean
)

/**
 * Queries ONLY launcher-visible applications declared in <queries> (no QUERY_ALL_PACKAGES),
 * merges them with local Room preferences, and protects essential system apps from restriction.
 */
class InstalledAppsRepository(
    private val context: Context,
    private val appRuleDao: AppRuleDao
) {
    private val packageManager: PackageManager = context.packageManager

    fun getDynamicHomePackages(): Set<String> {
        val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            packageManager.queryIntentActivities(homeIntent, PackageManager.ResolveInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            packageManager.queryIntentActivities(homeIntent, 0)
        }
        return resolved.mapNotNull { it.activityInfo?.packageName }.toSet()
    }

    suspend fun loadLaunchableApps(): List<InstalledAppInfo> = withContext(Dispatchers.IO) {
        val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            packageManager.queryIntentActivities(
                launcherIntent,
                PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_ALL.toLong())
            )
        } else {
            @Suppress("DEPRECATION")
            packageManager.queryIntentActivities(launcherIntent, PackageManager.MATCH_ALL)
        }

        val homePackages = getDynamicHomePackages()
        val savedRules = appRuleDao.getAllRules().associateBy { it.packageName }
        val seenPackages = HashSet<String>()
        val result = ArrayList<InstalledAppInfo>()

        for (info in resolveInfos) {
            val pkg = info.activityInfo?.packageName ?: continue
            if (!seenPackages.add(pkg)) continue

            val label = info.loadLabel(packageManager)?.toString()?.takeIf { it.isNotBlank() } ?: pkg
            val icon = runCatching { info.loadIcon(packageManager) }.getOrNull()
            val essential = EssentialAppsPolicy.isEssentialProtected(pkg, homePackages)

            val categoryStatus = when {
                essential -> AppCategoryStatus.ESSENTIAL_PROTECTED
                savedRules[pkg]?.status == AppRuleStatus.RESTRICTED.name -> AppCategoryStatus.RESTRICTED
                savedRules[pkg]?.status == AppRuleStatus.ALLOWED.name -> AppCategoryStatus.ALLOWED
                EssentialAppsPolicy.isSuggestedRestrictedByDefault(pkg) -> AppCategoryStatus.RESTRICTED
                else -> AppCategoryStatus.ALLOWED
            }

            result += InstalledAppInfo(
                packageName = pkg,
                label = label,
                status = categoryStatus,
                icon = icon,
                isSuggestedStudy = EssentialAppsPolicy.isSuggestedStudyApp(pkg, label)
            )
        }

        result.sortedWith(
            compareBy<InstalledAppInfo>(
                {
                    when (it.status) {
                        AppCategoryStatus.RESTRICTED -> 0
                        AppCategoryStatus.ALLOWED -> 1
                        AppCategoryStatus.ESSENTIAL_PROTECTED -> 2
                    }
                },
                { it.label.lowercase() }
            )
        )
    }

    suspend fun setAppStatus(packageName: String, status: AppRuleStatus) {
        if (EssentialAppsPolicy.isEssentialProtected(packageName, getDynamicHomePackages())) {
            return
        }
        appRuleDao.upsertRule(
            AppRuleEntity(
                packageName = packageName,
                status = status.name,
                updatedAtEpochMs = System.currentTimeMillis()
            )
        )
    }

    suspend fun restrictKnownDistractions(apps: List<InstalledAppInfo>) {
        val now = System.currentTimeMillis()
        val rules = apps
            .filter { !EssentialAppsPolicy.isEssentialProtected(it.packageName, getDynamicHomePackages()) }
            .filter { EssentialAppsPolicy.isSuggestedRestrictedByDefault(it.packageName) }
            .map {
                AppRuleEntity(
                    packageName = it.packageName,
                    status = AppRuleStatus.RESTRICTED.name,
                    updatedAtEpochMs = now
                )
            }
        if (rules.isNotEmpty()) {
            appRuleDao.upsertRules(rules)
        }
    }

    suspend fun getRestrictedPackagesSet(): Set<String> = withContext(Dispatchers.IO) {
        val apps = loadLaunchableApps()
        apps.filter { it.status == AppCategoryStatus.RESTRICTED }.map { it.packageName }.toSet()
    }

    fun launchApp(packageName: String): Boolean {
        val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching {
            context.startActivity(intent)
            true
        }.getOrDefault(false)
    }
}
