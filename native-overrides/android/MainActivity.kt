package `in`.tournyx.app

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Display
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import com.getcapacitor.BridgeActivity
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import org.json.JSONObject

class MainActivity : BridgeActivity() {

    private var activeRefreshRateHz: Int = 60
    private var highRefreshUnlocked: Boolean = false
    private var appUpdateManager: AppUpdateManager? = null

    @Volatile private var shareMaxShortSide: Int = 720
    @Volatile private var shareFrameIntervalMs: Int = 33
    @Volatile private var shareJpegQuality: Int = 82

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        unlockHighestDisplayRefreshRate()
        configureHardwareWebView()
        checkGooglePlayFlexibleUpdate()
        intent?.let { handleDeepLinkIntent(it) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleDeepLinkIntent(intent)
    }

    private fun unlockHighestDisplayRefreshRate() {
        try {
            val activeDisplay: Display? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay
            }
            if (activeDisplay == null) return

            val currentMode = activeDisplay.mode
            val bestMode = activeDisplay.supportedModes
                .filter { it.physicalWidth == currentMode.physicalWidth && it.physicalHeight == currentMode.physicalHeight }
                .maxByOrNull { it.refreshRate } ?: currentMode

            val lp = window.attributes
            lp.preferredDisplayModeId = bestMode.modeId
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                lp.preferredRefreshRate = bestMode.refreshRate
            }
            window.attributes = lp

            activeRefreshRateHz = bestMode.refreshRate.toInt().coerceAtLeast(60)
            highRefreshUnlocked = activeRefreshRateHz >= 90
        } catch (_: Exception) {
            activeRefreshRateHz = 60
            highRefreshUnlocked = false
        }
    }

    private fun configureHardwareWebView() {
        val webView = bridge?.webView ?: return
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.settings.apply {
            mediaPlaybackRequiresUserGesture = false
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
        }
        webView.addJavascriptInterface(TournyxJsBridge(), "TournyxAndroidBridge")
    }

    private fun checkGooglePlayFlexibleUpdate() {
        try {
            val mgr = AppUpdateManagerFactory.create(applicationContext)
            appUpdateManager = mgr
            mgr.appUpdateInfo.addOnSuccessListener { info ->
                if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
                    info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)
                ) {
                    try {
                        mgr.startUpdateFlow(
                            info,
                            this,
                            AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build()
                        )
                    } catch (_: Exception) {}
                }
            }
        } catch (_: Exception) {}
    }

    private fun handleDeepLinkIntent(incoming: Intent) {
        val rawUrl = incoming.data?.toString() ?: return
        if (rawUrl.isBlank()) return
        val safeJsArg = JSONObject.quote(rawUrl)
        bridge?.webView?.postDelayed({
            bridge?.webView?.evaluateJavascript(
                "window.TournyxShell?.handleDeepLink?.($safeJsArg);",
                null
            )
        }, 280)
    }

    inner class TournyxJsBridge {
        @JavascriptInterface
        fun getGameEngineBoostInfo(): String {
            return JSONObject().apply {
                put("refreshRate", activeRefreshRateHz)
                put("highRefreshUnlocked", highRefreshUnlocked)
                put("sdkInt", Build.VERSION.SDK_INT)
                put("shareShortSide", shareMaxShortSide)
            }.toString()
        }

        @JavascriptInterface
        fun setSecureScreen(secure: Boolean) {
            runOnUiThread {
                if (secure) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }
        }

        @JavascriptInterface
        fun setScreenShareProfile(maxShortSide: Int, frameIntervalMs: Int, jpegQuality: Int) {
            shareMaxShortSide = maxShortSide.coerceIn(720, 1080)
            shareFrameIntervalMs = frameIntervalMs.coerceIn(28, 66)
            shareJpegQuality = jpegQuality.coerceIn(70, 92)
        }

        @JavascriptInterface
        fun setSpeakerphone(enabled: Boolean) {
            try {
                val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                am.mode = AudioManager.MODE_IN_COMMUNICATION
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (enabled) {
                        val spk = am.availableCommunicationDevices.firstOrNull {
                            it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
                        }
                        if (spk != null) am.setCommunicationDevice(spk)
                    } else {
                        am.clearCommunicationDevice()
                    }
                } else {
                    @Suppress("DEPRECATION")
                    am.isSpeakerphoneOn = enabled
                }
            } catch (_: Exception) {}
        }

        @JavascriptInterface
        fun launchGamePackage(packageName: String): Boolean {
            if (!packageName.matches(Regex("^[a-zA-Z0-9._]{4,80}$"))) return false
            return try {
                val launchIntent = packageManager.getLaunchIntentForPackage(packageName) ?: return false
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(launchIntent)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun openExternalUrl(rawUrl: String) {
            val clean = rawUrl.trim()
            if (!clean.startsWith("https://") && !clean.startsWith("http://")) return
            runOnUiThread {
                try {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(clean))
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(intent)
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun openOAuthUrl(rawUrl: String) {
            val clean = rawUrl.trim()
            if (!clean.startsWith("https://")) return
            runOnUiThread {
                try {
                    val params = CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(0xFF050508.toInt())
                        .build()
                    CustomTabsIntent.Builder()
                        .setDefaultColorSchemeParams(params)
                        .setShowTitle(true)
                        .build()
                        .launchUrl(this@MainActivity, Uri.parse(clean))
                } catch (_: Exception) {
                    openExternalUrl(clean)
                }
            }
        }

        @JavascriptInterface
        fun saveBase64File(filename: String, dataUrlOrBase64: String, mimeType: String): Boolean {
            return try {
                val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "Tournyx_File.png" }
                val pureB64 = if (dataUrlOrBase64.contains(",")) dataUrlOrBase64.substringAfter(",") else dataUrlOrBase64
                val bytes = Base64.decode(pureB64, Base64.DEFAULT)
                val safeMime = if (mimeType.contains("/")) mimeType else "application/octet-stream"

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val cv = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, safeMime)
                        put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/Tournyx")
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: return false
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    true
                } else {
                    false
                }
            } catch (_: Exception) {
                false
            }
        }
    }
}
