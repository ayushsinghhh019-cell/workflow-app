package ai.studyflow.focusshield.shield

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

/**
 * Application-scoped Nova AI voice & bell celebration triggered when a focus block finishes.
 * Cleans up TextToSpeech automatically once speech ends so zero background resources remain idle.
 */
class NovaVoiceReward(private val context: Context) {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var cleanupRunnable: Runnable? = null

    fun celebrateCompletion(subject: String, minutes: Int) {
        val safeSubject = subject.trim().ifBlank { "your study block" }
        val safeMinutes = minutes.coerceAtLeast(1)
        val message = "Yo, well done! $safeMinutes minutes of $safeSubject locked in — one less distraction."

        mainHandler.post {
            playGentleBell()
            mainHandler.postDelayed({ speakMessage(message) }, 450L)
        }
    }

    private fun playGentleBell() {
        runCatching {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            val ringtone = RingtoneManager.getRingtone(context, uri) ?: return
            ringtone.audioAttributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            ringtone.play()
        }
    }

    private fun speakMessage(message: String) {
        shutdownNow()

        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        if (audioManager?.ringerMode == AudioManager.RINGER_MODE_SILENT) {
            return
        }

        lateinit var engine: TextToSpeech
        engine = TextToSpeech(context.applicationContext) { status ->
            if (status != TextToSpeech.SUCCESS) {
                runCatching { engine.shutdown() }
                if (tts === engine) tts = null
                return@TextToSpeech
            }

            runCatching {
                val enIn = Locale.Builder().setLanguage("en").setRegion("IN").build()
                val res = engine.setLanguage(enIn)
                if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                    engine.language = Locale.US
                }
                engine.setSpeechRate(1.02f)
                engine.setPitch(1.04f)
                engine.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) {
                        mainHandler.post { shutdownNow() }
                    }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        mainHandler.post { shutdownNow() }
                    }
                })
                engine.speak(message, TextToSpeech.QUEUE_FLUSH, null, "nova_session_done")
            }.onFailure {
                shutdownNow()
            }
        }
        tts = engine

        val fallbackCleanup = Runnable { shutdownNow() }
        cleanupRunnable = fallbackCleanup
        mainHandler.postDelayed(fallbackCleanup, 12_000L)
    }

    fun shutdownNow() {
        cleanupRunnable?.let { mainHandler.removeCallbacks(it) }
        cleanupRunnable = null
        tts?.let {
            runCatching {
                it.stop()
                it.shutdown()
            }
        }
        tts = null
    }
}
