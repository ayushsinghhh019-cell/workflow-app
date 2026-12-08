# Focus Shield Android — Real-Device Student Pilot Runbook

Use this checklist to install and test `app-debug.apk` on physical student Android devices (Android 8.0–15+, including MIUI / HyperOS, Samsung One UI, OxygenOS, and Pixel) before rolling out Google Play Internal Testing.

---

## 1. Install `app-debug.apk` onto a Physical Android Device

Built APK location:
`android-focus-shield/app/build/outputs/apk/debug/app-debug.apk`

### Option A: USB Debugging (`adb install`)
1. On the phone: **Settings → About Phone → tap Build Number 7 times** to unlock Developer Options.
2. Open **Settings → Developer Options → USB Debugging (ON)**.
3. Connect USB cable and accept **Allow USB Debugging** on the phone.
4. Install directly from Windows:
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices -l
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r "C:\Users\Hp\.gemini\antigravity\scratch\studyflow\android-focus-shield\app\build\outputs\apk\debug\app-debug.apk"
```

### Option B: Wireless / Student Pilot Sideload (No Cable Needed)
1. Upload `app-debug.apk` to a private Google Drive folder or share directly over WhatsApp / Telegram / Quick Share to pilot testers.
2. On the student's phone, tap the `.apk` → allow **Install unknown apps** for Chrome/Files/WhatsApp once → open **Focus Shield**.

---

## 2. Real-Device Verification Matrix (Test Across 3–5 Different Phones)

| Test Case | Action on Device | Expected Result |
| --- | --- | --- |
| **1. Sign-in & Theme** | Log in with the same Study Flow AI student account used on Web | Ivory `#FAF8F3` & Indigo `#312E81` UI loads cleanly; token stays persisted across force-close |
| **2. Essential App Safety** | Open App Selection screen | Dialer, Emergency/SOS, Settings, SystemUI, Permission Controller remain locked **Protected** |
| **3. Graceful Permission Denial** | Skip DND, Usage Access, and Overlay prompts on Step 4 | Session still starts cleanly in Timer-Only mode with zero crash |
| **4. DND + Usage Guard** | Grant DND (`ACCESS_NOTIFICATION_POLICY`), Usage Access, Overlay, and Android 13+ `POST_NOTIFICATIONS`; start a 5m session & open Instagram/YouTube | System DND turns ON; persistent countdown notification shows; opening a restricted app displays the calm "Take a breath" interstitial and increments redirect counter |
| **5. Overlay Declined Fallback** | Revoke Overlay only, keep Usage Access ON, open a restricted app mid-session | No crash; triggers high-priority heads-up notification fallback cleanly |
| **6. Lock Screen / OEM Kill Resistance** | Start a 5m session, lock phone screen for 2 minutes, unlock; repeat with swipe-away from Recents | Countdown remains accurate (`TimerMath` elapsed-realtime); swipe-away recovery preserves remaining time; verify OEM battery settings shortcut works on Xiaomi/Samsung/OnePlus |
| **7. End / Cancel / Reboot Restore** | Cancel (< 60s), end early (> 2m), and reboot phone mid-session | Prior DND setting ALWAYS restores to its exact pre-session state; sub-60s cancel logs 0 minutes cleanly |
| **8. Web Dashboard Sync** | Complete a 2m session offline, then reconnect Wi-Fi/4G | WorkManager uploads to `study_sessions` once; web `Dashboard.tsx` displays session with **Focus Shield** badge |

---

## 3. Recommended Google Play Track Sequence
1. Collect feedback from 5–10 pilot students across Xiaomi, Samsung, OnePlus, and stock Android.
2. Run Play Console **Internal Testing** (`app-release.aab` signed with upload keystore) before **Closed Testing** (`12 testers / 14 days` requirement for new personal Play Console accounts).
3. Keep `ACCESS_NOTIFICATION_POLICY` + `PACKAGE_USAGE_STATS` + optional `SYSTEM_ALERT_WINDOW` disclosures aligned with [`https://studyflow-silk-three.vercel.app/privacy`](https://studyflow-silk-three.vercel.app/privacy).
