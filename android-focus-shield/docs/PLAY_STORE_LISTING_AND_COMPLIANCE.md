# Google Play Console — Complete Store Listing & Compliance Package

Use this exact copy-paste guide inside **Google Play Console** when uploading [`app-release.aab`](file:///C:/Users/Hp/.gemini/antigravity/scratch/studyflow/android-focus-shield/app/build/outputs/bundle/release/app-release.aab).

---

## 1. Main Store Listing Copy

- **App Name (27 / 30 chars):**
  `Study Flow AI: Focus Shield`

- **Short Description (79 / 80 chars):**
  `Study focus timer, app blocker & class-hour tracker for JEE, NEET & students.`

- **Category & Tags:**
  - Category: **Education** (Primary)
  - Tags: `Productivity`, `Study`, `Timer`, `Focus`, `Exam Preparation`
  - Developer Email: `workflowai070@gmail.com`
  - Website: `https://studyflow-silk-three.vercel.app`
  - Privacy Policy URL: `https://studyflow-silk-three.vercel.app/privacy`

- **Full Description (Copy-Paste Ready):**
```text
Stop losing 2–3 study hours a day to phone drift, social media notifications, and forgotten revision.

Study Flow AI: Focus Shield turns your Android phone into a calm study sanctuary—built specifically for JEE, NEET, UPSC, CBSE, GATE, and college students.

KEY FEATURES

• Study-App Whitelist (Keep PW & Notes, Block Distractions)
Attach your preferred coaching or study apps (like Physics Wallah, Unacademy, Allen, Anki, Notion, or PDF readers). Tap "Lock Phone to Study Apps Only" to keep study tools accessible while Focus Shield gently redirects distracting social and gaming apps.

• Automatic Study-App Class Hour Counter
Studied a 1-hour lecture inside your attached coaching app? Focus Shield detects active study-app sessions locally on your device so you can claim and sync those real hours straight into your Study Flow streak and analytics—zero manual timer setup required.

• Calm Do Not Disturb (DND) Management
Automatically silences non-urgent alerts during active focus sessions and safely restores your exact prior sound/DND setting the moment your timer completes, cancels, or recovers from a device restart.

• Reliable Focus Timer + Web OS Sync
Track 25m, 45m, 60m, 90m, or custom blocks with reboot-safe countdown precision. Completed sessions sync seamlessly with your Study Flow AI web workspace (AI Tutor, Mistake Vault, AI Planner, Quiet Journal, and Attendance Intelligence) at https://studyflow-silk-three.vercel.app.

• Privacy-First & Essential Apps Always Protected
Emergency calling, Dialer, Settings, SystemUI, and core Android utilities can never be blocked. Unlike aggressive blockers, Focus Shield NEVER uses AccessibilityService or NotificationListenerService—your private messages, OTPs, and screen content are never read, and your installed app list stays 100% on your phone.
```

---

## 2. Visual Store Assets (`android-focus-shield/store-assets/`)

Upload these pre-rendered assets directly in **Store Presence → Main store listing**:
- **App Icon (`512 × 512`):** `store-assets/icon_512x512.png`
- **Feature Graphic (`1024 × 500`):** `store-assets/feature_graphic_1024x500.png`
- **Phone Screenshots (`1080 × 1920`, 9:16):**
  1. `store-assets/screenshot_1_home_shield.png`
  2. `store-assets/screenshot_2_study_whitelist.png`
  3. `store-assets/screenshot_3_active_focus.png`
  4. `store-assets/screenshot_4_permissions_trust.png`
  5. `store-assets/screenshot_5_sync_os.png`

---

## 3. Data Safety Form (Exact Answers)

1. **Does your app collect or share any required user data types?** → **Yes**
2. **Is all collected data encrypted in transit?** → **Yes** (`cleartextTraffic="false"`, TLS HTTPS to Supabase).
3. **Do you provide a way for users to request that their data is deleted?** → **Yes** (In-app Profile deletion on Web + email deletion via `workflowai070@gmail.com`).
4. **Data Types Collected:**
   - **Personal info → Email address & Name:** *Collected: Yes · Shared: No · Required (for account login & cross-device sync) · Purpose: App functionality, Account management.*
   - **App info and performance / Activity → User-logged Focus Sessions (subject, optional goal, duration, timestamps):** *Collected: Yes · Shared: No · Purpose: App functionality, Personalization, Analytics.*
   - **Installed apps:** **Do NOT declare as Collected** — `InstalledAppsRepository` and `app_rules` remain strictly local in Android Room DB (`Never uploaded`).
5. **Security Practices:** Auth tokens stored in Android Keystore `EncryptedSharedPreferences`; plaintext passwords never saved locally.

---

## 4. App Content → Foreground Service & Special App Access Declarations

### A. `FOREGROUND_SERVICE_SPECIAL_USE` Justification
Copy into Play Console Foreground Service declaration:
> *"Focus Shield runs a user-initiated student study countdown timer paired with automatic Do Not Disturb management and real-time distraction redirection. While active, the service displays a visible ongoing countdown notification with quick Pause/Cancel actions so students can track remaining study time from their lock screen or switch cleanly to attached study apps like PDFs or lectures. WorkManager or exact alarms cannot manage active per-second distraction guard enforcement or restore DND cleanly on early user cancellation."*

### B. `PACKAGE_USAGE_STATS` (Usage Access) Justification (if prompted)
> *"Usage Access is strictly optional and only requested after clear in-app disclosure and explicit checkbox consent. During an active focus session, Focus Shield checks foreground package transitions locally to display a calm reminder when a student opens an app they chose to restrict, and optionally totals daily minutes inside student-attached coaching/PDF apps so lecture hours can be logged. App lists and usage logs stay 100% on-device."*

### C. 60-Second Reviewer Walkthrough Video Checklist (Record on Your Phone)
When testing on your phone tonight, record a 60-second unlisted YouTube screen-recording showing:
1. Opening **Study Flow AI → Permissions Setup**, checking the consent disclosure, and granting **Do Not Disturb** + **Usage Access** + **Notifications**.
2. Opening **Allowed Applications**, bookmarking a study app, and locking distracting apps.
3. Activating a session → showing the live countdown notification in the notification shade and DND turned ON.
4. Opening a restricted app → showing the calm Focus Shield prompt → tapping Return & Ending/Restoring DND cleanly.

---

## 5. Closed Testing (`12 Testers × 14 Days`) Launch Checklist
1. Open Play Console → **Testing → Closed testing → Create track** (`Pilot Testers`).
2. Upload [`app-release.aab`](file:///C:/Users/Hp/.gemini/antigravity/scratch/studyflow/android-focus-shield/app/build/outputs/bundle/release/app-release.aab) (`versionCode 1`, `versionName 1.0.0`).
3. Create a Google Group or paste **15–20 real Android tester emails** (keeping buffer above the minimum 12).
4. Once Google approves Closed Testing review, share the **Play opt-in link** (not raw APK) and make sure ≥ 12 testers keep it installed & open sessions over **14 continuous days**.
5. Ship one quick `versionCode 2` refinement around Day 7–10 before clicking **Apply for Production Access**.
