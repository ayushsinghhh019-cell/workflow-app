# Running Focus Shield in Android Studio

## 1. Prerequisites
- **Android Studio** (Narwhal / 2025.3+ recommended, bundled JDK 21)
- **Android SDK** Platform 35 / 36.1 (`compileSdkVersion = "android-36.1"`, `targetSdk = 35`, `minSdk = 26`)

## 2. Configure Backend Credentials (Optional for Offline, Required for Sync)
1. Copy `local.properties.example` to `local.properties` inside `android-focus-shield/`:
   ```properties
   sdk.dir=C\:\\Users\\YourUser\\AppData\\Local\\Android\\Sdk
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-public-supabase-anon-key
   STUDYFLOW_WEB_BASE_URL=https://studyflow-silk-three.vercel.app
   ```
2. `local.properties` is gitignored — never commit real keys.

## 3. Open & Build
1. Open **Android Studio** -> **Open** -> select `studyflow/android-focus-shield`.
2. Wait for Gradle Sync to finish.
3. Click **Run 'app'** on a physical Android 8.0+ phone (recommended for testing real DND & UsageStats flows) or an Android Emulator.

## 4. Command-Line Build & Unit Tests
```powershell
cd android-focus-shield
.\gradlew.bat testDebugUnitTest assembleDebug
```
The compiled debug APK will be written to:
`android-focus-shield/app/build/outputs/apk/debug/app-debug.apk`
