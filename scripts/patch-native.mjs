import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const target = (process.argv[2] || "all").toLowerCase();

const ALLOWED_GAME_PACKAGES = [
  "com.dts.freefiremax",
  "com.dts.freefireth",
  "com.pubg.imobile",
  "com.activision.callofduty.shooter",
  "com.supercell.clashroyale",
  "com.whatsapp",
  "com.whatsapp.w4b"
];

function patchAndroid() {
  const manifestPath = path.join(ROOT, "android", "app", "src", "main", "AndroidManifest.xml");
  if (!fs.existsSync(manifestPath)) {
    console.warn("⚠️ Android project not found yet. Run 'npx cap add android' first.");
    return;
  }

  // 0. Remove legacy game_mode_config.xml if present (Prevents OEM Game Mode from killing Tournyx while Free Fire runs!)
  const legacyGameModePath = path.join(ROOT, "android", "app", "src", "main", "res", "xml", "game_mode_config.xml");
  if (fs.existsSync(legacyGameModePath)) {
    try { fs.unlinkSync(legacyGameModePath); } catch (e) {}
  }

  // 1. Patch AndroidManifest.xml (Social App Category + Unrestricted Battery + Low-Latency Wi-Fi + UPI + Verified App Links)
  let xml = fs.readFileSync(manifestPath, "utf8");

  const requiredPermissions = [
    `<uses-permission android:name="android.permission.INTERNET" />`,
    `<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />`,
    `<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />`,
    `<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />`,
    `<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />`,
    `<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />`,
    `<uses-permission android:name="android.permission.RECORD_AUDIO" />`,
    `<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />`,
    `<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />`,
    `<uses-permission android:name="android.permission.CAMERA" />`,
    `<uses-permission android:name="android.permission.VIBRATE" />`,
    `<uses-permission android:name="android.permission.WAKE_LOCK" />`,
    `<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />`,
    `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`,
    `<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />`,
    `<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />`,
    `<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />`,
    `<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />`,
    `<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />`,
    `<uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />`,
    `<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />`
  ];

  const missingPerms = requiredPermissions.filter((line) => {
    const m = line.match(/android:name="([^"]+)"/);
    return m && !xml.includes(m[1]);
  });

  if (missingPerms.length > 0) {
    xml = xml.replace(/<\/manifest>/i, `    ${missingPerms.join("\n    ")}\n</manifest>`);
  }

  // Strip legacy Game Mode classification so Android/OriginOS never treats Tournyx as a background game
  xml = xml.replace(/\s*android:appCategory="game"/gi, ' android:appCategory="social"');
  xml = xml.replace(/\s*android:isGame="true"/gi, "");
  xml = xml.replace(/\s*<meta-data[^>]*android:name="android\.game_mode_config"[^>]*\/>/gi, "");

  if (!xml.includes("android:usesCleartextTraffic")) {
    xml = xml.replace(/<application\b/, '<application android:usesCleartextTraffic="false"');
  }
  if (!xml.includes("android:hardwareAccelerated")) {
    xml = xml.replace(/<application\b/, '<application android:hardwareAccelerated="true"');
  }
  if (!xml.includes("android:allowBackup")) {
    xml = xml.replace(/<application\b/, '<application android:allowBackup="false"');
  }
  if (!xml.includes("android:appCategory")) {
    xml = xml.replace(/<application\b/, '<application android:appCategory="social" android:largeHeap="true"');
  } else if (!xml.includes("android:largeHeap")) {
    xml = xml.replace(/<application\b/, '<application android:largeHeap="true"');
  }
  if (!xml.includes("android.hardware.location.gps")) {
    xml = xml.replace(
      /<\/manifest>/i,
      '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>'
    );
  }

  if (!xml.includes("TournyxVoiceService")) {
    const serviceDecl = `
        <service
            android:name=".TournyxVoiceService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="microphone|mediaPlayback|mediaProjection" />`;
    xml = xml.replace(/<\/application>/i, `${serviceDecl}\n    </application>`);
  }

  if (!xml.includes("com.dts.freefiremax")) {
    const queriesBlock = `
    <queries>
        ${ALLOWED_GAME_PACKAGES.map((pkg) => `<package android:name="${pkg}" />`).join("\n        ")}
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="upi" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="tez" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="phonepe" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="paytmmp" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="bhim" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="https" /></intent>
        <intent><action android:name="android.support.customtabs.action.CustomTabsService" /></intent>
    </queries>`;
    xml = xml.replace(/<\/manifest>/i, `${queriesBlock}\n</manifest>`);
  }

  if (!xml.includes('android:host="tournyx.in"')) {
    const deepLinkFilter = `
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="tournyx.in" />
                <data android:scheme="https" android:host="www.tournyx.in" />
                <data android:scheme="https" android:host="app.tournyx.in" />
            </intent-filter>`;
    xml = xml.replace(/(<\/intent-filter>)/, `$1${deepLinkFilter}`);
  }

  if (!xml.includes('android:scheme="in.tournyx.app"')) {
    const customSchemeFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="in.tournyx.app" android:host="auth" />
                <data android:scheme="in.tournyx.app" android:host="open" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tournyx" />
            </intent-filter>`;
    xml = xml.replace(/(<\/intent-filter>)/, `$1${customSchemeFilter}`);
  }

  fs.writeFileSync(manifestPath, xml, "utf8");
  console.log("✅ Patched AndroidManifest.xml (v12.2: Social Category + Unrestricted Battery + Verified App Links).");

  // 1B. Add Google Play In-App Flexible Update dependency cleanly to android/app/build.gradle
  const appGradlePath = path.join(ROOT, "android", "app", "build.gradle");
  if (fs.existsSync(appGradlePath)) {
    let appGradle = fs.readFileSync(appGradlePath, "utf8");
    if (!appGradle.includes("com.google.android.play:app-update")) {
      appGradle = appGradle.replace(
        /dependencies\s*\{/,
        'dependencies {\n    implementation "com.google.android.play:app-update:2.1.0"'
      );
      fs.writeFileSync(appGradlePath, appGradle, "utf8");
      console.log("✅ Added Google Play AppUpdateManager to android/app/build.gradle.");
    }
  }

  const javaDir = path.join(ROOT, "android", "app", "src", "main", "java", "in", "tournyx", "app");
  fs.mkdirSync(javaDir, { recursive: true });

  // 2. Write TournyxVoiceService.java (v12.2: Immediate FGS + AudioDeviceInfo + Notification Game Audio Toggle)
  const voiceServiceSource = String.raw`package in.tournyx.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class TournyxVoiceService extends Service {
    public static final String CHANNEL_ID = "tournyx_squad_voice_channel";
    public static final int NOTIF_ID = 7071;

    public static final String ACTION_START = "in.tournyx.app.VOICE_START";
    public static final String ACTION_UPDATE = "in.tournyx.app.VOICE_UPDATE";
    public static final String ACTION_ENABLE_PROJECTION = "in.tournyx.app.VOICE_ENABLE_PROJECTION";
    public static final String ACTION_DISABLE_PROJECTION = "in.tournyx.app.VOICE_DISABLE_PROJECTION";
    public static final String ACTION_TOGGLE_MUTE = "in.tournyx.app.VOICE_TOGGLE_MUTE";
    public static final String ACTION_TOGGLE_SPEAKER = "in.tournyx.app.VOICE_TOGGLE_SPEAKER";
    public static final String ACTION_TOGGLE_DEVICE_AUDIO = "in.tournyx.app.VOICE_TOGGLE_DEVICE_AUDIO";
    public static final String ACTION_SET_DEVICE_AUDIO = "in.tournyx.app.VOICE_SET_DEVICE_AUDIO";
    public static final String ACTION_HANGUP = "in.tournyx.app.VOICE_HANGUP";
    public static final String ACTION_STOP = "in.tournyx.app.VOICE_STOP";
    public static final String BROADCAST_VOICE_EVENT = "in.tournyx.app.VOICE_EVENT";

    public static volatile boolean isVoiceRunning = false;
    public static volatile boolean isProjectionRunning = false;
    public static volatile boolean isDeviceAudioEnabled = true;
    public static volatile long hangupCooldownUntilMs = 0L;

    private String roomName = "Tournyx Squad Voice";
    private boolean isMuted = false;
    private boolean isSpeaker = true;
    private boolean isProjectionActive = false;

    private AudioManager audioManager;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) {
            teardownAndStop();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (intent.hasExtra("roomName")) {
            String rn = intent.getStringExtra("roomName");
            if (rn != null && !rn.trim().isEmpty()) roomName = rn.trim();
        }

        if (ACTION_STOP.equals(action)) {
            teardownAndStop();
            return START_NOT_STICKY;
        }

        if (ACTION_HANGUP.equals(action)) {
            hangupCooldownUntilMs = System.currentTimeMillis() + 5000L;
            isVoiceRunning = false;
            isProjectionRunning = false;
            sendEventToApp("leave", isMuted, isSpeaker, isDeviceAudioEnabled);
            teardownAndStop();
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            if (!isVoiceRunning) {
                teardownAndStop();
                return START_NOT_STICKY;
            }
            isMuted = intent.getBooleanExtra("muted", isMuted);
            isSpeaker = intent.getBooleanExtra("speaker", isSpeaker);
            if (intent.hasExtra("deviceAudio")) {
                isDeviceAudioEnabled = intent.getBooleanExtra("deviceAudio", isDeviceAudioEnabled);
            }
            applyAudioRouting(isSpeaker);
            updateNotification();
            return START_NOT_STICKY;
        }

        if (ACTION_SET_DEVICE_AUDIO.equals(action)) {
            isDeviceAudioEnabled = intent.getBooleanExtra("deviceAudio", isDeviceAudioEnabled);
            if (isVoiceRunning) updateNotification();
            return START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_DEVICE_AUDIO.equals(action)) {
            if (!isVoiceRunning) {
                teardownAndStop();
                return START_NOT_STICKY;
            }
            isDeviceAudioEnabled = !isDeviceAudioEnabled;
            updateNotification();
            sendEventToApp("device_audio", isMuted, isSpeaker, isDeviceAudioEnabled);
            return START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_MUTE.equals(action)) {
            if (!isVoiceRunning) {
                teardownAndStop();
                return START_NOT_STICKY;
            }
            isMuted = !isMuted;
            updateNotification();
            sendEventToApp("mute", isMuted, isSpeaker, isDeviceAudioEnabled);
            return START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_SPEAKER.equals(action)) {
            if (!isVoiceRunning) {
                teardownAndStop();
                return START_NOT_STICKY;
            }
            isSpeaker = !isSpeaker;
            applyAudioRouting(isSpeaker);
            updateNotification();
            sendEventToApp("speaker", isMuted, isSpeaker, isDeviceAudioEnabled);
            return START_NOT_STICKY;
        }

        if (ACTION_ENABLE_PROJECTION.equals(action)) {
            isProjectionActive = true;
            isProjectionRunning = true;
            isVoiceRunning = true;
            acquireWakeLockWifiAndAudio();
            promoteForeground(true);
            return START_NOT_STICKY;
        }

        if (ACTION_DISABLE_PROJECTION.equals(action)) {
            isProjectionActive = false;
            isProjectionRunning = false;
            if (isVoiceRunning) promoteForeground(false);
            else teardownAndStop();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(action)) {
            if (System.currentTimeMillis() < hangupCooldownUntilMs) {
                teardownAndStop();
                return START_NOT_STICKY;
            }
            isVoiceRunning = true;
            isMuted = intent.getBooleanExtra("muted", false);
            isSpeaker = intent.getBooleanExtra("speaker", true);
            acquireWakeLockWifiAndAudio();
            applyAudioRouting(isSpeaker);
            promoteForeground(isProjectionActive);
            return START_NOT_STICKY;
        }

        teardownAndStop();
        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private void acquireWakeLockWifiAndAudio() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Tournyx::SquadVoiceWakeLock");
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) wakeLock.acquire(4 * 60 * 60 * 1000L);
        } catch (Exception ignored) {}

        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                        : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                    wifiLock = wm.createWifiLock(mode, "Tournyx::LowLatencyCommsLock");
                    wifiLock.setReferenceCounted(false);
                }
            }
            if (wifiLock != null && !wifiLock.isHeld()) wifiLock.acquire();
        } catch (Exception ignored) {}

        try {
            if (audioManager != null) audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);
        } catch (Exception ignored) {}
    }

    private void releaseWifiLock() {
        try {
            if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private void applyAudioRouting(boolean speakerOn) {
        try {
            if (audioManager == null) return;
            audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (speakerOn) {
                    for (AudioDeviceInfo dev : audioManager.getAvailableCommunicationDevices()) {
                        if (dev.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                            audioManager.setCommunicationDevice(dev);
                            break;
                        }
                    }
                } else {
                    audioManager.clearCommunicationDevice();
                }
            } else {
                audioManager.setSpeakerphoneOn(speakerOn);
            }
        } catch (Exception ignored) {}
    }

    private void promoteForeground(boolean includeProjection) {
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            int fgsTypes = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            boolean hasMic = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
            if (hasMic && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                fgsTypes |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            }
            if (includeProjection) {
                fgsTypes |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
            }
            try {
                startForeground(NOTIF_ID, notification, fgsTypes);
            } catch (Exception e) {
                startForeground(NOTIF_ID, notification);
            }
        } else {
            startForeground(NOTIF_ID, notification);
        }
    }

    private void updateNotification() {
        if (!isVoiceRunning) return;
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ID, buildNotification());
        } catch (Exception ignored) {}
    }

    private Notification buildNotification() {
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra("open_room", true);
        PendingIntent openPi = PendingIntent.getActivity(this, 100, openIntent, piFlags);

        Intent muteIntent = new Intent(this, TournyxVoiceService.class).setAction(ACTION_TOGGLE_MUTE);
        PendingIntent mutePi = PendingIntent.getService(this, 101, muteIntent, piFlags);

        Intent spkIntent = new Intent(this, TournyxVoiceService.class).setAction(ACTION_TOGGLE_SPEAKER);
        PendingIntent spkPi = PendingIntent.getService(this, 102, spkIntent, piFlags);

        Intent hangupIntent = new Intent(this, TournyxVoiceService.class).setAction(ACTION_HANGUP);
        PendingIntent hangupPi = PendingIntent.getService(this, 103, hangupIntent, piFlags);

        Intent devAudioIntent = new Intent(this, TournyxVoiceService.class).setAction(ACTION_TOGGLE_DEVICE_AUDIO);
        PendingIntent devAudioPi = PendingIntent.getService(this, 104, devAudioIntent, piFlags);

        String statusText = isProjectionActive
            ? ("Screen Live (" + (isDeviceAudioEnabled ? "Game Audio ON" : "Game Audio OFF") + ") • " + (isMuted ? "Mic Muted" : "Mic Live"))
            : ("Low-Latency Voice • " + (isMuted ? "Mic Muted" : "Mic Live") + (isSpeaker ? " • Speaker" : " • Earpiece"));

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle(roomName)
            .setContentText(statusText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPi)
            .addAction(0, isMuted ? "Unmute" : "Mute", mutePi);

        if (isProjectionActive) {
            builder.addAction(0, isDeviceAudioEnabled ? "Game Audio: ON" : "Game Audio: OFF", devAudioPi);
        } else {
            builder.addAction(0, isSpeaker ? "Earpiece" : "Speaker", spkPi);
        }

        builder.addAction(0, "Hang Up", hangupPi);
        return builder.build();
    }

    private void sendEventToApp(String actionName, boolean muted, boolean speaker, boolean deviceAudio) {
        Intent evt = new Intent(BROADCAST_VOICE_EVENT);
        evt.setPackage(getPackageName());
        evt.putExtra("action", actionName);
        evt.putExtra("muted", muted);
        evt.putExtra("speaker", speaker);
        evt.putExtra("deviceAudio", deviceAudio);
        sendBroadcast(evt);
    }

    @SuppressWarnings("deprecation")
    private void teardownAndStop() {
        isVoiceRunning = false;
        isProjectionActive = false;
        isProjectionRunning = false;
        releaseWifiLock();
        try {
            if (audioManager != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    audioManager.clearCommunicationDevice();
                } else {
                    audioManager.setSpeakerphoneOn(false);
                }
                audioManager.setMode(AudioManager.MODE_NORMAL);
            }
        } catch (Exception ignored) {}
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {}
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIF_ID);
        } catch (Exception ignored) {}
        stopSelf();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID, "Tournyx Squad Voice", NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Keeps Clan Voice, Game Audio Capture & Screen Sharing live with Low-Latency Wi-Fi Lock");
            ch.setSound(null, null);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        teardownAndStop();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        isVoiceRunning = false;
        isProjectionRunning = false;
        releaseWifiLock();
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) {}
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIF_ID);
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;
  fs.writeFileSync(path.join(javaDir, "TournyxVoiceService.java"), voiceServiceSource, "utf8");
  console.log("✅ Generated TournyxVoiceService.java (v12.2: Immediate FGS + Notification Game Audio Toggle).");
