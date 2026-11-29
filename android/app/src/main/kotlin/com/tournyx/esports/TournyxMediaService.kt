package com.tournyx.esports

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class TournyxMediaService : Service() {

    companion object {
        const val CHANNEL_ID = "tournyx_clan_voice_live"
        const val NOTIFICATION_ID = 44010

        const val ACTION_START_VOICE = "com.tournyx.esports.ACTION_START_VOICE"
        const val ACTION_START_SHARE = "com.tournyx.esports.ACTION_START_SHARE"
        const val ACTION_STOP_SHARE = "com.tournyx.esports.ACTION_STOP_SHARE"
        const val ACTION_STOP_ALL = "com.tournyx.esports.ACTION_STOP_ALL"

        const val EXTRA_ROOM_NAME = "room_name"
        const val EXTRA_LOW_LATENCY_WIFI = "low_latency_wifi"
        const val EXTRA_MAX_KBPS = "max_kbps"
    }

    private var wifiLock: WifiManager.WifiLock? = null
    private var currentRoomName: String = "Squad Voice"
    private var isSharing: Boolean = false
    private var shareBitrateKbps: Int = 550

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START_VOICE

        when (action) {
            ACTION_STOP_ALL -> {
                releaseWifiLock()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }

            ACTION_START_VOICE -> {
                currentRoomName = intent?.getStringExtra(EXTRA_ROOM_NAME) ?: currentRoomName
                val wantLowLatency = intent?.getBooleanExtra(EXTRA_LOW_LATENCY_WIFI, true) ?: true
                if (wantLowLatency) acquireLowLatencyWifiLock()
                promoteToForeground()
            }

            ACTION_START_SHARE -> {
                currentRoomName = intent?.getStringExtra(EXTRA_ROOM_NAME) ?: currentRoomName
                shareBitrateKbps = intent?.getIntExtra(EXTRA_MAX_KBPS, 550) ?: 550
                isSharing = true
                acquireLowLatencyWifiLock()
                promoteToForeground()
            }

            ACTION_STOP_SHARE -> {
                isSharing = false
                promoteToForeground()
            }
        }

        return START_STICKY
    }

    private fun promoteToForeground() {
        val hasMicPermission = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasMicPermission) {
            stopSelf()
            return
        }

        val notification = buildNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (_: Exception) {
            stopSelf()
        }
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, TournyxMediaService::class.java).apply {
            action = ACTION_STOP_ALL
        }
        val stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = if (isSharing) {
            "Tournyx Screen Share & Voice Live"
        } else {
            "Tournyx Clan Voice • $currentRoomName"
        }

        val body = if (isSharing) {
            "Adaptive ${shareBitrateKbps} kbps cap • Privacy Shield ON • Game ping protected"
        } else {
            "Low-Latency QoS Audio Active • Tap to return to squad"
        }

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openPending)
            .addAction(0, "Disconnect", stopPending)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Tournyx Clan Voice & Screen Share",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps squad voice and screen sharing active while gaming."
                setShowBadge(false)
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.createNotificationChannel(channel)
        }
    }

    @Suppress("DEPRECATION")
    private fun acquireLowLatencyWifiLock() {
        try {
            if (wifiLock?.isHeld == true) return
            val wifiManager = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                ?: return
            val lockMode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                WifiManager.WIFI_MODE_FULL_LOW_LATENCY
            } else {
                WifiManager.WIFI_MODE_FULL_HIGH_PERF
            }
            wifiLock = wifiManager.createWifiLock(lockMode, "Tournyx:LowLatencyVoiceLock").apply {
                setReferenceCounted(false)
                acquire()
            }
        } catch (_: Exception) {}
    }

    private fun releaseWifiLock() {
        try {
            if (wifiLock?.isHeld == true) {
                wifiLock?.release()
            }
            wifiLock = null
        } catch (_: Exception) {}
    }

    override fun onDestroy() {
        releaseWifiLock()
        super.onDestroy()
    }
}
