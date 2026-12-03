# Focus Shield — Android Architecture Overview

Focus Shield is built as a modular Kotlin + Jetpack Compose + Material 3 companion module (`android-focus-shield/`) beside the Work Flow AI Next.js web application.

## Layered Design

1. **UI & Design System (`ui/`)**
   - Shares Work Flow AI's **Daylight Ivory (`#FAF8F3`) + Deep Indigo (`#312E81`)** visual identity (`ui/theme/Color.kt`, `Type.kt`, `Theme.kt`).
   - Eight Compose screens managed via `NavHost` and unidirectional state in `FocusShieldViewModel`:
     1. `HomeScreen` (Hero action, active-session recovery card, local + synced history)
     2. `SessionConfigScreen` (Duration presets `25..120m` + custom, 7 subjects, study goal, environment, toggles)
     3. `AppSelectionScreen` (Allowed / Restricted / Essential System Protected with real icons & local-only persistence)
     4. `PermissionSetupScreen` (Plain-language disclosures, explicit consent, revoke shortcuts)
     5. `SessionConfirmScreen` (Full session summary before activating)
     6. `ActiveSessionScreen` (Calm minimal countdown, allowed study tool launcher dock, end/cancel modal)
     7. `SessionCompletionScreen` (Planned vs actual minutes, verified redirects count, sync badge)
     8. `SettingsScreen` (Supabase email/password sign-in, queue sync, theme, emergency reset)

2. **Shield & OS Enforcement Engine (`shield/`)**
   - `EssentialAppsPolicy`: Guarantees Dialer, Emergency, Telecom, Settings, SystemUI, Permission Controller, Clock, Launchers, and Focus Shield itself cannot be restricted.
   - `DndController`: Captures `currentInterruptionFilter` prior to activation and reliably restores it on completion, cancellation, reboot, or app startup after unexpected process death.
   - `DistractionEnforcer` strategy interface:
     - `StandardWellbeingEnforcer`: Uses `UsageStatsManager.queryEvents()` + `SYSTEM_ALERT_WINDOW` (`ShieldInterstitialActivity`) or notification fallback.
     - `ManagedDeviceEnforcer`: Documented extension seam for future `DevicePolicyManager.setPackagesSuspended()` under Device Owner / Work Profile provisioning.

3. **Background Reliability (`service/`)**
   - `FocusTimerService` (`FOREGROUND_SERVICE_SPECIAL_USE`): Drives countdown using `SystemClock.elapsedRealtime()` (`TimerMath`) rather than in-RAM counters, polls UsageStats only while `PowerManager.isInteractive == true`, and saves sessions cleanly.
   - `BootRecoveryReceiver`: Handles `BOOT_COMPLETED` and `MY_PACKAGE_REPLACED` using wall-clock timestamps to restore DND immediately, record expired sessions, or safely resume active ones.
   - `SessionSyncWorker`: WorkManager worker retrying queued uploads automatically when connectivity returns.

4. **Local Persistence & Backend Sync (`data/`)**
   - **Room (`FocusShieldDatabase`)**: Stores `focus_sessions` (source of truth + offline queue) and `app_rules` (strictly local).
   - **EncryptedSharedPreferences (`SecureTokenStore`)**: Stores Supabase JWT access/refresh tokens via Android Keystore (`AES256_GCM`), never storing plaintext passwords.
   - **`SupabaseApiClient` + `FocusSyncRepository`**: Idempotently upserts completed sessions into Work Flow AI's existing `study_sessions` table (UUID `id` deduplication) and updates `user_profiles` XP/streak, plus best-effort telemetry into optional `focus_shield_sessions`.