// === END PATCH-NATIVE v12.2 PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===
// 3. Patch MainActivity.java (v12.2: Native WebView GPU Pipeline + Idempotent Refresh-Rate Lock + Zero-Queue Frame Pacing)
  const mainActPath = path.join(javaDir, "MainActivity.java");
  const javaSource = String.raw`package in.tournyx.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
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
import android.media.AudioDeviceInfo;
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
import android.os.PowerManager;
import android.os.Process;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQ_LOCATION_WEB = 9041;
    private static final int REQ_SCREEN_SHARE = 9042;
    private static final int REQ_ALL_PERMS = 9043;
    private static final int REQ_LOCATION_NATIVE = 9044;
    private static final int REQ_MEDIA_WEB = 9045;
    private static final int REQ_PLAY_UPDATE = 9046;
    private static final int ROOM_PASS_NOTIF_ID = 7082;
    private static final int WELCOME_NOTIF_ID = 7083;
    private static final int WELCOME_BACK_NOTIF_ID = 7084;
    private static final String ROOM_CHANNEL_ID = "tournyx_room_launch_v10";
    private static final int PURE_BLACK_BG = Color.parseColor("#000000");

    private static final Set<String> ALLOWED_PACKAGES = new HashSet<>(Arrays.asList(
        "com.dts.freefiremax",
        "com.dts.freefireth",
        "com.pubg.imobile",
        "com.activision.callofduty.shooter",
        "com.supercell.clashroyale",
        "com.whatsapp",
        "com.whatsapp.w4b"
    ));

    private static final Set<String> EXTERNAL_SCHEMES = new HashSet<>(Arrays.asList(
        "whatsapp", "tel", "mailto", "freefiremax", "freefireth", "pubg", "cod",
        "upi", "tez", "phonepe", "paytmmp", "bhim"
    ));

    private static final Set<String> TRUSTED_HOSTS = new HashSet<>(Arrays.asList(
        "app.tournyx.in",
        "tournyx.in",
        "www.tournyx.in",
        "localhost"
    ));

    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;
    private PermissionRequest pendingWebMediaRequest;
    private long locPermRequestedAtMs = 0L;
    private LocationListener activeLocationListener;

    private View customVideoView;
    private WebChromeClient.CustomViewCallback customVideoCallback;
    private FrameLayout customVideoContainer;

    // Idempotent display refresh-rate tracking (eliminates SurfaceFlinger 60/120Hz jitter!)
    private float activeRefreshRateHz = 60.0f;
    private String activeGameModeLabel = "HIGH_REFRESH";
    private int currentPreferredModeId = -1;
    private Boolean lastRequestedHighHz = null;

    private boolean permissionDialogShowing = false;
    private boolean pendingAllPermsAfterCurrent = false;
    private boolean pendingLocationFetchAfterPerms = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private HandlerThread captureThread;
    private Handler captureHandler;
    private volatile long lastFrameSentMs = 0L;

    // Android 10+ Internal Game / Device Audio Capture (48kHz PCM16 Mono, Echo-Free)
    private volatile boolean streamDeviceAudioEnabled = true;
    private volatile boolean audioCaptureRunning = false;
    private AudioRecord internalAudioRecord;
    private Thread internalAudioThread;
    private final Object audioCaptureLock = new Object();

    // Adaptive HD Screen Share defaults (22–30fps, Zero-Queue Pacing)
    private volatile int shareMaxShortSide = 720;
    private volatile long shareFrameIntervalMs = 45L;
    private volatile int shareJpegQuality = 78;
    private volatile boolean shareFrameBusy = false;
    private int captureWidth = 720;
    private int captureHeight = 1280;

    private final BroadcastReceiver voiceActionReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent == null) return;
            String action = intent.getStringExtra("action");
            boolean muted = intent.getBooleanExtra("muted", false);
            boolean speaker = intent.getBooleanExtra("speaker", true);
            boolean deviceAudio = intent.getBooleanExtra("deviceAudio", TournyxVoiceService.isDeviceAudioEnabled);

            if ("leave".equals(action)) {
                stopScreenShareInternal();
            } else if ("device_audio".equals(action)) {
                streamDeviceAudioEnabled = deviceAudio;
                TournyxVoiceService.isDeviceAudioEnabled = deviceAudio;
                if (deviceAudio && mediaProjection != null) {
                    startInternalAudioCapture();
                } else {
                    stopInternalAudioCapture();
                }
            }

            JSONObject payload = new JSONObject();
            try {
                payload.put("action", action != null ? action : "");
                payload.put("muted", muted);
                payload.put("speaker", speaker);
                payload.put("deviceAudio", deviceAudio);
            } catch (Exception ignored) {}
            dispatchJsEvent("tournyx:native-voice-action", payload.toString());
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getWindow() != null) {
            getWindow().getDecorView().setBackgroundColor(PURE_BLACK_BG);
            getWindow().setStatusBarColor(PURE_BLACK_BG);
            getWindow().setNavigationBarColor(PURE_BLACK_BG);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        }

        // Lock once at startup to highest native refresh rate (idempotent — zero mode ping-pong!)
        activateNativeRefreshRate(true);
        ensureRoomAlertChannel();
        if (isInstalledFromPlayStore()) {
            checkGooglePlayFlexibleUpdate();
        }

        if (!TournyxVoiceService.isVoiceRunning) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(TournyxVoiceService.NOTIF_ID);
            } catch (Exception ignored) {}
        }

        IntentFilter filter = new IntentFilter(TournyxVoiceService.BROADCAST_VOICE_EVENT);
        ContextCompat.registerReceiver(this, voiceActionReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(PURE_BLACK_BG);
            webView.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            // NOTE: Intentionally do NOT call webView.setLayerType(LAYER_TYPE_HARDWARE, null).
            // Chromium manages hardware GPU compositing natively via Window FLAG_HARDWARE_ACCELERATED;
            // forcing LAYER_TYPE_HARDWARE wraps WebView in a second offscreen texture and causes scroll/touch lag.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                } catch (Exception ignored) {}
            }

            // One-time WebView HTTP cache clear whenever APK version upgrades
            try {
                SharedPreferences prefs = getSharedPreferences("tournyx_native_prefs", Context.MODE_PRIVATE);
                long curVer = getCurrentVersionCodeInternal();
                long lastVer = prefs.getLong("last_cleared_version_code", -1L);
                if (lastVer != curVer) {
                    webView.clearCache(true);
                    prefs.edit().putLong("last_cleared_version_code", curVer).apply();
                }
            } catch (Exception ignored) {}

            webView.addJavascriptInterface(new TournyxNativeJsBridge(), "TournyxAndroidBridge");

            WebSettings settings = webView.getSettings();
            settings.setGeolocationEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setAllowContentAccess(true);
            settings.setAllowFileAccess(false);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            }

            webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onShowCustomView(View view, WebChromeClient.CustomViewCallback callback) {
                    mainHandler.post(() -> {
                        if (customVideoView != null) hideCustomVideoInternal();
                        customVideoView = view;
                        customVideoCallback = callback;
                        customVideoContainer = new FrameLayout(MainActivity.this);
                        customVideoContainer.setBackgroundColor(Color.BLACK);
                        customVideoContainer.addView(
                            view,
                            new FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        );
                        ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                        decor.addView(
                            customVideoContainer,
                            new FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        );
                    });
                }

                @Override
                public void onHideCustomView() {
                    mainHandler.post(MainActivity.this::hideCustomVideoInternal);
                }

                @Override
                public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                    if (!isTrustedOrigin(origin)) {
                        callback.invoke(origin, false, false);
                        return;
                    }
                    if (hasLocationPermission()) {
                        callback.invoke(origin, true, false);
                    } else {
                        pendingGeoCallback = callback;
                        pendingGeoOrigin = origin;
                        if (permissionDialogShowing) return;
                        permissionDialogShowing = true;
                        locPermRequestedAtMs = System.currentTimeMillis();
                        ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{ Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION },
                            REQ_LOCATION_WEB
                        );
                    }
                }

                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    if (request == null || request.getOrigin() == null || !isTrustedOrigin(request.getOrigin().toString())) {
                        if (request != null) request.deny();
                        return;
                    }
                    mainHandler.post(() -> {
                        List<String> needed = new ArrayList<>();
                        for (String res : request.getResources()) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)
                                && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.RECORD_AUDIO);
                            }
                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                                && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.CAMERA);
                            }
                        }
                        if (needed.isEmpty()) {
                            request.grant(request.getResources());
                        } else {
                            if (pendingWebMediaRequest != null) {
                                try { pendingWebMediaRequest.deny(); } catch (Exception ignored) {}
                            }
                            pendingWebMediaRequest = request;
                            permissionDialogShowing = true;
                            ActivityCompat.requestPermissions(MainActivity.this, needed.toArray(new String[0]), REQ_MEDIA_WEB);
                        }
                    });
                }
            });

            webView.setWebViewClient(new BridgeWebViewClient(this.bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri uri = request.getUrl();
                    if (uri == null) return super.shouldOverrideUrlLoading(view, request);

                    String url = uri.toString();
                    String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";

                    if ("intent".equals(scheme)) {
                        try {
                            Intent parsed = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                            if (parsed != null) {
                                String pkg = parsed.getPackage();
                                if (pkg != null && ALLOWED_PACKAGES.contains(pkg)) {
                                    if (tryLaunchGameInternal(pkg)) return true;
                                    Intent store = new Intent(Intent.ACTION_VIEW,
                                        Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                                    store.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(store);
                                    return true;
                                }
                            }
                        } catch (Exception ignored) {}
                        return true;
                    }

                    if (EXTERNAL_SCHEMES.contains(scheme)) {
                        try {
                            Intent ext = new Intent(Intent.ACTION_VIEW, uri);
                            ext.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(ext);
                        } catch (Exception ignored) {}
                        return true;
                    }

                    return super.shouldOverrideUrlLoading(view, request);
                }
            });
        }

        // Forward cold-start HTTPS App Links & custom deep links cleanly
        forwardDeepLinkIfPresent(getIntent(), 750L);
    }

    // Keep WebView JS Timers & WebRTC Alive While User Switches to Free Fire / BGMI / CODM!
    private void keepWebViewAliveIfVoiceOrShareActive() {
        if (!TournyxVoiceService.isVoiceRunning && !TournyxVoiceService.isProjectionRunning && mediaProjection == null) {
            return;
        }
        try {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                WebView wv = this.bridge.getWebView();
                wv.onResume();
                wv.resumeTimers();
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onPause() {
        super.onPause();
        keepWebViewAliveIfVoiceOrShareActive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewAliveIfVoiceOrShareActive();
    }

    @Override
    public void onResume() {
        super.onResume();
        try {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().resumeTimers();
            }
        } catch (Exception ignored) {}
    }

    private void forwardDeepLinkIfPresent(Intent incoming, long delayMs) {
        if (incoming == null || incoming.getData() == null) return;
        String rawUrl = incoming.getData().toString();
        if (rawUrl == null || rawUrl.trim().isEmpty()) return;
        String safeJsArg = JSONObject.quote(rawUrl);
        mainHandler.postDelayed(() -> {
            if (this.bridge == null || this.bridge.getWebView() == null) return;
            this.bridge.getWebView().evaluateJavascript(
                "window.TournyxShell && window.TournyxShell.handleDeepLink && window.TournyxShell.handleDeepLink(" + safeJsArg + ");",
                null
            );
        }, delayMs);
    }

    @SuppressWarnings("deprecation")
    private boolean isInstalledFromPlayStore() {
        try {
            PackageManager pm = getPackageManager();
            String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? pm.getInstallSourceInfo(getPackageName()).getInstallingPackageName()
                : pm.getInstallerPackageName(getPackageName());
            return "com.android.vending".equals(installer);
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private long getCurrentVersionCodeInternal() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return info.getLongVersionCode();
            return info.versionCode;
        } catch (Exception e) {
            return 1220L;
        }
    }

    private boolean isIgnoringBatteryOptimizationsInternal() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        } catch (Exception e) {
            return true;
        }
    }

    @SuppressLint("BatteryLife")
    private void requestIgnoreBatteryOptimizationsInternal() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || isIgnoringBatteryOptimizationsInternal()) return;
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored) {}
        }
    }

    private void checkGooglePlayFlexibleUpdate() {
        try {
            Class<?> factoryCls = Class.forName("com.google.android.play.core.appupdate.AppUpdateManagerFactory");
            Method createM = factoryCls.getMethod("create", Context.class);
            Object mgr = createM.invoke(null, getApplicationContext());
            if (mgr == null) return;
            Object infoTask = mgr.getClass().getMethod("getAppUpdateInfo").invoke(mgr);
            if (infoTask == null) return;

            Class<?> onSuccessCls = Class.forName("com.google.android.gms.tasks.OnSuccessListener");
            Object listener = java.lang.reflect.Proxy.newProxyInstance(
                getClassLoader(),
                new Class<?>[]{ onSuccessCls },
                (proxy, method, args) -> {
                    if ("onSuccess".equals(method.getName()) && args != null && args.length > 0 && args[0] != null) {
                        try {
                            Object info = args[0];
                            int avail = (Integer) info.getClass().getMethod("updateAvailability").invoke(info);
                            boolean allowed = (Boolean) info.getClass().getMethod("isUpdateTypeAllowed", int.class).invoke(info, 0);
                            if (avail == 2 && allowed) {
                                Method startFlow = mgr.getClass().getMethod(
                                    "startUpdateFlowForResult",
                                    info.getClass(), int.class, Activity.class, int.class
                                );
                                startFlow.invoke(mgr, info, 0, MainActivity.this, REQ_PLAY_UPDATE);
                            }
                        } catch (Exception ignored) {}
                    }
                    return null;
                }
            );
            infoTask.getClass().getMethod("addOnSuccessListener", onSuccessCls).invoke(infoTask, listener);
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private void activateNativeRefreshRate(boolean preferHighestHz) {
        if (lastRequestedHighHz != null && lastRequestedHighHz == preferHighestHz && currentPreferredModeId != -1) {
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && getWindow() != null) {
                Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? getDisplay()
                    : getWindowManager().getDefaultDisplay();
                if (display != null) {
                    Display.Mode current = display.getMode();
                    Display.Mode targetMode = current;
                    float bestDiff60 = Math.abs(current.getRefreshRate() - 60.0f);

                    for (Display.Mode m : display.getSupportedModes()) {
                        if (m.getPhysicalWidth() == current.getPhysicalWidth()
                            && m.getPhysicalHeight() == current.getPhysicalHeight()) {
                            if (preferHighestHz) {
                                if (m.getRefreshRate() > targetMode.getRefreshRate()) {
                                    targetMode = m;
                                }
                            } else {
                                float diff = Math.abs(m.getRefreshRate() - 60.0f);
                                if (diff < bestDiff60) {
                                    bestDiff60 = diff;
                                    targetMode = m;
                                }
                            }
                        }
                    }

                    lastRequestedHighHz = preferHighestHz;
                    activeRefreshRateHz = preferHighestHz ? targetMode.getRefreshRate() : 60.0f;
                    activeGameModeLabel = preferHighestHz ? "HIGH_REFRESH" : "60FPS_SMOOTH";

                    if (targetMode.getModeId() != currentPreferredModeId) {
                        currentPreferredModeId = targetMode.getModeId();
                        WindowManager.LayoutParams lp = getWindow().getAttributes();
                        lp.preferredDisplayModeId = targetMode.getModeId();
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                            lp.preferredRefreshRate = activeRefreshRateHz;
                        }
                        getWindow().setAttributes(lp);
                    }
                }
            }
        } catch (Exception ignored) {}
    }

    private void hideCustomVideoInternal() {
        try {
            if (customVideoContainer != null && getWindow() != null) {
                ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                decor.removeView(customVideoContainer);
            }
            if (customVideoCallback != null) customVideoCallback.onCustomViewHidden();
        } catch (Exception ignored) {}
        customVideoContainer = null;
        customVideoView = null;
        customVideoCallback = null;
    }

    private void ensureRoomAlertChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                ROOM_CHANNEL_ID, "Tournyx Arena & Room Vault", NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("60-second Room Password banners, Welcome & Welcome Back arena notifications");
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private boolean tryLaunchGameInternal(String pkg) {
        if (pkg == null || !ALLOWED_PACKAGES.contains(pkg)) return false;
        try {
            Intent launch = getPackageManager().getLaunchIntentForPackage(pkg);
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(launch);
                return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    private void showNativeNotification(int id, String title, String body, long timeoutMs) {
        try {
            if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(this, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent openPi = PendingIntent.getActivity(this, id, openIntent, piFlags);

            NotificationCompat.Builder b = new NotificationCompat.Builder(this, ROOM_CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title != null ? title : "Tournyx Esports")
                .setContentText(body != null ? body : "")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(openPi);
            if (timeoutMs > 0) b.setTimeoutAfter(timeoutMs);

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(id, b.build());
        } catch (Exception ignored) {}
    }

    private boolean saveBase64ToDownloads(String filename, String rawBase64, String mimeType) {
        try {
            if (rawBase64 == null || rawBase64.trim().isEmpty()) return false;
            String cleanB64 = rawBase64.contains(",") ? rawBase64.substring(rawBase64.indexOf(",") + 1) : rawBase64;
            byte[] bytes = Base64.decode(cleanB64, Base64.DEFAULT);
            String safeName = (filename != null ? filename : "Tournyx_Document.png")
                .replaceAll("[^a-zA-Z0-9._-]", "_");
            String safeMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "application/octet-stream";

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Tournyx");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return false;
                try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                    if (os == null) return false;
                    os.write(bytes);
                    os.flush();
                }
                return true;
            }
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isDeviceLocationEnabled() {
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return lm.isLocationEnabled();
            return lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception e) {
            return true;
        }
    }

    private void openChromeCustomTabInternal(String url) {
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            Bundle extras = new Bundle();
            extras.putBinder("android.support.customtabs.extra.SESSION", null);
            intent.putExtras(extras);
            intent.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", PURE_BLACK_BG);
            intent.putExtra("android.support.customtabs.extra.ENABLE_URLBAR_HIDING", true);
            intent.putExtra("android.support.customtabs.extra.SHARE_MENU_ITEM", false);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored) {}
        }
    }

    @SuppressLint("MissingPermission")
    private void fetchNativeLocationNow() {
        if (!hasLocationPermission()) {
            if (permissionDialogShowing) {
                pendingLocationFetchAfterPerms = true;
                return;
            }
            permissionDialogShowing = true;
            locPermRequestedAtMs = System.currentTimeMillis();
            ActivityCompat.requestPermissions(
                this,
                new String[]{ Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION },
                REQ_LOCATION_NATIVE
            );
            return;
        }

        if (!isDeviceLocationEnabled()) {
            emitLocationError(2, "Please turn ON your phone Location (GPS) toggle, then tap Enable Location again.", true);
            try { startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); } catch (Exception ignored) {}
            return;
        }

        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) {
                emitLocationError(2, "Location service unavailable on this device.", false);
                return;
            }

            Location best = getBestLastKnownLocation(lm);
            if (best != null && (System.currentTimeMillis() - best.getTime()) < 5 * 60 * 1000L) {
                emitLocationSuccess(best);
                return;
            }

            clearActiveLocationListener(lm);
            final boolean[] resolved = { false };

            activeLocationListener = new LocationListener() {
                @Override
                public void onLocationChanged(@NonNull Location loc) {
                    if (resolved[0]) return;
                    resolved[0] = true;
                    clearActiveLocationListener(lm);
                    emitLocationSuccess(loc);
                }
                @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
                @Override public void onProviderEnabled(@NonNull String provider) {}
                @Override public void onProviderDisabled(@NonNull String provider) {}
            };

            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, activeLocationListener, Looper.getMainLooper());
            }
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, activeLocationListener, Looper.getMainLooper());
            }

            mainHandler.postDelayed(() -> {
                if (resolved[0]) return;
                resolved[0] = true;
                clearActiveLocationListener(lm);
                Location fallback = getBestLastKnownLocation(lm);
                if (fallback != null) emitLocationSuccess(fallback);
                else emitLocationError(3, "Could not lock GPS signal indoors. Move near a window and retry.", false);
            }, 8000);
        } catch (Exception e) {
            emitLocationError(2, "Location lookup failed. Please retry.", false);
        }
    }

    @SuppressLint("MissingPermission")
    private Location getBestLastKnownLocation(LocationManager lm) {
        Location best = null;
        try {
            for (String provider : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(provider);
                if (l == null) continue;
                if (best == null || l.getTime() > best.getTime()) best = l;
            }
        } catch (Exception ignored) {}
        return best;
    }

    private void clearActiveLocationListener(LocationManager lm) {
        try {
            if (activeLocationListener != null && lm != null) lm.removeUpdates(activeLocationListener);
        } catch (Exception ignored) {}
        activeLocationListener = null;
    }

    private void emitLocationSuccess(Location loc) {
        JSONObject payload = new JSONObject();
        try {
            payload.put("latitude", loc.getLatitude());
            payload.put("longitude", loc.getLongitude());
            payload.put("accuracy", loc.getAccuracy());
            payload.put("timestamp", loc.getTime() > 0 ? loc.getTime() : System.currentTimeMillis());
        } catch (Exception ignored) {}
        dispatchJsEvent("tournyx:native-location", payload.toString());
    }

    private void emitLocationError(int code, String message, boolean needsSettings) {
        JSONObject payload = new JSONObject();
        try {
            payload.put("code", code);
            payload.put("message", message != null ? message : "Location unavailable");
            payload.put("needsSettings", needsSettings);
        } catch (Exception ignored) {}
        dispatchJsEvent("tournyx:native-location-error", payload.toString());
    }

    private void openAppPermissionSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {}
    }

    private void requestMissingCorePermissions() {
        List<String> needed = new ArrayList<>();
        if (!hasLocationPermission()) {
            needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
            needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.RECORD_AUDIO);
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.CAMERA);
        }
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(this, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            needed.add("android.permission.POST_NOTIFICATIONS");
        }
        if (needed.isEmpty()) {
            JSONObject p = new JSONObject();
            try { p.put("location", true); p.put("mic", true); } catch (Exception ignored) {}
            dispatchJsEvent("tournyx:permissions-result", p.toString());
            return;
        }
        if (permissionDialogShowing) {
            pendingAllPermsAfterCurrent = true;
            return;
        }
        permissionDialogShowing = true;
        locPermRequestedAtMs = System.currentTimeMillis();
        ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), REQ_ALL_PERMS);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.getBooleanExtra("open_room", false)) {
            JSONObject payload = new JSONObject();
            try { payload.put("action", "open_room"); } catch (Exception ignored) {}
            dispatchJsEvent("tournyx:native-voice-action", payload.toString());
        }
        forwardDeepLinkIfPresent(intent, 220L);
    }

    @Override
    public void onDestroy() {
        hideCustomVideoInternal();
        try { unregisterReceiver(voiceActionReceiver); } catch (Exception ignored) {}
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            clearActiveLocationListener(lm);
        } catch (Exception ignored) {}
        stopScreenShareInternal();
        super.onDestroy();
    }

    private class TournyxNativeJsBridge {
        @JavascriptInterface
        public boolean hasLocationAccess() { return hasLocationPermission(); }

        @JavascriptInterface
        public boolean isVoiceServiceActive() { return TournyxVoiceService.isVoiceRunning; }

        @JavascriptInterface
        public boolean isFullscreenVideoActive() { return customVideoView != null; }

        @JavascriptInterface
        public void exitFullscreenVideo() { mainHandler.post(MainActivity.this::hideCustomVideoInternal); }

        @JavascriptInterface
        public long getVersionCode() { return getCurrentVersionCodeInternal(); }

        @JavascriptInterface
        public boolean isBatteryOptimizationIgnored() { return isIgnoringBatteryOptimizationsInternal(); }

        @JavascriptInterface
        public void requestIgnoreBatteryOptimizations() {
            mainHandler.post(MainActivity.this::requestIgnoreBatteryOptimizationsInternal);
        }

        @JavascriptInterface
        public boolean checkPlayStoreUpdate() {
            if (!isInstalledFromPlayStore()) return false;
            mainHandler.post(MainActivity.this::checkGooglePlayFlexibleUpdate);
            return true;
        }

        @JavascriptInterface
        public void setHighRefreshRate(boolean enable) {
            if (lastRequestedHighHz != null && lastRequestedHighHz == enable) return;
            mainHandler.post(() -> activateNativeRefreshRate(enable));
        }

        @JavascriptInterface
        public String getGameEngineBoostInfo() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("refreshRate", Math.round(activeRefreshRateHz));
                obj.put("gameMode", activeGameModeLabel);
                obj.put("hardwareAccelerated", true);
                obj.put("shareShortSide", shareMaxShortSide);
                obj.put("internalAudioSupported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
                obj.put("deviceAudioEnabled", streamDeviceAudioEnabled);
                obj.put("batteryUnrestricted", isIgnoringBatteryOptimizationsInternal());
            } catch (Exception ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public void setSecureScreen(boolean secure) {
            mainHandler.post(() -> {
                if (getWindow() == null) return;
                if (secure) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }

        @JavascriptInterface
        public void openOAuthUrl(String url) { mainHandler.post(() -> openChromeCustomTabInternal(url)); }

        @JavascriptInterface
        public void openExternalUrl(String url) { mainHandler.post(() -> openChromeCustomTabInternal(url)); }

        @JavascriptInterface
        public void requestAllAppPermissions() { mainHandler.post(MainActivity.this::requestMissingCorePermissions); }

        @JavascriptInterface
        public void requestLocationAndFetch() { mainHandler.post(MainActivity.this::fetchNativeLocationNow); }

        @JavascriptInterface
        public void openAppSettings() { mainHandler.post(MainActivity.this::openAppPermissionSettings); }

        @JavascriptInterface
        public boolean launchGamePackage(String packageName) { return tryLaunchGameInternal(packageName); }

        @JavascriptInterface
        public void pinRoomPassword(String gameName, String roomId, String roomPass, String slotLabel) {
            String suffix = (slotLabel != null && !slotLabel.isEmpty()) ? (" • " + slotLabel) : "";
            String title = "Password: " + (roomPass != null ? roomPass : "NONE") + suffix;
            String body = "Room ID (" + (roomId != null ? roomId : "") + ") copied. Paste inside "
                + (gameName != null ? gameName : "Game") + " & enter Pass: " + (roomPass != null ? roomPass : "");
            mainHandler.post(() -> showNativeNotification(ROOM_PASS_NOTIF_ID, title, body, 60000L));
        }

        @JavascriptInterface
        public void showWelcomeNotification(String title, String body) {
            mainHandler.post(() -> showNativeNotification(WELCOME_NOTIF_ID, title, body, 0L));
        }

        @JavascriptInterface
        public void showWelcomeBackNotification(String title, String body) {
            mainHandler.post(() -> showNativeNotification(WELCOME_BACK_NOTIF_ID, title, body, 0L));
        }

        @JavascriptInterface
        public boolean saveBase64File(String filename, String dataUrlOrBase64, String mimeType) {
            return saveBase64ToDownloads(filename, dataUrlOrBase64, mimeType);
        }

        @JavascriptInterface
        public void setScreenShareProfile(int maxShortSide, int frameIntervalMs, int jpegQuality) {
            shareMaxShortSide = Math.max(480, Math.min(1080, maxShortSide));
            shareFrameIntervalMs = Math.max(33L, Math.min(200L, frameIntervalMs));
            shareJpegQuality = Math.max(55, Math.min(90, jpegQuality));
        }

        @JavascriptInterface
        public void setStreamDeviceAudio(boolean enabled) {
            streamDeviceAudioEnabled = enabled;
            TournyxVoiceService.isDeviceAudioEnabled = enabled;
            mainHandler.post(() -> {
                if (TournyxVoiceService.isVoiceRunning) {
                    try {
                        Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                        svc.setAction(TournyxVoiceService.ACTION_SET_DEVICE_AUDIO);
                        svc.putExtra("deviceAudio", enabled);
                        startService(svc);
                    } catch (Exception ignored) {}
                }
                if (mediaProjection != null) {
                    if (enabled) startInternalAudioCapture();
                    else stopInternalAudioCapture();
                }
            });
        }

        @JavascriptInterface
        public boolean isStreamDeviceAudioEnabled() {
            return streamDeviceAudioEnabled;
        }

        @JavascriptInterface
        public void startVoiceService(String roomName) {
            if (System.currentTimeMillis() < TournyxVoiceService.hangupCooldownUntilMs) return;
            Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
            svc.setAction(TournyxVoiceService.ACTION_START);
            svc.putExtra("roomName", roomName != null ? roomName : "Tournyx Squad Voice");
            ContextCompat.startForegroundService(MainActivity.this, svc);
        }

        @JavascriptInterface
        public void updateVoiceService(String roomName, boolean muted, boolean speaker) {
            if (!TournyxVoiceService.isVoiceRunning) return;
            Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
            svc.setAction(TournyxVoiceService.ACTION_UPDATE);
            svc.putExtra("roomName", roomName != null ? roomName : "Tournyx Squad Voice");
            svc.putExtra("muted", muted);
            svc.putExtra("speaker", speaker);
            svc.putExtra("deviceAudio", streamDeviceAudioEnabled);
            startService(svc);
        }

        @JavascriptInterface
        public void stopVoiceService() {
            TournyxVoiceService.hangupCooldownUntilMs = System.currentTimeMillis() + 3000L;
            TournyxVoiceService.isVoiceRunning = false;
            TournyxVoiceService.isProjectionRunning = false;
            stopScreenShareInternal();
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(TournyxVoiceService.NOTIF_ID);
            } catch (Exception ignored) {}
            try {
                Intent svc = new Intent(MainActivity.this, TournyxVoiceService.class);
                svc.setAction(TournyxVoiceService.ACTION_STOP);
                startService(svc);
            } catch (Exception ignored) {}
        }

        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public void setSpeakerphone(boolean enabled) {
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return;
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (enabled) {
                        for (AudioDeviceInfo dev : am.getAvailableCommunicationDevices()) {
                            if (dev.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                                am.setCommunicationDevice(dev);
                                break;
                            }
                        }
                    } else {
                        am.clearCommunicationDevice();
                    }
                } else {
                    am.setSpeakerphoneOn(enabled);
                }
            } catch (Exception ignored) {}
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
                    startActivityForResult(mpm.createScreenCaptureIntent(), REQ_SCREEN_SHARE);
                } catch (Exception e) {
                    dispatchJsEvent("tournyx:screen-share-denied", "{}");
                }
            });
        }

        @JavascriptInterface
        public void stopScreenShare() { mainHandler.post(MainActivity.this::stopScreenShareInternal); }

        @JavascriptInterface
        public void moveToBackground() { mainHandler.post(() -> moveTaskToBack(true)); }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_SCREEN_SHARE) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                Intent svc = new Intent(this, TournyxVoiceService.class);
                svc.setAction(TournyxVoiceService.ACTION_ENABLE_PROJECTION);
                ContextCompat.startForegroundService(this, svc);
                mainHandler.postDelayed(() -> startMediaProjectionCapture(resultCode, data), 480);
            } else {
                dispatchJsEvent("tournyx:screen-share-denied", "{}");
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    // Android 10+ (API 29+) Echo-Free Internal Game / Media Audio Capture Loop
    @SuppressLint("MissingPermission")
    private void startInternalAudioCapture() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        if (!streamDeviceAudioEnabled || mediaProjection == null) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        synchronized (audioCaptureLock) {
            if (audioCaptureRunning && internalAudioRecord != null) return;
            stopInternalAudioCaptureLocked();

            try {
                // Exclude Tournyx's own UID so squadmates' voices never echo back into the game stream
                AudioPlaybackCaptureConfiguration config =
                    new AudioPlaybackCaptureConfiguration.Builder(mediaProjection)
                        .addMatchingUsage(AudioAttributes.USAGE_GAME)
                        .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                        .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                        .excludeUid(Process.myUid())
                        .build();

                final int sampleRate = 48000;
                final int channelMask = AudioFormat.CHANNEL_IN_MONO;
                final int encoding = AudioFormat.ENCODING_PCM_16BIT;
                int minBuf = AudioRecord.getMinBufferSize(sampleRate, channelMask, encoding);
                final int chunkBytes = 3840; // ~40ms of 48kHz mono PCM16
                int bufBytes = Math.max(minBuf * 2, chunkBytes * 2);

                AudioFormat audioFormat = new AudioFormat.Builder()
                    .setEncoding(encoding)
                    .setSampleRate(sampleRate)
                    .setChannelMask(channelMask)
                    .build();

                AudioRecord recorder = new AudioRecord.Builder()
                    .setAudioFormat(audioFormat)
                    .setBufferSizeInBytes(bufBytes)
                    .setAudioPlaybackCaptureConfig(config)
                    .build();

                if (recorder.getState() != AudioRecord.STATE_INITIALIZED) {
                    try { recorder.release(); } catch (Exception ignored) {}
                    return;
                }

                internalAudioRecord = recorder;
                audioCaptureRunning = true;
                recorder.startRecording();

                internalAudioThread = new Thread(() -> {
                    try { Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO); } catch (Exception ignored) {}
                    byte[] pcmBuf = new byte[chunkBytes];

                    while (audioCaptureRunning && streamDeviceAudioEnabled) {
                        AudioRecord activeRec;
                        synchronized (audioCaptureLock) {
                            activeRec = internalAudioRecord;
                        }
                        if (activeRec == null) break;

                        int read = 0;
                        try {
                            read = activeRec.read(pcmBuf, 0, pcmBuf.length);
                        } catch (Exception e) {
                            break;
                        }
                        if (read <= 0) continue;

                        // Footstep-friendly silence gate (45/32768) so subtle game audio stays clear
                        int maxAmp = 0;
                        for (int i = 0; i + 1 < read; i += 2) {
                            int sample = (pcmBuf[i] & 0xFF) | (pcmBuf[i + 1] << 8);
                            int abs = Math.abs((short) sample);
                            if (abs > maxAmp) maxAmp = abs;
                        }
                        if (maxAmp < 45) continue;

                        try {
                            String b64 = Base64.encodeToString(pcmBuf, 0, read, Base64.NO_WRAP);
                            JSONObject audioPayload = new JSONObject();
                            audioPayload.put("pcm", b64);
                            audioPayload.put("sampleRate", sampleRate);
                            audioPayload.put("channels", 1);
                            dispatchJsEvent("tournyx:screen-audio", audioPayload.toString());
                        } catch (Exception ignored) {}
                    }
                }, "TournyxInternalAudioCapture");
                internalAudioThread.start();
            } catch (Throwable ignored) {
                stopInternalAudioCaptureLocked();
            }
        }
    }

    private void stopInternalAudioCapture() {
        synchronized (audioCaptureLock) {
            stopInternalAudioCaptureLocked();
        }
    }

    private void stopInternalAudioCaptureLocked() {
        audioCaptureRunning = false;
        if (internalAudioRecord != null) {
            try { internalAudioRecord.stop(); } catch (Exception ignored) {}
            try { internalAudioRecord.release(); } catch (Exception ignored) {}
            internalAudioRecord = null;
        }
        if (internalAudioThread != null) {
            try { internalAudioThread.interrupt(); } catch (Exception ignored) {}
            internalAudioThread = null;
        }
    }

    private void startMediaProjectionCapture(int resultCode, Intent data) {
        try {
            stopScreenShareInternal();
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) { dispatchJsEvent("tournyx:screen-share-denied", "{}"); return; }
            mediaProjection = mpm.getMediaProjection(resultCode, data);
            if (mediaProjection == null) { dispatchJsEvent("tournyx:screen-share-denied", "{}"); return; }

            DisplayMetrics dm = getResources().getDisplayMetrics();
            float scale = Math.min(1.0f, (float) shareMaxShortSide / Math.max(1, Math.min(dm.widthPixels, dm.heightPixels)));
            captureWidth = Math.max(480, ((int) (dm.widthPixels * scale)) & ~1);
            captureHeight = Math.max(720, ((int) (dm.heightPixels * scale)) & ~1);
            int density = dm.densityDpi;

            captureThread = new HandlerThread("TournyxScreenCapture");
            captureThread.start();
            captureHandler = new Handler(captureThread.getLooper());

            mediaProjection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() { mainHandler.post(MainActivity.this::stopScreenShareInternal); }
            }, captureHandler);

            imageReader = ImageReader.newInstance(captureWidth, captureHeight, PixelFormat.RGBA_8888, 2);
            imageReader.setOnImageAvailableListener(reader -> {
                Image image = null;
                boolean dispatchedAsync = false;
                try {
                    image = reader.acquireLatestImage();
                    if (image == null) return;
                    long now = System.currentTimeMillis();
                    if (now - lastFrameSentMs < shareFrameIntervalMs) return;
                    if (shareFrameBusy) return;
                    shareFrameBusy = true;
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
                    Bitmap cropped = Bitmap.createBitmap(padded, 0, 0, captureWidth, captureHeight);
                    if (cropped != padded) padded.recycle();

                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    cropped.compress(Bitmap.CompressFormat.JPEG, shareJpegQuality, baos);
                    cropped.recycle();

                    String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                    JSONObject framePayload = new JSONObject();
                    framePayload.put("jpg", b64);
                    dispatchedAsync = true;
                    // Zero-queue frame pacing: unlock next frame only after WebView finishes receiving this one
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

            // Launch Android 10+ echo-free internal game/device audio capture if enabled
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

    private void stopScreenShareInternal() {
        shareFrameBusy = false;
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

    private void dispatchJsEvent(String eventName, String detailJson) {
        dispatchJsEvent(eventName, detailJson, null);
    }

    private void dispatchJsEvent(String eventName, String detailJson, Runnable onComplete) {
        mainHandler.post(() -> {
            if (this.bridge == null || this.bridge.getWebView() == null) {
                if (onComplete != null) onComplete.run();
                return;
            }
            String safeEvent = JSONObject.quote(eventName != null ? eventName : "");
            String safeDetail = (detailJson != null && !detailJson.isEmpty()) ? detailJson : "{}";
            String js = "window.dispatchEvent(new CustomEvent(" + safeEvent + ",{detail:" + safeDetail + "}));";
            this.bridge.getWebView().evaluateJavascript(js, value -> {
                if (onComplete != null) onComplete.run();
            });
        });
    }

    private boolean isTrustedOrigin(String origin) {
        if (origin == null || origin.isEmpty()) return false;
        try {
            Uri uri = Uri.parse(origin);
            String host = uri.getHost();
            return host != null && TRUSTED_HOSTS.contains(host.toLowerCase());
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        permissionDialogShowing = false;

        if (requestCode == REQ_LOCATION_WEB && pendingGeoCallback != null) {
            boolean granted = hasLocationPermission();
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
            if (pendingAllPermsAfterCurrent) {
                pendingAllPermsAfterCurrent = false;
                mainHandler.postDelayed(this::requestMissingCorePermissions, 250);
            }
            return;
        }

        if (requestCode == REQ_LOCATION_NATIVE) {
            if (hasLocationPermission()) {
                fetchNativeLocationNow();
            } else {
                long elapsed = System.currentTimeMillis() - locPermRequestedAtMs;
                boolean canAskAgain = ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_FINE_LOCATION);
                boolean permanentlyBlocked = !canAskAgain && elapsed < 450;
                emitLocationError(1, permanentlyBlocked
                    ? "Location is blocked in Android Settings. Enable Location permission for Tournyx and return."
                    : "Location permission is required to log in.", permanentlyBlocked);
                if (permanentlyBlocked) openAppPermissionSettings();
            }
            if (pendingAllPermsAfterCurrent) {
                pendingAllPermsAfterCurrent = false;
                mainHandler.postDelayed(this::requestMissingCorePermissions, 300);
            }
            return;
        }

        if (requestCode == REQ_ALL_PERMS) {
            JSONObject p = new JSONObject();
            try {
                p.put("location", hasLocationPermission());
                p.put("mic", ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED);
            } catch (Exception ignored) {}
            dispatchJsEvent("tournyx:permissions-result", p.toString());
            if (pendingLocationFetchAfterPerms) {
                pendingLocationFetchAfterPerms = false;
                fetchNativeLocationNow();
            }
            return;
        }

        if (requestCode == REQ_MEDIA_WEB && pendingWebMediaRequest != null) {
            boolean grantedAny = false;
            for (int r : grantResults) {
                if (r == PackageManager.PERMISSION_GRANTED) { grantedAny = true; break; }
            }
            try {
                if (grantedAny) pendingWebMediaRequest.grant(pendingWebMediaRequest.getResources());
                else pendingWebMediaRequest.deny();
            } catch (Exception ignored) {}
            pendingWebMediaRequest = null;
            return;
        }

        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
`;
  fs.writeFileSync(mainActPath, javaSource, "utf8");
  console.log("✅ Patched MainActivity.java (v12.2: Native WebView GPU Pipeline + Idempotent Refresh-Rate Lock).");

  // 4. Patch Pure-Black #000000 Cold Launch Theme for Android <= 11 AND Android 12+ (API 31+)
  const resDir = path.join(ROOT, "android", "app", "src", "main", "res");
  const valuesDir = path.join(resDir, "values");
  const valuesV31Dir = path.join(resDir, "values-v31");
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.mkdirSync(valuesV31Dir, { recursive: true });

  const hasSplashIcon = fs.existsSync(path.join(resDir, "drawable", "splash_icon.png"));
  const splashIconRef = hasSplashIcon ? "@drawable/splash_icon" : "@mipmap/ic_launcher_foreground";

  const baseStylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="colorPrimary">#8B5CF6</item>
        <item name="colorPrimaryDark">#000000</item>
        <item name="colorAccent">#38BDF8</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:background">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">#000000</item>
        <item name="windowSplashScreenAnimatedIcon">${splashIconRef}</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`;
  fs.writeFileSync(path.join(valuesDir, "styles.xml"), baseStylesXml, "utf8");

  const v31StylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">#000000</item>
        <item name="windowSplashScreenAnimatedIcon">${splashIconRef}</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:windowSplashScreenBackground">#000000</item>
        <item name="android:windowSplashScreenAnimatedIcon">${splashIconRef}</item>
        <item name="android:windowSplashScreenIconBackgroundColor">#000000</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`;
  fs.writeFileSync(path.join(valuesV31Dir, "styles.xml"), v31StylesXml, "utf8");
  console.log("✅ Patched Android pure-black #000000 splash themes (values/styles.xml + values-v31/styles.xml).");
}

