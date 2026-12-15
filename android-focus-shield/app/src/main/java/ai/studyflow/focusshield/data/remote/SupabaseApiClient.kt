package ai.studyflow.focusshield.data.remote

import ai.studyflow.focusshield.BuildConfig
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.prefs.AuthSession
import ai.studyflow.focusshield.data.prefs.SecureTokenStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.concurrent.TimeUnit

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(val message: String, val code: Int? = null) : ApiResult<Nothing>()
}

/**
 * Lightweight Supabase GoTrue + PostgREST client reusing Work Flow AI's
 * existing backend and user accounts. Credentials come strictly from BuildConfig
 * populated via gitignored local.properties.
 */
class SupabaseApiClient(
    private val tokenStore: SecureTokenStore
) {
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()

    val isConfigured: Boolean
        get() = BuildConfig.SUPABASE_URL.isNotBlank() &&
            BuildConfig.SUPABASE_ANON_KEY.isNotBlank() &&
            !BuildConfig.SUPABASE_URL.contains("your-project")

    suspend fun signInWithPassword(email: String, password: String): ApiResult<AuthSession> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext ApiResult.Error(
                    "Backend URL/Key not configured in local.properties. Session tracking stays offline-safe."
                )
            }

            val url = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/token?grant_type=password"
            val body = JSONObject().apply {
                put("email", email.trim().lowercase())
                put("password", password)
            }

            executeAuthRequest(url, body, fallbackEmail = email.trim().lowercase())
        }

    suspend fun signUp(email: String, password: String, fullName: String): ApiResult<String> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext ApiResult.Error("Backend not configured in local.properties.")
            }

            val normalizedEmail = email.trim().lowercase()
            val url = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/signup"
            val payload = JSONObject().apply {
                put("email", normalizedEmail)
                put("password", password)
                if (fullName.isNotBlank()) {
                    put("data", JSONObject().put("full_name", fullName.trim()))
                }
            }

            val req = Request.Builder()
                .url(url)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            runCatching {
                client.newCall(req).execute().use { resp ->
                    val raw = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        val msg = parseSupabaseError(raw, "Sign up failed (${resp.code})")
                        return@withContext ApiResult.Error(msg, resp.code)
                    }
                    val json = JSONObject(raw)
                    val access = json.optString("access_token")
                    if (access.isNotBlank()) {
                        val parsed = parseAuthSession(json, normalizedEmail)
                        if (parsed != null) {
                            tokenStore.saveSession(parsed)
                            return@withContext ApiResult.Success("Account ready and signed in.")
                        }
                    }

                    // Supabase omits error and returns identities: [] when account already exists
                    val identities = json.optJSONArray("identities")
                        ?: json.optJSONObject("user")?.optJSONArray("identities")
                    if (identities != null && identities.length() == 0) {
                        return@withContext ApiResult.Error(
                            "An account with this email already exists. Sign in instead, resend verification, or reset password."
                        )
                    }

                    ApiResult.Success("Verification email sent to $normalizedEmail. Verify from your inbox/spam, then sign in.")
                }
            }.getOrElse { ApiResult.Error(it.message ?: "Network error during sign up") }
        }

    suspend fun resendSignupConfirmation(email: String): ApiResult<String> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext ApiResult.Error("Backend not configured in local.properties.")
            }
            val normalizedEmail = email.trim().lowercase()
            val url = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/resend"
            val payload = JSONObject().apply {
                put("type", "signup")
                put("email", normalizedEmail)
            }
            val req = Request.Builder()
                .url(url)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            runCatching {
                client.newCall(req).execute().use { resp ->
                    val raw = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return@withContext ApiResult.Error(
                            parseSupabaseError(raw, "Could not resend confirmation (${resp.code})"),
                            resp.code
                        )
                    }
                    ApiResult.Success("Confirmation email resent to $normalizedEmail. Check inbox & spam.")
                }
            }.getOrElse { ApiResult.Error(it.message ?: "Network error while resending email") }
        }

    suspend fun resetPasswordForEmail(email: String): ApiResult<String> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext ApiResult.Error("Backend not configured in local.properties.")
            }
            val normalizedEmail = email.trim().lowercase()
            val url = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/recover"
            val payload = JSONObject().put("email", normalizedEmail)
            val req = Request.Builder()
                .url(url)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            runCatching {
                client.newCall(req).execute().use { resp ->
                    val raw = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return@withContext ApiResult.Error(
                            parseSupabaseError(raw, "Could not send reset email (${resp.code})"),
                            resp.code
                        )
                    }
                    ApiResult.Success("Password reset link sent to $normalizedEmail.")
                }
            }.getOrElse { ApiResult.Error(it.message ?: "Network error while sending reset link") }
        }

    suspend fun ensureValidSession(): AuthSession? = withContext(Dispatchers.IO) {
        val current = tokenStore.getSession() ?: return@withContext null
        val nowSec = System.currentTimeMillis() / 1000L
        if (current.expiresAtEpochSec > nowSec + 60L) {
            return@withContext current
        }
        if (!isConfigured || current.refreshToken.isBlank()) {
            return@withContext null
        }

        val url = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/token?grant_type=refresh_token"
        val body = JSONObject().put("refresh_token", current.refreshToken)
        when (val refreshed = executeAuthRequest(url, body, fallbackEmail = current.email)) {
            is ApiResult.Success -> refreshed.data
            is ApiResult.Error -> {
                // Clear invalidated/revoked refresh tokens instead of endlessly re-sending expired JWTs
                if (refreshed.code == 400 || refreshed.code == 401 || refreshed.code == 403) {
                    tokenStore.clearSession()
                    null
                } else {
                    current
                }
            }
        }
    }

    suspend fun upsertCompletedSession(session: FocusSessionEntity): ApiResult<Unit> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext ApiResult.Error("Backend not configured in build")
            }
            val auth = ensureValidSession()
                ?: return@withContext ApiResult.Error("Sign in to Work Flow AI to sync sessions")

            if (session.actualDurationMinutes <= 0) {
                return@withContext ApiResult.Success(Unit)
            }

            val base = BuildConfig.SUPABASE_URL.trimEnd('/')

            // 1. Primary compatibility write to existing web study_sessions table (idempotent via id)
            val webRow = SyncPayloadMapper.toWebStudySessionJson(session, auth.userId)
            val webReq = Request.Builder()
                .url("$base/rest/v1/study_sessions")
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Authorization", "Bearer ${auth.accessToken}")
                .addHeader("Prefer", "resolution=merge-duplicates,return=minimal")
                .post(webRow.toString().toRequestBody(jsonMediaType))
                .build()

            val webResp = runCatching { client.newCall(webReq).execute() }.getOrElse {
                return@withContext ApiResult.Error(it.message ?: "Network error")
            }

            webResp.use {
                if (!it.isSuccessful) {
                    val err = parseSupabaseError(it.body?.string().orEmpty(), "Sync rejected (${it.code})")
                    return@withContext ApiResult.Error(err, it.code)
                }
            }

            // 2. Best-effort extended write to focus_shield_sessions if SQL migration was applied
            runCatching {
                val shieldRow = SyncPayloadMapper.toFocusShieldSessionJson(session, auth.userId)
                val shieldReq = Request.Builder()
                    .url("$base/rest/v1/focus_shield_sessions")
                    .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                    .addHeader("Authorization", "Bearer ${auth.accessToken}")
                    .addHeader("Prefer", "resolution=merge-duplicates,return=minimal")
                    .post(shieldRow.toString().toRequestBody(jsonMediaType))
                    .build()
                client.newCall(shieldReq).execute().close()
            }

            // 3. Best-effort XP + streak refresh in existing user_profiles table
            runCatching {
                incrementProfileProgress(base, auth, session.actualDurationMinutes)
            }

            ApiResult.Success(Unit)
        }

    private fun incrementProfileProgress(base: String, auth: AuthSession, minutes: Int) {
        val getReq = Request.Builder()
            .url("$base/rest/v1/user_profiles?id=eq.${auth.userId}&select=xp,level,current_streak,longest_streak,last_study_date")
            .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
            .addHeader("Authorization", "Bearer ${auth.accessToken}")
            .get()
            .build()

        var currentXp = 0
        var currentStreak = 0
        var longestStreak = 0
        var lastDate = ""

        client.newCall(getReq).execute().use { resp ->
            if (!resp.isSuccessful) return
            val arr = JSONArray(resp.body?.string().orEmpty())
            if (arr.length() == 0) return
            val row = arr.getJSONObject(0)
            currentXp = row.optInt("xp", 0)
            currentStreak = row.optInt("current_streak", 0)
            longestStreak = row.optInt("longest_streak", 0)
            lastDate = row.optString("last_study_date", "").take(10)
        }

        val today = LocalDate.now().toString()
        val yesterday = LocalDate.now().minusDays(1).toString()
        val nextXp = currentXp + minutes
        val nextLevel = (nextXp / 100) + 1
        val nextStreak = when (lastDate) {
            today -> currentStreak.coerceAtLeast(1)
            yesterday -> currentStreak + 1
            else -> 1
        }
        val nextLongest = maxOf(longestStreak, nextStreak)

        val updateObj = JSONObject().apply {
            put("xp", nextXp)
            put("level", nextLevel)
            put("current_streak", nextStreak)
            put("longest_streak", nextLongest)
            put("last_study_date", today)
        }

        val patchReq = Request.Builder()
            .url("$base/rest/v1/user_profiles?id=eq.${auth.userId}")
            .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
            .addHeader("Authorization", "Bearer ${auth.accessToken}")
            .patch(updateObj.toString().toRequestBody(jsonMediaType))
            .build()
        client.newCall(patchReq).execute().close()
    }

    private fun executeAuthRequest(
        url: String,
        body: JSONObject,
        fallbackEmail: String
    ): ApiResult<AuthSession> {
        val req = Request.Builder()
            .url(url)
            .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
            .post(body.toString().toRequestBody(jsonMediaType))
            .build()

        return runCatching {
            client.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return ApiResult.Error(parseSupabaseError(raw, "Auth failed (${resp.code})"), resp.code)
                }
                val session = parseAuthSession(JSONObject(raw), fallbackEmail)
                    ?: return ApiResult.Error("Invalid auth response from server")
                tokenStore.saveSession(session)
                ApiResult.Success(session)
            }
        }.getOrElse { ApiResult.Error(it.message ?: "Network error") }
    }

    private fun parseAuthSession(json: JSONObject, fallbackEmail: String): AuthSession? {
        val access = json.optString("access_token")
        val refresh = json.optString("refresh_token")
        val userObj = json.optJSONObject("user")
        val userId = userObj?.optString("id").orEmpty()
        val email = userObj?.optString("email").orEmpty().ifBlank { fallbackEmail }
        val expiresIn = json.optLong("expires_in", 3600L)
        if (access.isBlank() || userId.isBlank()) return null
        return AuthSession(
            userId = userId,
            email = email,
            accessToken = access,
            refreshToken = refresh,
            expiresAtEpochSec = (System.currentTimeMillis() / 1000L) + expiresIn
        )
    }

    private fun parseSupabaseError(raw: String, fallback: String): String {
        val parsed = runCatching {
            val obj = JSONObject(raw)
            obj.optString("error_description").ifBlank {
                obj.optString("msg").ifBlank {
                    obj.optString("message").ifBlank { fallback }
                }
            }
        }.getOrDefault(fallback)

        val lower = parsed.lowercase()
        return when {
            "invalid login credentials" in lower || "invalid_credentials" in lower ->
                "Incorrect email or password. Double-check your password or tap Forgot Password."
            "email not confirmed" in lower || "email_not_confirmed" in lower ->
                "Email verification is pending. Open the verification link in your inbox/spam, or tap Resend Verification below."
            "rate limit" in lower || "too many requests" in lower || "security purposes" in lower ->
                "Email limit reached temporarily. Try again shortly, or sign in with Google on the Study Flow Web OS."
            "already registered" in lower ->
                "An account with this email already exists. Switch to Sign In instead."
            else -> parsed
        }
    }
}
