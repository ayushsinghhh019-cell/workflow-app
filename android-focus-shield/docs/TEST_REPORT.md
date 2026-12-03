# Focus Shield — Pre-Launch Test & Capability Report

Generated after verifying Android compilation, JVM unit tests, and debug APK packaging on `android-focus-shield/`.

---

## 1. Automated Verification Executed in This Environment

| Check | Scope | Result |
| --- | --- | --- |
| `./gradlew testDebugUnitTest` | `EssentialAppsPolicyTest` (2 tests), `TimerMathTest` (3 tests), `SyncPayloadMapperTest` (1 test) | **PASS (6 / 6 passed, 0 skipped, 0 failed)** |
| `./gradlew assembleDebug` | Full Android Kotlin + KSP (Room) + Compose BOM + Material 3 compilation & APK packaging | **PASS (`app-debug.apk`, 19,477,118 bytes)** |
| Web `npx tsc --noEmit` | StudyFlow Next.js Dashboard badge integration (`Dashboard.tsx`) | **PASS (exit 0)** |
| Physical Device / Emulator UI & OS Flow | `adb devices -l` & `emulator -list-avds` inspected | **NOT EXECUTED ON HARDWARE HERE (0 physical devices / 0 AVDs attached)** |

> Because no physical Android device or AVD image was connected in this workspace, all device-level Android UI flows and OS permission dialogs require installation & manual walkthrough on an Android 8.0+ phone (steps below).

---

## 2. Capability & Readiness Classification

### A. Verified at Build / Unit Level & Ready for Device Testing
- **Monotonic & Reboot-Safe Countdown Engine (`TimerMath`):** Verified via unit tests across active elapsed tracking, device-reboot `elapsedRealtime` reset fallback to wall-clock time, and honest 0-minute filtering for sub-60s cancellations.
- **Essential System App Safety Net (`EssentialAppsPolicy`):** Verified via unit tests guaranteeing Dialer, Emergency, Telecom, Settings, SystemUI, Permission Controller, TalkBack, Home Launcher, and Focus Shield itself can never be marked restricted.
- **Privacy-Preserving Backend Sync Payload (`SyncPayloadMapper`):** Verified via unit tests confirming deterministic UUID `id` generation (`study_sessions` idempotency) and zero package-name leakage.
- **8 Jetpack Compose Material 3 Screens + Offline Room DB + Keystore Auth:** Compiled cleanly with Work Flow AI `#FAF8F3` Ivory / `#312E81` Deep Indigo theme, Room persistence, `EncryptedSharedPreferences`, and WorkManager offline queue.

### B. Functionality Requiring Explicit User-Granted Permissions on Device
- **Do Not Disturb Silencing (`ACCESS_NOTIFICATION_POLICY`):** Must be toggled ON by the student inside Android Notification Policy Settings via Onboarding Step 4; Focus Shield captures the prior filter and restores it cleanly when ending, cancelling, or recovering.
- **Foreground App Guard (`PACKAGE_USAGE_STATS`):** Must be enabled by the student inside Usage Access Settings; polls `UsageStatsManager.queryEvents()` only while the screen is awake.
- **Calm Redirect Interstitial (`SYSTEM_ALERT_WINDOW` — Optional):** Must be enabled by the student under Display Over Other Apps; without it, Focus Shield **degrades gracefully** to a quiet high-priority reminder notification (`REMINDER_SENT_NO_OVERLAY`).
- **Ongoing Foreground Notification (`POST_NOTIFICATIONS` on Android 13+) & Battery Optimization (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`):** Required on Android 13+ / OEM battery savers (MIUI, OnePlus, Samsung) to show the live countdown notification and prevent aggressive background kills.

### C. Functionality Not Permitted by Android Under Ordinary Consumer-App Conditions
- **True Kernel / OS-Level App Suspension (`DevicePolicyManager.setPackagesSuspended`):** Not permitted for regular student-installed Play Store apps without Device Owner / MDM / Profile Owner provisioning or Google's privileged `ROLE_SYSTEM_WELLBEING`. Documented via the modular `ManagedDeviceEnforcer` interface stub.
- **Forced App Blocking via `AccessibilityService`:** Intentionally omitted because Google Play prohibits self-control / digital-wellbeing blockers from claiming `isAccessibilityTool="true"` and rejects non-disability screen-monitoring automation; sideloaded APKs also face Android 13–15+ Restricted Settings locks and banking app conflicts.
- **Private Notification Content Inspection (`NotificationListenerService`):** Intentionally omitted for privacy-by-design (`Do Not Disturb` achieves alert silencing without ever reading private messages or OTPs).
- **Autonomous Restart of Foreground Services on Reboot (Strict OEM / Android 14+ Rules):** `BootRecoveryReceiver` restores DND and completes expired sessions silently; if an OS restricts launching a `specialUse` foreground service directly from `BOOT_COMPLETED`, Focus Shield restores DND cleanly and posts a high-priority notification prompting one-tap resume.

---

## 3. On-Device QA Checklist (Run After Installing `app-debug.apk`)
Install via ADB (`adb install -r android-focus-shield/app/build/outputs/apk/debug/app-debug.apk`) or copy APK to phone, then verify:
1. Launch **Focus Shield** -> confirm Ivory `#FAF8F3` & Deep Indigo `#312E81` theme renders cleanly on compact & large phones.
2. **Start a Focus Session**: pick preset (`25m`) + custom duration (`15m`), subject (`Physics`), and goal -> verify confirmation screen matches.
3. **Select Allowed Applications**: confirm real icons load, Dialer/Settings/Emergency/SystemUI show `Essential System Protected` locked ON, and toggling e.g. Instagram updates Restricted count.
4. **Deny Permissions Case**: decline Usage Access / DND / Overlay -> confirm Focus Shield proceeds smoothly in Timer-Only mode with zero crashes.
5. **Grant Permissions Case**: grant DND + Usage Access + Overlay + Notification permission -> activate session -> confirm Android DND turns on and foreground notification tracks countdown.
6. **Lock Screen & Minimize**: lock screen 20s, open a restricted app -> confirm `ShieldInterstitialActivity` redirects cleanly and counter increments accurately; open an Allowed tool (Calculator/Notes) -> opens freely.
7. **Kill & Reopen App**: swipe Focus Shield away from Recents while active -> reopen app -> verify timer resumes with accurate remaining time; test Device Restart to verify DND never stays stuck.
8. **Cancel vs Complete**: cancel before 60s -> verify DND restores and `0m` is not inflated into dashboard; complete full or early (>1m) session offline -> reconnect internet -> verify WorkManager/Retry syncs once (`study_sessions`) with a **Focus Shield** badge visible in https://studyflow-silk-three.vercel.app/.
9. **Revoke Permission Mid-Session**: revoke DND/Usage Access in Android Settings during an active session -> verify zero crashes and graceful fallback.