function patchIOS() {
  const iosAppDir = path.join(ROOT, "ios", "App", "App");
  const plistPath = path.join(iosAppDir, "Info.plist");
  if (!fs.existsSync(plistPath)) {
    console.warn("⚠️ iOS project not found yet. Run 'npx cap add ios' first.");
    return;
  }

  let plist = fs.readFileSync(plistPath, "utf8");
  const additions = [];

  if (!plist.includes("NSLocationWhenInUseUsageDescription")) {
    additions.push(`
	<key>NSLocationWhenInUseUsageDescription</key>
	<string>Tournyx Esports uses your location during login for regional tournament eligibility and fair-play verification.</string>`);
  }
  if (!plist.includes("NSMicrophoneUsageDescription")) {
    additions.push(`
	<key>NSMicrophoneUsageDescription</key>
	<string>Tournyx Esports uses your microphone for live Squad Voice comms.</string>`);
  }
  if (!plist.includes("NSCameraUsageDescription")) {
    additions.push(`
	<key>NSCameraUsageDescription</key>
	<string>Tournyx Esports uses your camera to capture profile avatars, QR codes, and match proof.</string>`);
  }
  if (!plist.includes("NSFaceIDUsageDescription")) {
    additions.push(`
	<key>NSFaceIDUsageDescription</key>
	<string>Use Face ID to protect your Tournyx Winnings Vault and quick account switching.</string>`);
  }
  if (!plist.includes("NSPhotoLibraryUsageDescription")) {
    additions.push(`
	<key>NSPhotoLibraryUsageDescription</key>
	<string>Tournyx Esports accesses your library so you can upload clutch reels, posters, and thumbnails.</string>`);
  }
  if (!plist.includes("NSPhotoLibraryAddUsageDescription")) {
    additions.push(`
	<key>NSPhotoLibraryAddUsageDescription</key>
	<string>Tournyx Esports saves E-Certificates, Esports Resumes, and match entry passes to your device.</string>`);
  }
  if (!plist.includes("UIBackgroundModes")) {
    additions.push(`
	<key>UIBackgroundModes</key>
	<array>
		<string>audio</string>
		<string>fetch</string>
		<string>remote-notification</string>
	</array>`);
  }
  if (!plist.includes("CFBundleURLTypes")) {
    additions.push(`
	<key>CFBundleURLTypes</key>
	<array>
		<dict>
			<key>CFBundleURLName</key>
			<string>in.tournyx.app.oauth</string>
			<key>CFBundleURLSchemes</key>
			<array>
				<string>in.tournyx.app</string>
				<string>tournyx</string>
			</array>
		</dict>
	</array>`);
  }
  if (!plist.includes("UIUserInterfaceStyle")) {
    additions.push(`
	<key>UIUserInterfaceStyle</key>
	<string>Dark</string>`);
  }
  if (!plist.includes("CADisableMinimumFrameDurationOnPhone")) {
    additions.push(`
	<key>CADisableMinimumFrameDurationOnPhone</key>
	<true/>`);
  }
  if (!plist.includes("NSAppTransportSecurity")) {
    additions.push(`
	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsArbitraryLoads</key>
		<false/>
	</dict>`);
  }
  if (!plist.includes("LSApplicationQueriesSchemes")) {
    additions.push(`
	<key>LSApplicationQueriesSchemes</key>
	<array>
		<string>freefiremax</string>
		<string>freefireth</string>
		<string>pubg</string>
		<string>cod</string>
		<string>clashroyale</string>
		<string>whatsapp</string>
		<string>upi</string>
		<string>tez</string>
		<string>phonepe</string>
		<string>paytmmp</string>
		<string>bhim</string>
		<string>discord</string>
		<string>youtube</string>
	</array>`);
  }

  if (additions.length > 0) {
    plist = plist.replace(/<\/dict>\s*<\/plist>/i, `${additions.join("\n")}\n</dict>\n</plist>`);
    fs.writeFileSync(plistPath, plist, "utf8");
    console.log("✅ Patched iOS Info.plist (v12.2: ATS + UPI + Deep Links).");
  }

  const privacyManifest = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>NSPrivacyTracking</key>
	<false/>
	<key>NSPrivacyTrackingDomains</key>
	<array/>
	<key>NSPrivacyCollectedDataTypes</key>
	<array>
		<dict>
			<key>NSPrivacyCollectedDataType</key>
			<string>NSPrivacyCollectedDataTypeEmailAddress</string>
			<key>NSPrivacyCollectedDataTypeLinked</key>
			<true/>
			<key>NSPrivacyCollectedDataTypeTracking</key>
			<false/>
			<key>NSPrivacyCollectedDataTypePurposes</key>
			<array>
				<string>NSPrivacyCollectedDataTypePurposeAppFunctionality</string>
			</array>
		</dict>
	</array>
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
  fs.writeFileSync(path.join(iosAppDir, "PrivacyInfo.xcprivacy"), privacyManifest, "utf8");
  console.log("✅ Generated Apple PrivacyInfo.xcprivacy.");

  const appDelegatePath = path.join(iosAppDir, "AppDelegate.swift");
  if (fs.existsSync(appDelegatePath)) {
    let swift = fs.readFileSync(appDelegatePath, "utf8");
    if (!swift.includes("overrideUserInterfaceStyle")) {
      swift = swift.replace(
        /func application\(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: \[UIApplication\.LaunchOptionsKey: Any\]\?\) -> Bool \{/,
        `func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window?.backgroundColor = UIColor.black
        window?.overrideUserInterfaceStyle = .dark`
      );
      fs.writeFileSync(appDelegatePath, swift, "utf8");
    }
  }
}

if (target === "android") patchAndroid();
else if (target === "ios") patchIOS();
else {
  patchAndroid();
  patchIOS();
}
