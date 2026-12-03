# Google Play Compliance, Android Capabilities & Honest Limitations

Focus Shield prioritizes Play Store compliance, student autonomy, and transparent OS disclosures over fragile workarounds.

## Evaluated Mechanisms

| Mechanism | Supported Role in Focus Shield | Why / Limitation |
| --- | --- | --- |
| **Do Not Disturb (`ACCESS_NOTIFICATION_POLICY`)** | **Implemented** | Silences non-urgent alerts cleanly (`INTERRUPTION_FILTER_PRIORITY`) and restores the student's exact prior filter when the session ends. Alarms and emergency calls remain functional per Android policy. |
| **UsageStats (`PACKAGE_USAGE_STATS`)** | **Implemented** | Google Play-approved API to observe foreground package transitions only during active focus sessions. Observe-only: cannot terminate another app's process by itself. |
| **Display Over Other Apps (`SYSTEM_ALERT_WINDOW`)** | **Implemented (Optional)** | When a student opens an app they chose to restrict, Focus Shield launches a calm study reminder (`ShieldInterstitialActivity`) with clear Exit/Return options. If denied, degrades gracefully to a quiet reminder notification. |
| **Post Notifications (`POST_NOTIFICATIONS`)** | **Implemented** | Required on Android 13+ for the ongoing Foreground Service study timer notification. |
| **`<queries>` Main/Launcher Intent** | **Implemented** | Queries user-facing launcher apps without requesting sensitive `QUERY_ALL_PACKAGES`. |
| **`AccessibilityService`** | **Intentionally Omitted** | Google Play restricts `isAccessibilityTool="true"` strictly to disability-assistance tools. Self-control/study blockers are routinely rejected or restricted on Android 13–15+ and trigger financial/banking app fraud warnings. |
| **`NotificationListenerService`** | **Intentionally Omitted** | Reading notification payloads across messaging/OTP apps creates unnecessary privacy exposure when Do Not Disturb already suppresses distractions without reading message contents. |
| **`DevicePolicyManager.setPackagesSuspended()`** | **Architectural Stub Only** | True OS-level app greying/suspension requires Device Owner (MDM), Profile Owner, or Digital Wellbeing system role (`ROLE_SYSTEM_WELLBEING`), which ordinary consumer installs cannot obtain. `ManagedDeviceEnforcer` preserves a clean extension seam for future institutional deployments. |

## Security & Privacy Commitments
- Zero hardcoded API keys, service role tokens, or passwords in Kotlin/Git source (`BuildConfig` injected via gitignored `local.properties`).
- App selection lists (`Allowed` vs `Restricted`) are stored strictly locally in Room DB (`app_rules`) and are never uploaded as an app inventory.
- Essential system packages (Dialer, Emergency, Settings, SystemUI, Permission Controller, Clock, Launchers, TalkBack, and Focus Shield itself) cannot be restricted.
