package ai.studyflow.focusshield.data.remote

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import ai.studyflow.focusshield.data.local.FocusSessionDao
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.data.prefs.SecureTokenStore
import ai.studyflow.focusshield.service.SessionSyncWorker
import java.util.concurrent.TimeUnit

class FocusSyncRepository(
    private val context: Context,
    private val sessionDao: FocusSessionDao,
    private val tokenStore: SecureTokenStore,
    private val apiClient: SupabaseApiClient
) {
    suspend fun saveAndSyncSession(session: FocusSessionEntity): FocusSessionEntity {
        val auth = tokenStore.getSession()
        val shouldSync = auth != null && session.actualDurationMinutes > 0
        val initialStatus = if (shouldSync) SyncStatus.PENDING.name else SyncStatus.LOCAL_ONLY.name

        val prepared = session.copy(
            userId = auth?.userId ?: session.userId,
            syncStatus = initialStatus
        )
        sessionDao.upsertSession(prepared)

        if (!shouldSync) return prepared

        return when (val result = apiClient.upsertCompletedSession(prepared)) {
            is ApiResult.Success -> {
                val synced = prepared.copy(syncStatus = SyncStatus.SYNCED.name, syncError = null)
                sessionDao.upsertSession(synced)
                synced
            }
            is ApiResult.Error -> {
                val failed = prepared.copy(syncStatus = SyncStatus.PENDING.name, syncError = result.message)
                sessionDao.upsertSession(failed)
                enqueueBackgroundSync()
                failed
            }
        }
    }

    suspend fun flushPendingQueue(): Int {
        val auth = tokenStore.getSession() ?: return 0
        val pending = sessionDao.getPendingSyncSessions()
        var syncedCount = 0

        for (session in pending) {
            if (session.actualDurationMinutes <= 0) {
                sessionDao.updateSyncStatus(session.id, SyncStatus.LOCAL_ONLY.name, null)
                continue
            }
            val withUser = session.copy(userId = session.userId ?: auth.userId)
            when (val res = apiClient.upsertCompletedSession(withUser)) {
                is ApiResult.Success -> {
                    sessionDao.updateSyncStatus(session.id, SyncStatus.SYNCED.name, null)
                    syncedCount++
                }
                is ApiResult.Error -> {
                    sessionDao.updateSyncStatus(session.id, SyncStatus.FAILED.name, res.message)
                }
            }
        }
        return syncedCount
    }

    fun enqueueBackgroundSync() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val work = OneTimeWorkRequestBuilder<SessionSyncWorker>()
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()

        WorkManager.getInstance(context).enqueueUniqueWork(
            "focus_shield_session_sync",
            ExistingWorkPolicy.REPLACE,
            work
        )
    }
}
