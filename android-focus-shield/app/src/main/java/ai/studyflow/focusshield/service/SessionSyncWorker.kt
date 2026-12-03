package ai.studyflow.focusshield.service

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import ai.studyflow.focusshield.FocusShieldApp

class SessionSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val container = (applicationContext as FocusShieldApp).container
        return runCatching {
            container.syncRepository.flushPendingQueue()
            if (container.sessionDao.getPendingSyncSessions().isEmpty()) {
                Result.success()
            } else {
                Result.retry()
            }
        }.getOrElse {
            Result.retry()
        }
    }
}
