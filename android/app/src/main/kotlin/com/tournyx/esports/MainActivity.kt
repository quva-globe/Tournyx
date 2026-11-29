package com.tournyx.esports

import android.content.Intent
import android.os.Build
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    companion object {
        private const val MEDIA_CHANNEL = "com.tournyx.esports/media_service"

        // Strict allowlist of official Indian esports packages launchable via 1-Tap Launch
        private val ALLOWED_GAME_PACKAGES = setOf(
            "com.dts.freefiremax",
            "com.dts.freefireth",
            "com.pubg.imobile",
            "com.activision.callofduty.shooter",
            "com.supercell.clashroyale"
        )
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, MEDIA_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "startVoiceService" -> {
                        val roomName = call.argument<String>("roomName") ?: "Squad Voice"
                        val lowLatencyWifi = call.argument<Boolean>("enableLowLatencyWifi") ?: true
                        val intent = Intent(this, TournyxMediaService::class.java).apply {
                            action = TournyxMediaService.ACTION_START_VOICE
                            putExtra(TournyxMediaService.EXTRA_ROOM_NAME, roomName)
                            putExtra(TournyxMediaService.EXTRA_LOW_LATENCY_WIFI, lowLatencyWifi)
                        }
                        startForegroundCompat(intent)
                        result.success(true)
                    }

                    "startScreenShareService" -> {
                        val roomName = call.argument<String>("roomName") ?: "Tournyx Squad"
                        val maxKbps = call.argument<Int>("maxBitrateKbps") ?: 550
                        val intent = Intent(this, TournyxMediaService::class.java).apply {
                            action = TournyxMediaService.ACTION_START_SHARE
                            putExtra(TournyxMediaService.EXTRA_ROOM_NAME, roomName)
                            putExtra(TournyxMediaService.EXTRA_MAX_KBPS, maxKbps)
                        }
                        startForegroundCompat(intent)
                        result.success(true)
                    }

                    "stopScreenShareService" -> {
                        val intent = Intent(this, TournyxMediaService::class.java).apply {
                            action = TournyxMediaService.ACTION_STOP_SHARE
                        }
                        try {
                            startService(intent)
                        } catch (_: Exception) {}
                        result.success(true)
                    }

                    "stopAllMediaServices" -> {
                        try {
                            stopService(Intent(this, TournyxMediaService::class.java))
                        } catch (_: Exception) {}
                        result.success(true)
                    }

                    "launchGamePackage" -> {
                        val pkg = call.argument<String>("packageName")?.trim().orEmpty()
                        if (pkg.isEmpty() || !ALLOWED_GAME_PACKAGES.contains(pkg)) {
                            result.success(false)
                            return@setMethodCallHandler
                        }
                        val launched = tryLaunchInstalledPackage(pkg)
                        result.success(launched)
                    }

                    else -> result.notImplemented()
                }
            }
    }

    private fun startForegroundCompat(intent: Intent) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(this, intent)
            } else {
                startService(intent)
            }
        } catch (_: Exception) {}
    }

    private fun tryLaunchInstalledPackage(packageName: String): Boolean {
        return try {
            val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(launchIntent)
                true
            } else {
                false
            }
        } catch (_: Exception) {
            false
        }
    }
}
