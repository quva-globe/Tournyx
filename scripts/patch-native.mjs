#!/usr/bin/env node
/**
 * Tournyx Esports — Native Project Patcher (v13.0.0 — Capacitor 8 / Android 16 / iOS SPM)
 * Usage:
 *   node scripts/patch-native.mjs android
 *   node scripts/patch-native.mjs ios
 *   node scripts/patch-native.mjs all
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const ANDROID_DIR = path.join(ROOT, "android");
const ANDROID_APP = path.join(ANDROID_DIR, "app");
const ANDROID_MAIN = path.join(ANDROID_APP, "src", "main");
const ANDROID_JAVA_DIR = path.join(ANDROID_MAIN, "java", "in", "tournyx", "app");
const ANDROID_RES = path.join(ANDROID_MAIN, "res");

const IOS_APP = path.join(ROOT, "ios", "App", "App");

const APP_ID = "in.tournyx.app";
const ROOM_CHANNEL_ID = "tournyx_room_launch_v10";
const ALERTS_CHANNEL_ID = "tournyx_live_alerts_v12";

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, "utf8");
}

function readFileIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
}

function readAppVersionMeta() {
  try {
    const raw = readFileIfExists(path.join(ROOT, "app-version.json"));
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { latest_version: "13.0.0", build_code: 1300 };
}

// =========================================================================
// 1. ANDROID MANIFEST (API 36 + FCM METADATA + FOREGROUND VOICE/PROJECTION)
// =========================================================================
function patchAndroidManifest() {
  const manifestPath = path.join(ANDROID_MAIN, "AndroidManifest.xml");
  if (!fs.existsSync(manifestPath)) {
    throw new Error("android/app/src/main/AndroidManifest.xml not found. Run `npx cap add android` first.");
  }

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Core Network & Wake -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <!-- Android 13+ (API 33+) Runtime Notifications & FCM -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Clan Voice, Internal Game Audio & Screen Share Foreground Services (Android 14/15/16) -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />

    <!-- Camera, Location & Media Uploads (Android 13/14+ Scoped Storage) -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_MEDIA_VISUAL_USER_SELECTED" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />

    <!-- Optional hardware features so tablets & all Android phones remain Play Store eligible -->
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />

    <!-- Android 11+ Package Visibility: 1-Tap Game Launch, Custom Tabs OAuth & UPI -->
    <queries>
        <package android:name="com.dts.freefiremax" />
        <package android:name="com.dts.freefireth" />
        <package android:name="com.pubg.imobile" />
        <package android:name="com.activision.callofduty.shooter" />
        <package android:name="com.supercell.clashroyale" />
        <package android:name="com.whatsapp" />
        <intent>
            <action android:name="android.support.customtabs.action.CustomTabsService" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="upi" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:enableOnBackInvokedCallback="false"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:networkSecurityConfig="@xml/network_security_config"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="false">

        <!-- Default FCM Notification Channel & Branding (Used when app is killed/backgrounded) -->
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_channel_id"
            android:value="${ALERTS_CHANNEL_ID}" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_icon"
            android:resource="@mipmap/ic_launcher" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_color"
            android:resource="@color/tx_notif_accent" />

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation|density"
            android:exported="true"
            android:label="@string/title_activity_main"
            android:launchMode="singleTask"
            android:theme="@style/AppTheme.NoActionBarLaunch"
            android:windowSoftInputMode="adjustResize">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Android App Links (tournyx.in / app.tournyx.in) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="tournyx.in" />
                <data android:scheme="https" android:host="www.tournyx.in" />
                <data android:scheme="https" android:host="app.tournyx.in" />
            </intent-filter>

            <!-- Native OAuth Callback & Custom Deep Link Schemes -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="in.tournyx.app" />
                <data android:scheme="tournyx" />
            </intent-filter>
        </activity>

        <!-- Background Clan Voice + Screen Share MediaProjection Foreground Service -->
        <service
            android:name=".TournyxVoiceService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="microphone|mediaProjection" />

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

  writeFile(manifestPath, manifestXml);
  console.log("[patch-native] Patched AndroidManifest.xml (API 36 + FCM + Voice/Projection FGS)");
}

// =========================================================================
// 2. ANDROID PURE #000000 SPLASH, COLORS & NETWORK SECURITY CONFIG
// =========================================================================
function patchAndroidSplashAndResources() {
  // Network security config (HTTPS only + system certs)
  writeFile(
    path.join(ANDROID_RES, "xml", "network_security_config.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`
  );

  // Colors
  writeFile(
    path.join(ANDROID_RES, "values", "colors.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#000000</color>
    <color name="colorPrimaryDark">#000000</color>
    <color name="colorAccent">#38BDF8</color>
    <color name="tx_splash_bg">#000000</color>
    <color name="tx_notif_accent">#38BDF8</color>
</resources>
`
  );

 // Remove Capacitor's default splash.png/jpg/webp so drawable/splash.xml never triggers Duplicate Resources
  const legacySplashFiles = ["splash.png", "splash.jpg", "splash.jpeg", "splash.webp"];
  if (fs.existsSync(ANDROID_RES)) {
    for (const entry of fs.readdirSync(ANDROID_RES, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("drawable")) continue;
      const dir = path.join(ANDROID_RES, entry.name);
      for (const fname of legacySplashFiles) {
        const candidate = path.join(dir, fname);
        if (fs.existsSync(candidate)) fs.rmSync(candidate, { force: true });
      }
    }
  }
  
  const hasSplashIcon = fs.existsSync(path.join(ANDROID_RES, "drawable", "splash_icon.png"));
  const splashDrawableRef = hasSplashIcon ? "@drawable/splash_icon" : "@mipmap/ic_launcher_foreground";
  
  // Legacy splash drawable (Android 8–11)
  writeFile(
    path.join(ANDROID_RES, "drawable", "splash.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/tx_splash_bg" />
    <item
        android:width="180dp"
        android:height="180dp"
        android:gravity="center"
        android:drawable="${splashDrawableRef}" />
</layer-list>
`
  );

  // Base styles.xml (pure black launch window, zero white flash)
  writeFile(
    path.join(ANDROID_RES, "values", "styles.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.NoActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:windowBackground">@color/tx_splash_bg</item>
        <item name="android:statusBarColor">@color/tx_splash_bg</item>
        <item name="android:navigationBarColor">@color/tx_splash_bg</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowBackground">@color/tx_splash_bg</item>
        <item name="android:statusBarColor">@color/tx_splash_bg</item>
        <item name="android:navigationBarColor">@color/tx_splash_bg</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="android:windowBackground">@color/tx_splash_bg</item>
        <item name="windowSplashScreenBackground">@color/tx_splash_bg</item>
        <item name="windowSplashScreenAnimatedIcon">${splashDrawableRef}</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`
  );

  // Android 12–16 (API 31+) SplashScreen API pure #000000 style
  writeFile(
    path.join(ANDROID_RES, "values-v31", "styles.xml"),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:windowSplashScreenBackground">@color/tx_splash_bg</item>
        <item name="android:windowSplashScreenAnimatedIcon">${splashDrawableRef}</item>
        <item name="android:windowSplashScreenIconBackgroundColor">@color/tx_splash_bg</item>
        <item name="windowSplashScreenBackground">@color/tx_splash_bg</item>
        <item name="windowSplashScreenAnimatedIcon">${splashDrawableRef}</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:statusBarColor">@color/tx_splash_bg</item>
        <item name="android:navigationBarColor">@color/tx_splash_bg</item>
    </style>
</resources>
`
  );

  console.log(`[patch-native] Patched Android #000000 Splash & Styles (icon=${splashDrawableRef})`);
}

// =========================================================================
// 3. ANDROID GRADLE (API 36 + JAVA 21 + CONDITIONAL FIREBASE FCM + CUSTOM TABS)
// =========================================================================
function patchAndroidGradle() {
  const verMeta = readAppVersionMeta();

  // 3A. Sync android/variables.gradle to Capacitor 8 / Android 16 (API 36)
  const varsPath = path.join(ANDROID_DIR, "variables.gradle");
  if (fs.existsSync(varsPath)) {
    let vars = fs.readFileSync(varsPath, "utf8");
    vars = vars.replace(/minSdkVersion\s*=\s*\d+/, "minSdkVersion = 24");
    vars = vars.replace(/compileSdkVersion\s*=\s*\d+/, "compileSdkVersion = 36");
    vars = vars.replace(/targetSdkVersion\s*=\s*\d+/, "targetSdkVersion = 36");
    fs.writeFileSync(varsPath, vars, "utf8");
  }

  // 3B. Root android/build.gradle: Google Services classpath + Maven Central mirror
  const rootGradlePath = path.join(ANDROID_DIR, "build.gradle");
  if (fs.existsSync(rootGradlePath)) {
    let rootGradle = fs.readFileSync(rootGradlePath, "utf8");
    if (!rootGradle.includes("com.google.gms:google-services")) {
      rootGradle = rootGradle.replace(
        /dependencies\s*\{/,
        `dependencies {\n        classpath 'com.google.gms:google-services:4.4.2'`
      );
    }
    if (!rootGradle.includes("maven-central.storage-download.googleapis.com")) {
      rootGradle = rootGradle.replace(
        /mavenCentral\(\)/g,
        'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }\n        mavenCentral()'
      );
    }
    fs.writeFileSync(rootGradlePath, rootGradle, "utf8");
  }

  // 3C. App android/app/build.gradle: Java 21, version sync, Custom Tabs, conditional Firebase FCM
  const appGradlePath = path.join(ANDROID_APP, "build.gradle");
  if (fs.existsSync(appGradlePath)) {
    let appGradle = fs.readFileSync(appGradlePath, "utf8");

    if (verMeta.build_code) {
      appGradle = appGradle.replace(/versionCode\s+\d+/, `versionCode ${Number(verMeta.build_code)}`);
    }
    if (verMeta.latest_version) {
      appGradle = appGradle.replace(/versionName\s+"[^"]+"/, `versionName "${String(verMeta.latest_version)}"`);
    }

    // Ensure Java 21 source/target compatibility for Capacitor 8 + AGP 8.13+
    if (!appGradle.includes("compileOptions")) {
      appGradle = appGradle.replace(
        /defaultConfig\s*\{/,
        `compileOptions {\n        sourceCompatibility JavaVersion.VERSION_21\n        targetCompatibility JavaVersion.VERSION_21\n    }\n    defaultConfig {`
      );
    } else {
      appGradle = appGradle.replace(/JavaVersion\.VERSION_\d+/g, "JavaVersion.VERSION_21");
    }

    // Ensure androidx.browser (Chrome Custom Tabs for OAuth) & SplashScreen dependencies exist
    if (!appGradle.includes("androidx.browser:browser")) {
      appGradle = appGradle.replace(
        /dependencies\s*\{/,
        `dependencies {\n    implementation "androidx.browser:browser:1.8.0"\n    implementation "androidx.core:core-splashscreen:1.0.1"`
      );
    }

    // Safely apply com.google.gms.google-services whenever google-services.json exists
    if (!appGradle.includes("tournyx-fcm-auto-apply")) {
      appGradle += `
// tournyx-fcm-auto-apply
try {
    def servicesJSON = file('google-services.json')
    if (servicesJSON.exists() && servicesJSON.text) {
        apply plugin: 'com.google.gms.google-services'
    }
} catch(Exception e) {
    logger.info("google-services.json not found — skipping Google Services plugin for local debug.")
}
`;
    }

    fs.writeFileSync(appGradlePath, appGradle, "utf8");
  }

  // Also copy root google-services.json into android/app/ if present
  const rootGms = path.join(ROOT, "google-services.json");
  const appGms = path.join(ANDROID_APP, "google-services.json");
  if (fs.existsSync(rootGms) && !fs.existsSync(appGms)) {
    fs.copyFileSync(rootGms, appGms);
    console.log("[patch-native] Copied root google-services.json -> android/app/google-services.json (FCM ACTIVE)");
  }

  console.log(`[patch-native] Patched Android Gradle (API 36, Java 21, v${verMeta.latest_version} / ${verMeta.build_code})`);
}

// =========================================================================
// 4. ANDROID FOREGROUND VOICE & SCREEN-SHARE PROJECTION SERVICE
// =========================================================================
function writeTournyxVoiceServiceJava() {
  const serviceJava = `package ${APP_ID};

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class TournyxVoiceService extends Service {
    public static final String CHANNEL_ID = "tournyx_voice_live_v13";
    public static final int NOTIF_ID = 7071;

    public static final String ACTION_START = "in.tournyx.app.VOICE_START";
    public static final String ACTION_UPDATE = "in.tournyx.app.VOICE_UPDATE";
    public static final String ACTION_STOP = "in.tournyx.app.VOICE_STOP";
    public static final String ACTION_ENABLE_PROJECTION = "in.tournyx.app.VOICE_ENABLE_PROJECTION";
    public static final String ACTION_DISABLE_PROJECTION = "in.tournyx.app.VOICE_DISABLE_PROJECTION";

    public static final String ACTION_TOGGLE_MUTE = "in.tournyx.app.VOICE_TOGGLE_MUTE";
    public static final String ACTION_TOGGLE_SPEAKER = "in.tournyx.app.VOICE_TOGGLE_SPEAKER";
    public static final String ACTION_HANG_UP = "in.tournyx.app.VOICE_HANG_UP";
    public static final String ACTION_OPEN_ROOM = "in.tournyx.app.VOICE_OPEN_ROOM";
    public static final String ACTION_VOICE_UI_EVENT = "in.tournyx.app.VOICE_UI_EVENT";

    public static volatile boolean isVoiceRunning = false;
    public static volatile boolean isProjectionRunning = false;

    private String currentRoom = "Tournyx Squad Voice";
    private boolean isMuted = false;
    private boolean isSpeaker = true;

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (action == null) action = ACTION_START;

        if (ACTION_STOP.equals(action)) {
            isVoiceRunning = false;
            isProjectionRunning = false;
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_MUTE.equals(action)) {
            isMuted = !isMuted;
            broadcastUiAction("mute");
            promoteForeground(isProjectionRunning);
            return START_STICKY;
        }

        if (ACTION_TOGGLE_SPEAKER.equals(action)) {
            isSpeaker = !isSpeaker;
            broadcastUiAction("speaker");
            promoteForeground(isProjectionRunning);
            return START_STICKY;
        }

        if (ACTION_HANG_UP.equals(action)) {
            isVoiceRunning = false;
            isProjectionRunning = false;
            broadcastUiAction("leave");
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_OPEN_ROOM.equals(action)) {
            Intent open = new Intent(this, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            open.putExtra("deep_page", "clans.html");
            startActivity(open);
            broadcastUiAction("open_room");
            return START_STICKY;
        }

        if (intent != null && intent.hasExtra("room")) {
            String r = intent.getStringExtra("room");
            if (r != null && !r.trim().isEmpty()) currentRoom = r.trim();
        }
        if (intent != null && intent.hasExtra("muted")) {
            isMuted = intent.getBooleanExtra("muted", isMuted);
        }
        if (intent != null && intent.hasExtra("speaker")) {
            isSpeaker = intent.getBooleanExtra("speaker", isSpeaker);
        }

        if (ACTION_ENABLE_PROJECTION.equals(action)) {
            isVoiceRunning = true;
            isProjectionRunning = true;
            promoteForeground(true);
            return START_STICKY;
        }

        if (ACTION_DISABLE_PROJECTION.equals(action)) {
            isProjectionRunning = false;
            if (isVoiceRunning) {
                promoteForeground(false);
            } else {
                stopForegroundCompat();
                stopSelf();
            }
            return START_STICKY;
        }

        isVoiceRunning = true;
        promoteForeground(isProjectionRunning);
        return START_STICKY;
    }

    private void promoteForeground(boolean includeProjection) {
        ensureChannel();
        Notification notif = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                int fgsType = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                if (includeProjection) {
                    fgsType |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
                }
                startForeground(NOTIF_ID, notif, fgsType);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception e) {
            try {
                startForeground(NOTIF_ID, notif);
            } catch (Exception ignored) {}
        }
    }

    private void stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {}
    }

    private void broadcastUiAction(String act) {
        try {
            Intent b = new Intent(ACTION_VOICE_UI_EVENT);
            b.setPackage(getPackageName());
            b.putExtra("action", act);
            b.putExtra("muted", isMuted);
            b.putExtra("speaker", isSpeaker);
            sendBroadcast(b);
        } catch (Exception ignored) {}
    }

    private PendingIntent makeServicePi(String action, int reqCode) {
        Intent i = new Intent(this, TournyxVoiceService.class);
        i.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    private Notification buildNotification() {
        String status = (isProjectionRunning ? "Screen Live • " : "")
            + (isMuted ? "Mic Muted" : "Mic Live")
            + " • "
            + (isSpeaker ? "Speaker" : "Earpiece");

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(currentRoom)
            .setContentText(status)
            .setOngoing(true)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setContentIntent(makeServicePi(ACTION_OPEN_ROOM, 10))
            .addAction(0, isMuted ? "Unmute" : "Mute", makeServicePi(ACTION_TOGGLE_MUTE, 11))
            .addAction(0, isSpeaker ? "Earpiece" : "Speaker", makeServicePi(ACTION_TOGGLE_SPEAKER, 12))
            .addAction(0, "Hang Up", makeServicePi(ACTION_HANG_UP, 13))
            .build();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Tournyx Squad Voice & Screen Share",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Keeps your Clan Voice & Screen Share active while gaming");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    @Override
    public void onDestroy() {
        isVoiceRunning = false;
        isProjectionRunning = false;
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

  writeFile(path.join(ANDROID_JAVA_DIR, "TournyxVoiceService.java"), serviceJava);
  console.log("[patch-native] Wrote TournyxVoiceService.java (Android 14–16 Voice + Projection FGS)");
}

// =========================================================================
// 5. iOS PATCHER (Info.plist + PrivacyInfo.xcprivacy + APNs AppDelegate)
// =========================================================================
function patchIosNative() {
  if (!fs.existsSync(IOS_APP)) {
    console.warn("[patch-native] ios/App/App not found — skipping iOS patch.");
    return;
  }

  // 5A. Mandatory App Store Privacy Manifest (PrivacyInfo.xcprivacy)
  const privacyXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>NSPrivacyTracking</key>
    <false/>
    <key>NSPrivacyTrackingDomains</key>
    <array/>
    <key>NSPrivacyCollectedDataTypes</key>
    <array/>
    <key>NSPrivacyAccessedAPITypes</key>
    <array>
        <dict>
            <key>NSPrivacyAccessedAPIType</key>
            <string>NSPrivacyAccessedAPICategoryUserDefaults</string>
            <key>NSPrivacyAccessedAPITypeReasons</key>
            <array>
                <string>CA92.1</string>
            </array>
        </dict>
        <dict>
            <key>NSPrivacyAccessedAPIType</key>
            <string>NSPrivacyAccessedAPICategoryFileTimestamp</string>
            <key>NSPrivacyAccessedAPITypeReasons</key>
            <array>
                <string>C617.1</string>
            </array>
        </dict>
    </array>
</dict>
</plist>
`;
  writeFile(path.join(IOS_APP, "PrivacyInfo.xcprivacy"), privacyXml);

  // 5B. Info.plist permissions, URL schemes, Background Audio/Push & Game Launchers
  const plistPath = path.join(IOS_APP, "Info.plist");
  if (fs.existsSync(plistPath)) {
    let plist = fs.readFileSync(plistPath, "utf8");
    const additions = [];

    const addKeyIfMissing = (key, valueXml) => {
      if (!plist.includes(`<key>${key}</key>`)) {
        additions.push(`    <key>${key}</key>\n    ${valueXml}`);
      }
    };

    addKeyIfMissing("NSMicrophoneUsageDescription", "<string>Tournyx Esports uses your microphone for live Clan Squad Voice rooms.</string>");
    addKeyIfMissing("NSCameraUsageDescription", "<string>Tournyx Esports uses your camera to capture profile avatars and clutch media.</string>");
    addKeyIfMissing("NSLocationWhenInUseUsageDescription", "<string>Tournyx Esports verifies regional tournament eligibility using your location.</string>");
    addKeyIfMissing("NSPhotoLibraryUsageDescription", "<string>Tournyx Esports accesses your photo library to upload Clutch Reels and match screenshots.</string>");
    addKeyIfMissing("NSPhotoLibraryAddUsageDescription", "<string>Tournyx Esports saves your Arena Passes and tournament tickets to Photos.</string>");
    addKeyIfMissing("ITSAppUsesNonExemptEncryption", "<false/>");
    addKeyIfMissing(
      "UIBackgroundModes",
      "<array>\n        <string>audio</string>\n        <string>remote-notification</string>\n    </array>"
    );
    addKeyIfMissing(
      "LSApplicationQueriesSchemes",
      "<array>\n        <string>freefiremax</string>\n        <string>freefireth</string>\n        <string>pubg</string>\n        <string>cod</string>\n        <string>clashroyale</string>\n        <string>whatsapp</string>\n    </array>"
    );
    addKeyIfMissing(
      "CFBundleURLTypes",
      `<array>
        <dict>
            <key>CFBundleURLName</key>
            <string>${APP_ID}</string>
            <key>CFBundleURLSchemes</key>
            <array>
                <string>${APP_ID}</string>
                <string>tournyx</string>
            </array>
        </dict>
    </array>`
    );

    if (additions.length > 0) {
      plist = plist.replace(/<\/dict>\s*<\/plist>/, `${additions.join("\n")}\n</dict>\n</plist>`);
      fs.writeFileSync(plistPath, plist, "utf8");
    }
  }

  // 5C. AppDelegate.swift APNs token forwarding for @capacitor/push-notifications
  const appDelegatePath = path.join(IOS_APP, "AppDelegate.swift");
  if (fs.existsSync(appDelegatePath)) {
    let swift = fs.readFileSync(appDelegatePath, "utf8");
    if (!swift.includes("didRegisterForRemoteNotificationsWithDeviceToken")) {
      const apnsHooks = `
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
`;
      const lastBrace = swift.lastIndexOf("}");
      if (lastBrace > 0) {
        swift = swift.slice(0, lastBrace) + apnsHooks + "\n}\n";
        fs.writeFileSync(appDelegatePath, swift, "utf8");
      }
    }
  }

  console.log("[patch-native] Patched iOS Info.plist, PrivacyInfo.xcprivacy & APNs AppDelegate.swift");
}
// === END PATCH-NATIVE v13.0 PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===

// =========================================================================
// 6. ANDROID MAINACTIVITY.JAVA (CAPACITOR 8 / API 36 / FORCED NOTIFS / SCREEN SHARE)
// =========================================================================
function writeMainActivityJava() {
  const mainActivityJava = `package ${APP_ID};

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_NAME = "tournyx_native_prefs_v13";
    private static final String KEY_NOTIF_ASKED = "tx_notif_perm_asked";

    private static final String ROOM_CHANNEL_ID = "${ROOM_CHANNEL_ID}";
    private static final String ALERTS_CHANNEL_ID = "${ALERTS_CHANNEL_ID}";
    private static final int ROOM_PIN_NOTIF_ID = 7082;
    private static final int WELCOME_NOTIF_ID = 7083;
    private static final int WELCOME_BACK_NOTIF_ID = 7084;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean pendingLocationAfterPerm = false;
    private boolean voiceReceiverRegistered = false;

    // Fullscreen HTML5 Video State
    private View customVideoView = null;
    private WebChromeClient.CustomViewCallback customVideoCallback = null;
    private FrameLayout fullscreenContainer = null;

    // Adaptive Smooth Screen Share (540p @ ~15fps — low IPC overhead + 500ms busy watchdog)
    private volatile int shareMaxShortSide = 540;
    private volatile long shareFrameIntervalMs = 66L;
    private volatile int shareJpegQuality = 62;
    private volatile boolean shareFrameBusy = false;
    private volatile long shareBusySinceMs = 0L;
    private volatile long lastFrameSentMs = 0L;
    private int captureWidth = 540;
    private int captureHeight = 960;

    private MediaProjection mediaProjection = null;
    private VirtualDisplay virtualDisplay = null;
    private ImageReader imageReader = null;
    private HandlerThread captureThread = null;
    private Handler captureHandler = null;

    // Android 10+ Internal Game Audio Capture (PCM16 48kHz Mono -> WebRTC Track)
    private volatile boolean streamDeviceAudioEnabled = true;
    private volatile boolean audioCaptureRunning = false;
    private AudioRecord internalAudioRecord = null;
    private Thread internalAudioThread = null;

    private ActivityResultLauncher<String[]> multiPermLauncher;
    private ActivityResultLauncher<String> notifPermLauncher;
    private ActivityResultLauncher<Intent> screenShareLauncher;

    private final BroadcastReceiver voiceActionReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent == null || !TournyxVoiceService.ACTION_VOICE_UI_EVENT.equals(intent.getAction())) return;
            try {
                String act = intent.getStringExtra("action");
                boolean muted = intent.getBooleanExtra("muted", false);
                boolean speaker = intent.getBooleanExtra("speaker", true);
                if ("speaker".equals(act)) {
                    applySpeakerphoneRouting(speaker);
                }
                JSONObject payload = new JSONObject();
                payload.put("action", act != null ? act : "");
                payload.put("muted", muted);
                payload.put("speaker", speaker);
                dispatchJsEvent("tournyx:native-voice-action", payload.toString());
            } catch (Exception ignored) {}
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerActivityLaunchers();
        super.onCreate(savedInstanceState);

        ensureNotificationChannels();
        applyWindowDarkChrome();
        configureWebViewEngine();
        registerVoiceBroadcastReceiver();

        forwardDeepLinkIfPresent(getIntent(), 750L);
        forwardDeepPageIfPresent(getIntent(), 950L);
    }

    private void registerActivityLaunchers() {
        multiPermLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestMultiplePermissions(),
            (Map<String, Boolean> result) -> {
                try {
                    JSONObject obj = new JSONObject();
                    for (Map.Entry<String, Boolean> entry : result.entrySet()) {
                        obj.put(entry.getKey(), Boolean.TRUE.equals(entry.getValue()));
                    }
                    obj.put("notificationsGranted", hasNotificationPermissionInternal());
                    dispatchJsEvent("tournyx:permissions-result", obj.toString());
                } catch (Exception ignored) {}

                if (pendingLocationAfterPerm) {
                    pendingLocationAfterPerm = false;
                    if (hasLocationPermissionInternal()) {
                        fetchAndroidLocationInternal();
                    } else {
                        dispatchLocationError(1, "Location permission denied. Enable it in App Settings.");
                    }
                }
            }
        );

        notifPermLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            (Boolean granted) -> {
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("granted", Boolean.TRUE.equals(granted));
                    obj.put("state", getNotificationPermissionStateInternal());
                    dispatchJsEvent("tournyx:notification-permission", obj.toString());
                } catch (Exception ignored) {}
            }
        );

        screenShareLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            (result) -> {
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    final int rc = result.getResultCode();
                    final Intent projectionData = result.getData();

                    // Android 14–16 Requirement: Promote FGS with MEDIA_PROJECTION AFTER consent, BEFORE getMediaProjection()
                    try {
                        Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                        svc.setAction(TournyxVoiceService.ACTION_ENABLE_PROJECTION);
                        ContextCompat.startForegroundService(MainActivity.this, svc);
                    } catch (Exception ignored) {}

                    mainHandler.postDelayed(() -> startMediaProjectionCapture(rc, projectionData), 180L);
                } else {
                    dispatchJsEvent("tournyx:screen-share-denied", "{}");
                }
            }
        );
    }

    private void applyWindowDarkChrome() {
        try {
            getWindow().setBackgroundDrawableResource(android.R.color.black);
            getWindow().setStatusBarColor(Color.BLACK);
            getWindow().setNavigationBarColor(Color.BLACK);
            applyHighRefreshRateInternal(true);
        } catch (Exception ignored) {}
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebViewEngine() {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        WebView wv = this.bridge.getWebView();
        wv.setBackgroundColor(Color.BLACK);
        wv.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        WebSettings settings = wv.getSettings();
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        wv.addJavascriptInterface(new TournyxNativeJsBridge(), "TournyxAndroidBridge");

        // Subclass Capacitor's BridgeWebChromeClient so <input type="file"> & camera uploads keep working!
        wv.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                mainHandler.post(() -> {
                    try {
                        request.grant(request.getResources());
                    } catch (Exception e) {
                        try { request.deny(); } catch (Exception ignored) {}
                    }
                });
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customVideoView != null) {
                    onHideCustomView();
                    return;
                }
                customVideoView = view;
                customVideoCallback = callback;
                fullscreenContainer = new FrameLayout(MainActivity.this);
                fullscreenContainer.setBackgroundColor(Color.BLACK);
                fullscreenContainer.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));
                ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                decor.addView(fullscreenContainer, new ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            }

            @Override
            public void onHideCustomView() {
                if (customVideoView == null) return;
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                if (fullscreenContainer != null) {
                    decor.removeView(fullscreenContainer);
                    fullscreenContainer = null;
                }
                customVideoView = null;
                if (customVideoCallback != null) {
                    try { customVideoCallback.onCustomViewHidden(); } catch (Exception ignored) {}
                    customVideoCallback = null;
                }
            }
        });
    }

    private void registerVoiceBroadcastReceiver() {
        if (voiceReceiverRegistered) return;
        try {
            IntentFilter filter = new IntentFilter(TournyxVoiceService.ACTION_VOICE_UI_EVENT);
            ContextCompat.registerReceiver(this, voiceActionReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
            voiceReceiverRegistered = true;
        } catch (Exception ignored) {}
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        forwardDeepLinkIfPresent(intent, 220L);
        forwardDeepPageIfPresent(intent, 220L);
    }

    @Override
    public void onDestroy() {
        stopScreenShareInternal();
        if (voiceReceiverRegistered) {
            try { unregisterReceiver(voiceActionReceiver); } catch (Exception ignored) {}
            voiceReceiverRegistered = false;
        }
        super.onDestroy();
    }

    // =========================================================================
    // DEEP LINKS & NOTIFICATION TAP ROUTING (LOCAL + KILLED-APP FCM EXTRAS)
    // =========================================================================
    private void forwardDeepLinkIfPresent(Intent incoming, long delayMs) {
        if (incoming == null) return;
        Uri data = incoming.getData();
        if (data == null) return;
        String rawUrl = data.toString();
        if (rawUrl == null || rawUrl.trim().isEmpty()) return;
        String safeUrl = JSONObject.quote(rawUrl.trim());
        mainHandler.postDelayed(() -> {
            if (this.bridge == null || this.bridge.getWebView() == null) return;
            String js = "(function txDl(n){if(window.TournyxShell&&window.TournyxShell.handleDeepLink){window.TournyxShell.handleDeepLink("
                + safeUrl + ");}else if(n>0){setTimeout(function(){txDl(n-1);},180);}})(30);";
            this.bridge.getWebView().evaluateJavascript(js, null);
        }, delayMs);
    }

    private void forwardDeepPageIfPresent(Intent incoming, long delayMs) {
        if (incoming == null) return;
        String page = incoming.getStringExtra("deep_page");
        if (page == null || page.trim().isEmpty()) page = incoming.getStringExtra("target_page");
        if (page == null || page.trim().isEmpty()) page = incoming.getStringExtra("page");
        if (page == null || page.trim().isEmpty()) page = incoming.getStringExtra("url");
        if (page == null || page.trim().isEmpty()) return;

        // Clear consumed extras so screen rotations do not re-trigger old taps
        incoming.removeExtra("deep_page");
        incoming.removeExtra("target_page");
        incoming.removeExtra("page");

        String safePage = JSONObject.quote(page.trim());
        mainHandler.postDelayed(() -> {
            if (this.bridge == null || this.bridge.getWebView() == null) return;
            String js = "(function txNav(n){if(window.TournyxShell&&window.TournyxShell.navigate){window.TournyxShell.navigate("
                + safePage + ");}else if(n>0){setTimeout(function(){txNav(n-1);},180);}})(30);";
            this.bridge.getWebView().evaluateJavascript(js, null);
        }, delayMs);
    }

    // =========================================================================
    // NOTIFICATION CHANNELS + FORCED ANDROID 13–16 PERMISSION FLOW
    // =========================================================================
    private void ensureNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            NotificationChannel roomCh = new NotificationChannel(
                ROOM_CHANNEL_ID, "Tournyx Arena & Room Vault", NotificationManager.IMPORTANCE_HIGH
            );
            roomCh.setDescription("60-second Room Password banners, Welcome & Welcome Back arena notifications");
            nm.createNotificationChannel(roomCh);

            NotificationChannel alertsCh = new NotificationChannel(
                ALERTS_CHANNEL_ID, "Tournyx Live Alerts (Voice, Chat & Rewards)", NotificationManager.IMPORTANCE_HIGH
            );
            alertsCh.setDescription("Instant heads-up alerts for Clan Voice rooms, Messages, Scrims & Claimed Points");
            alertsCh.enableVibration(true);
            alertsCh.setShowBadge(true);
            nm.createNotificationChannel(alertsCh);
        }
    }

    private boolean hasNotificationPermissionInternal() {
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 33) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private String getNotificationPermissionStateInternal() {
        if (hasNotificationPermissionInternal()) return "granted";
        if (Build.VERSION.SDK_INT < 33) return "denied_forever";
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean askedBefore = prefs.getBoolean(KEY_NOTIF_ASKED, false);
        boolean canShowRationale = ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS);
        if (askedBefore && !canShowRationale) return "denied_forever";
        return "prompt";
    }

    private void openAppNotificationSettingsInternal() {
        try {
            Intent intent = new Intent();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            } else {
                intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.fromParts("package", getPackageName(), null));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {}
    }

    private void showNativeNotificationWithTarget(int id, String channelId, String title, String body, String targetPage, long timeoutMs) {
        try {
            if (!hasNotificationPermissionInternal()) return;
            ensureNotificationChannels();

            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            if (targetPage != null && !targetPage.trim().isEmpty()) {
                openIntent.putExtra("deep_page", targetPage.trim());
            }
            PendingIntent openPi = PendingIntent.getActivity(this, id, openIntent, piFlags);

            NotificationCompat.Builder b = new NotificationCompat.Builder(this, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setColor(Color.parseColor("#38BDF8"))
                .setContentTitle(title != null ? title : "Tournyx Esports")
                .setContentText(body != null ? body : "")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setAutoCancel(true)
                .setContentIntent(openPi);
            if (timeoutMs > 0) b.setTimeoutAfter(timeoutMs);

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(id, b.build());
        } catch (Exception ignored) {}
    }

    // =========================================================================
    // NATIVE ANDROID GEOLOCATION
    // =========================================================================
    private boolean hasLocationPermissionInternal() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @SuppressLint("MissingPermission")
    private void fetchAndroidLocationInternal() {
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) {
                dispatchLocationError(2, "Location service unavailable.");
                return;
            }
            Location best = null;
            for (String p : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            if (best != null && (System.currentTimeMillis() - best.getTime()) < 180000L) {
                dispatchLocationSuccess(best);
                return;
            }
            String provider = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
                ? LocationManager.NETWORK_PROVIDER
                : (lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ? LocationManager.GPS_PROVIDER : null);
            if (provider == null) {
                if (best != null) dispatchLocationSuccess(best);
                else dispatchLocationError(2, "Please turn on Device Location (GPS).");
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                lm.getCurrentLocation(provider, null, getMainExecutor(), loc -> {
                    if (loc != null) dispatchLocationSuccess(loc);
                    else dispatchLocationError(3, "Unable to acquire GPS fix. Please retry.");
                });
            } else {
                lm.requestSingleUpdate(provider, new LocationListener() {
                    @Override public void onLocationChanged(Location loc) { dispatchLocationSuccess(loc); }
                    @Override public void onStatusChanged(String p, int s, Bundle e) {}
                    @Override public void onProviderEnabled(String p) {}
                    @Override public void onProviderDisabled(String p) {}
                }, Looper.getMainLooper());
            }
        } catch (Exception e) {
            dispatchLocationError(2, "Failed to read device location.");
        }
    }

    private void dispatchLocationSuccess(Location loc) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("latitude", loc.getLatitude());
            obj.put("longitude", loc.getLongitude());
            obj.put("accuracy", loc.getAccuracy());
            obj.put("timestamp", loc.getTime());
            dispatchJsEvent("tournyx:native-location", obj.toString());
        } catch (Exception ignored) {}
    }

    private void dispatchLocationError(int code, String msg) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("code", code);
            obj.put("message", msg);
            dispatchJsEvent("tournyx:native-location-error", obj.toString());
        } catch (Exception ignored) {}
    }

    // =========================================================================
    // 120Hz/144Hz DISPLAY MODE + AUDIO ROUTING
    // =========================================================================
    private float getActiveRefreshRateHz() {
        try {
            Display d = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? getDisplay()
                : getWindowManager().getDefaultDisplay();
            if (d != null) return d.getRefreshRate();
        } catch (Exception ignored) {}
        return 60.0f;
    }

    private void applyHighRefreshRateInternal(boolean enableHighHz) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        mainHandler.post(() -> {
            try {
                Display d = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? getDisplay()
                    : getWindowManager().getDefaultDisplay();
                if (d == null) return;
                Display.Mode[] modes = d.getSupportedModes();
                Display.Mode chosen = d.getMode();
                for (Display.Mode m : modes) {
                    if (m.getPhysicalWidth() == chosen.getPhysicalWidth()
                        && m.getPhysicalHeight() == chosen.getPhysicalHeight()) {
                        if (enableHighHz && m.getRefreshRate() > chosen.getRefreshRate()) chosen = m;
                        else if (!enableHighHz && m.getRefreshRate() >= 59.0f && m.getRefreshRate() < chosen.getRefreshRate()) chosen = m;
                    }
                }
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                if (lp.preferredDisplayModeId != chosen.getModeId()) {
                    lp.preferredDisplayModeId = chosen.getModeId();
                    getWindow().setAttributes(lp);
                }
            } catch (Exception ignored) {}
        });
    }

    private void applySpeakerphoneRouting(boolean speakerOn) {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            am.setSpeakerphoneOn(speakerOn);
        } catch (Exception ignored) {}
    }

    // =========================================================================
    // FIXED 540P @ 15FPS SCREEN SHARE + INTERNAL GAME AUDIO (ANDROID 10–16)
    // =========================================================================
    private void startMediaProjectionCapture(int resultCode, Intent data) {
        try {
            stopScreenShareInternal();
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) { dispatchJsEvent("tournyx:screen-share-denied", "{}"); return; }
            mediaProjection = mpm.getMediaProjection(resultCode, data);
            if (mediaProjection == null) { dispatchJsEvent("tournyx:screen-share-denied", "{}"); return; }

            DisplayMetrics dm = getResources().getDisplayMetrics();
            int shortSide = Math.max(1, Math.min(dm.widthPixels, dm.heightPixels));
            float scale = Math.min(1.0f, (float) shareMaxShortSide / shortSide);
            captureWidth = Math.max(360, ((int) (dm.widthPixels * scale)) & ~1);
            captureHeight = Math.max(360, ((int) (dm.heightPixels * scale)) & ~1);
            int density = dm.densityDpi;

            captureThread = new HandlerThread("TournyxScreenCapture");
            captureThread.start();
            captureHandler = new Handler(captureThread.getLooper());

            mediaProjection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() { mainHandler.post(MainActivity.this::stopScreenShareInternal); }
            }, captureHandler);

            final ByteArrayOutputStream reusableBaos = new ByteArrayOutputStream(65536);

            imageReader = ImageReader.newInstance(captureWidth, captureHeight, PixelFormat.RGBA_8888, 2);
            imageReader.setOnImageAvailableListener(reader -> {
                Image image = null;
                boolean dispatchedAsync = false;
                try {
                    image = reader.acquireLatestImage();
                    if (image == null) return;
                    long now = System.currentTimeMillis();
                    if (now - lastFrameSentMs < shareFrameIntervalMs) return;

                    if (shareFrameBusy && (now - shareBusySinceMs) < 500L) return;
                    shareFrameBusy = true;
                    shareBusySinceMs = now;
                    lastFrameSentMs = now;

                    Image.Plane[] planes = image.getPlanes();
                    ByteBuffer buffer = planes[0].getBuffer();
                    int pixelStride = planes[0].getPixelStride();
                    int rowStride = planes[0].getRowStride();
                    int rowPadding = rowStride - pixelStride * captureWidth;

                    Bitmap padded = Bitmap.createBitmap(
                        captureWidth + rowPadding / pixelStride, captureHeight, Bitmap.Config.ARGB_8888
                    );
                    padded.copyPixelsFromBuffer(buffer);
                    Bitmap cropped = (rowPadding == 0)
                        ? padded
                        : Bitmap.createBitmap(padded, 0, 0, captureWidth, captureHeight);
                    if (cropped != padded) padded.recycle();

                    reusableBaos.reset();
                    cropped.compress(Bitmap.CompressFormat.JPEG, shareJpegQuality, reusableBaos);
                    cropped.recycle();

                    String b64 = Base64.encodeToString(reusableBaos.toByteArray(), Base64.NO_WRAP);
                    JSONObject framePayload = new JSONObject();
                    framePayload.put("jpg", b64);
                    dispatchedAsync = true;
                    dispatchJsEvent("tournyx:screen-frame", framePayload.toString(), () -> shareFrameBusy = false);
                } catch (Exception ignored) {
                    shareFrameBusy = false;
                } finally {
                    if (image != null) image.close();
                    if (!dispatchedAsync) shareFrameBusy = false;
                }
            }, captureHandler);

            virtualDisplay = mediaProjection.createVirtualDisplay(
                "TournyxScreenShare", captureWidth, captureHeight, density,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, imageReader.getSurface(), null, captureHandler
            );

            if (streamDeviceAudioEnabled) {
                startInternalAudioCapture();
            }

            JSONObject readyPayload = new JSONObject();
            readyPayload.put("width", captureWidth);
            readyPayload.put("height", captureHeight);
            readyPayload.put("deviceAudio", streamDeviceAudioEnabled && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
            dispatchJsEvent("tournyx:screen-share-ready", readyPayload.toString());
        } catch (Exception e) {
            stopScreenShareInternal();
            dispatchJsEvent("tournyx:screen-share-denied", "{}");
        }
    }

    @SuppressLint("MissingPermission")
    private void startInternalAudioCapture() {
        stopInternalAudioCapture();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || mediaProjection == null) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return;

        try {
            AudioPlaybackCaptureConfiguration config = new AudioPlaybackCaptureConfiguration.Builder(mediaProjection)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build();

            int sampleRate = 48000;
            AudioFormat format = new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(sampleRate)
                .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
                .build();

            int minBuf = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            int bufSize = Math.max(minBuf * 2, 7680);

            internalAudioRecord = new AudioRecord.Builder()
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufSize)
                .setAudioPlaybackCaptureConfig(config)
                .build();

            if (internalAudioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
                stopInternalAudioCapture();
                return;
            }

            audioCaptureRunning = true;
            internalAudioRecord.startRecording();
            internalAudioThread = new Thread(() -> {
                byte[] chunk = new byte[3840]; // 40ms @ 48kHz mono PCM16
                while (audioCaptureRunning && internalAudioRecord != null) {
                    try {
                        int read = internalAudioRecord.read(chunk, 0, chunk.length);
                        if (read > 0 && streamDeviceAudioEnabled) {
                            String b64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP);
                            JSONObject p = new JSONObject();
                            p.put("pcm", b64);
                            p.put("sampleRate", sampleRate);
                            dispatchJsEvent("tournyx:screen-audio", p.toString());
                        }
                    } catch (Exception ignored) {
                        break;
                    }
                }
            }, "TournyxGameAudio");
            internalAudioThread.start();
        } catch (Exception e) {
            stopInternalAudioCapture();
        }
    }

    private void stopInternalAudioCapture() {
        audioCaptureRunning = false;
        try { if (internalAudioThread != null) internalAudioThread.interrupt(); } catch (Exception ignored) {}
        internalAudioThread = null;
        try {
            if (internalAudioRecord != null) {
                internalAudioRecord.stop();
                internalAudioRecord.release();
            }
        } catch (Exception ignored) {}
        internalAudioRecord = null;
    }

    private void stopScreenShareInternal() {
        shareFrameBusy = false;
        shareBusySinceMs = 0L;
        TournyxVoiceService.isProjectionRunning = false;
        stopInternalAudioCapture();
        try { if (virtualDisplay != null) virtualDisplay.release(); } catch (Exception ignored) {}
        virtualDisplay = null;
        try { if (imageReader != null) imageReader.close(); } catch (Exception ignored) {}
        imageReader = null;
        try { if (mediaProjection != null) mediaProjection.stop(); } catch (Exception ignored) {}
        mediaProjection = null;
        try { if (captureThread != null) captureThread.quitSafely(); } catch (Exception ignored) {}
        captureThread = null;
        captureHandler = null;
        if (TournyxVoiceService.isVoiceRunning) {
            try {
                Intent svc = new Intent(this, TournyxVoiceService.class);
                svc.setAction(TournyxVoiceService.ACTION_DISABLE_PROJECTION);
                startService(svc);
            } catch (Exception ignored) {}
        }
    }

    // =========================================================================
    // JS EVENT DISPATCHER
    // =========================================================================
    private void dispatchJsEvent(String eventName, String jsonDetail) {
        dispatchJsEvent(eventName, jsonDetail, null);
    }

    private void dispatchJsEvent(String eventName, String jsonDetail, Runnable onComplete) {
        final String safeEvent = JSONObject.quote(eventName);
        final String payload = (jsonDetail == null || jsonDetail.isEmpty()) ? "{}" : jsonDetail;
        final String js = "(function(){try{window.dispatchEvent(new CustomEvent(" + safeEvent + ",{detail:" + payload + "}));}catch(e){}})();";
        mainHandler.post(() -> {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().evaluateJavascript(js, val -> {
                    if (onComplete != null) onComplete.run();
                });
            } else if (onComplete != null) {
                onComplete.run();
            }
        });
    }

    // =========================================================================
    // JAVASCRIPT BRIDGE (window.TournyxAndroidBridge)
    // =========================================================================
    private class TournyxNativeJsBridge {

        @JavascriptInterface
        public int getVersionCode() {
            try {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? (int) pi.getLongVersionCode()
                    : pi.versionCode;
            } catch (Exception e) {
                return 1300;
            }
        }

        @JavascriptInterface
        public String getGameEngineBoostInfo() {
            try {
                float hz = getActiveRefreshRateHz();
                JSONObject o = new JSONObject();
                o.put("refreshRate", Math.round(hz));
                o.put("gameMode", hz >= 88.0f ? "120FPS_ULTRA" : "60FPS_SMOOTH");
                o.put("hardwareAccelerated", true);
                o.put("apiLevel", Build.VERSION.SDK_INT);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void setHighRefreshRate(boolean enableHighHz) {
            applyHighRefreshRateInternal(enableHighHz);
        }

        @JavascriptInterface
        public void setSecureScreen(boolean secure) {
            mainHandler.post(() -> {
                try {
                    if (secure) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public boolean isFirebaseConfigured() {
            try {
                int resId = getResources().getIdentifier("google_app_id", "string", getPackageName());
                if (resId == 0) return false;
                String appId = getString(resId);
                return appId != null && !appId.trim().isEmpty();
            } catch (Exception e) {
                return false;
            }
        }

        // --- FORCED ANDROID 13+ NOTIFICATION PERMISSION BRIDGE ---
        @JavascriptInterface
        public boolean hasNotificationPermission() {
            return hasNotificationPermissionInternal();
        }

        @JavascriptInterface
        public String getNotificationPermissionState() {
            return getNotificationPermissionStateInternal();
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            mainHandler.post(MainActivity.this::openAppNotificationSettingsInternal);
        }

        @JavascriptInterface
        public void requestNotificationPermission(boolean openSettingsIfBlocked) {
            mainHandler.post(() -> {
                if (hasNotificationPermissionInternal()) {
                    try {
                        JSONObject obj = new JSONObject();
                        obj.put("granted", true);
                        obj.put("state", "granted");
                        dispatchJsEvent("tournyx:notification-permission", obj.toString());
                    } catch (Exception ignored) {}
                    return;
                }
                if (Build.VERSION.SDK_INT >= 33) {
                    String state = getNotificationPermissionStateInternal();
                    if ("denied_forever".equals(state)) {
                        if (openSettingsIfBlocked) openAppNotificationSettingsInternal();
                        return;
                    }
                    getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putBoolean(KEY_NOTIF_ASKED, true).apply();
                    notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS);
                } else if (openSettingsIfBlocked) {
                    openAppNotificationSettingsInternal();
                }
            });
        }

        @JavascriptInterface
        public void requestAllAppPermissions() {
            mainHandler.post(() -> {
                List<String> needed = new ArrayList<>();
                if (Build.VERSION.SDK_INT >= 33
                    && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putBoolean(KEY_NOTIF_ASKED, true).apply();
                    needed.add(Manifest.permission.POST_NOTIFICATIONS);
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.RECORD_AUDIO);
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
                    needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.CAMERA);
                }
                if (!needed.isEmpty()) {
                    multiPermLauncher.launch(needed.toArray(new String[0]));
                }
            });
        }

        // --- NOTIFICATIONS (WELCOME, WELCOME BACK, ROOM PIN, GENERAL DEEP-LINK ALERTS) ---
        @JavascriptInterface
        public void showWelcomeNotification(String title, String body) {
            mainHandler.post(() -> showNativeNotificationWithTarget(WELCOME_NOTIF_ID, ROOM_CHANNEL_ID, title, body, "index.html", 0L));
        }

        @JavascriptInterface
        public void showWelcomeBackNotification(String title, String body) {
            mainHandler.post(() -> showNativeNotificationWithTarget(WELCOME_BACK_NOTIF_ID, ROOM_CHANNEL_ID, title, body, "index.html", 0L));
        }

        @JavascriptInterface
        public void showAppNotification(String title, String body, String targetPage, String tag) {
            int notifId = (tag != null && !tag.trim().isEmpty())
                ? (8000 + Math.abs(tag.trim().hashCode() % 1000))
                : (int) (8000 + (System.currentTimeMillis() % 1000));
            mainHandler.post(() -> showNativeNotificationWithTarget(notifId, ALERTS_CHANNEL_ID, title, body, targetPage, 0L));
        }

        @JavascriptInterface
        public void pinRoomPassword(String game, String roomId, String roomPass, String slotLabel) {
            String t = (game != null && !game.isEmpty() ? game : "Match") + " Room Unlocked"
                + (slotLabel != null && !slotLabel.isEmpty() ? " • " + slotLabel : "");
            String b = "ID: " + (roomId != null ? roomId : "") + "  |  PASS: " + (roomPass != null ? roomPass : "NONE");
            mainHandler.post(() -> showNativeNotificationWithTarget(ROOM_PIN_NOTIF_ID, ROOM_CHANNEL_ID, t, b, "matches.html", 60000L));
        }

        // --- GEOLOCATION ---
        @JavascriptInterface
        public boolean hasLocationAccess() {
            return hasLocationPermissionInternal();
        }

        @JavascriptInterface
        public void requestLocationAndFetch() {
            mainHandler.post(() -> {
                if (hasLocationPermissionInternal()) {
                    fetchAndroidLocationInternal();
                } else {
                    pendingLocationAfterPerm = true;
                    multiPermLauncher.launch(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    });
                }
            });
        }

        // --- VOICE & SCREEN SHARE ---
        @JavascriptInterface
        public boolean isVoiceServiceActive() {
            return TournyxVoiceService.isVoiceRunning;
        }

        @JavascriptInterface
        public void startVoiceService(String roomName) {
            mainHandler.post(() -> {
                try {
                    Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                    svc.setAction(TournyxVoiceService.ACTION_START);
                    svc.putExtra("room", roomName != null ? roomName : "Tournyx Squad Voice");
                    ContextCompat.startForegroundService(MainActivity.this, svc);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void updateVoiceService(String roomName, boolean muted, boolean speaker) {
            mainHandler.post(() -> {
                try {
                    applySpeakerphoneRouting(speaker);
                    Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                    svc.setAction(TournyxVoiceService.ACTION_UPDATE);
                    svc.putExtra("room", roomName != null ? roomName : "Tournyx Squad Voice");
                    svc.putExtra("muted", muted);
                    svc.putExtra("speaker", speaker);
                    startService(svc);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void stopVoiceService() {
            mainHandler.post(() -> {
                stopScreenShareInternal();
                try {
                    Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                    svc.setAction(TournyxVoiceService.ACTION_STOP);
                    startService(svc);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void setSpeakerphone(boolean speakerOn) {
            mainHandler.post(() -> applySpeakerphoneRouting(speakerOn));
        }

        @JavascriptInterface
        public void setStreamDeviceAudio(boolean enabled) {
            streamDeviceAudioEnabled = enabled;
        }

        @JavascriptInterface
        public void setScreenShareProfile(int maxShortSide, int frameIntervalMs, int jpegQuality) {
            shareMaxShortSide = Math.max(360, Math.min(720, maxShortSide));
            shareFrameIntervalMs = Math.max(55L, Math.min(200L, frameIntervalMs));
            shareJpegQuality = Math.max(45, Math.min(80, jpegQuality));
        }

        @JavascriptInterface
        public void requestScreenShare() {
            mainHandler.post(() -> {
                try {
                    MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
                    if (mpm == null) {
                        dispatchJsEvent("tournyx:screen-share-denied", "{}");
                        return;
                    }
                    screenShareLauncher.launch(mpm.createScreenCaptureIntent());
                } catch (Exception e) {
                    dispatchJsEvent("tournyx:screen-share-denied", "{}");
                }
            });
        }

        @JavascriptInterface
        public void stopScreenShare() {
            mainHandler.post(MainActivity.this::stopScreenShareInternal);
        }

        // --- OAUTH, EXTERNAL LINKS, GAMES, FULLSCREEN & FILE DOWNLOADS ---
        @JavascriptInterface
        public void openOAuthUrl(String url) {
            mainHandler.post(() -> {
                try {
                    CustomTabColorSchemeParams dark = new CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(Color.BLACK)
                        .build();
                    CustomTabsIntent cti = new CustomTabsIntent.Builder()
                        .setDefaultColorSchemeParams(dark)
                        .setShowTitle(true)
                        .build();
                    cti.launchUrl(MainActivity.this, Uri.parse(url));
                } catch (Exception e) {
                    openExternalUrl(url);
                }
            });
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            mainHandler.post(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public boolean launchGamePackage(String packageName) {
            try {
                if (packageName == null || packageName.trim().isEmpty()) return false;
                Intent launch = getPackageManager().getLaunchIntentForPackage(packageName.trim());
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(launch);
                    return true;
                }
            } catch (Exception ignored) {}
            return false;
        }

        @JavascriptInterface
        public boolean isFullscreenVideoActive() {
            return customVideoView != null;
        }

        @JavascriptInterface
        public void exitFullscreenVideo() {
            mainHandler.post(() -> {
                if (customVideoCallback != null) {
                    try { customVideoCallback.onCustomViewHidden(); } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void moveToBackground() {
            mainHandler.post(() -> {
                try { moveTaskToBack(true); } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public boolean saveBase64File(String filename, String dataUrlOrBase64, String mimeType) {
            try {
                String safeName = (filename != null && !filename.trim().isEmpty() ? filename.trim() : "Tournyx_File.png")
                    .replaceAll("[^a-zA-Z0-9._-]", "_");
                String b64 = dataUrlOrBase64 != null ? dataUrlOrBase64 : "";
                int commaIdx = b64.indexOf(',');
                if (commaIdx >= 0) b64 = b64.substring(commaIdx + 1);
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                String mime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "application/octet-stream";

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Tournyx");
                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) return false;
                    try (OutputStream os = resolver.openOutputStream(uri)) {
                        if (os == null) return false;
                        os.write(bytes);
                    }
                    return true;
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Tournyx");
                    if (!dir.exists()) dir.mkdirs();
                    File out = new File(dir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        fos.write(bytes);
                    }
                    return true;
                }
            } catch (Exception e) {
                return false;
            }
        }
    }
}
`;

  writeFile(path.join(ANDROID_JAVA_DIR, "MainActivity.java"), mainActivityJava);
  console.log("[patch-native] Wrote MainActivity.java (API 36 + Forced Android 13+ Notifs + 540p Screen Share + Deep Links)");
}

// =========================================================================
// 7. ORCHESTRATOR & CLI ENTRYPOINT
// =========================================================================
function patchAndroidNative() {
  if (!fs.existsSync(ANDROID_DIR)) {
    throw new Error("android/ directory not found. Run `npx cap add android` first.");
  }
  patchAndroidManifest();
  patchAndroidSplashAndResources();
  patchAndroidGradle();
  writeTournyxVoiceServiceJava();
  writeMainActivityJava();
}

function main() {
  const target = String(process.argv[2] || "all").trim().toLowerCase();
  if (target === "android" || target === "all") {
    patchAndroidNative();
  }
  if (target === "ios" || target === "all") {
    patchIosNative();
  }
  console.log(`[patch-native] Done (target=${target})`);
}

try {
  main();
} catch (err) {
  console.error("[patch-native] FATAL:", err?.message || err);
  process.exit(1);
}

