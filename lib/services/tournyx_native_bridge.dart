import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../core/cache/offline_vault_cache.dart';
import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';
import '../core/security/biometric_auth_service.dart';
import '../core/theme/tournyx_theme.dart';
import 'game_launcher_service.dart';
import 'voice_screenshare_service.dart';
import 'welcome_notification_service.dart';

class TournyxBridgeCallbacks {
  final ValueChanged<bool> onScrollNavVisibility;
  final VoidCallback onOpenOfflineVault;
  final VoidCallback onOpenQrScanner;
  final ValueChanged<int> onSwitchTab;
  final ValueChanged<String> onNavigateUrl;

  const TournyxBridgeCallbacks({
    required this.onScrollNavVisibility,
    required this.onOpenOfflineVault,
    required this.onOpenQrScanner,
    required this.onSwitchTab,
    required this.onNavigateUrl,
  });
}

class TournyxNativeBridge {
  static const String channelName = 'TournyxBridge';

  /// JS payload injected into every Tournyx page on load so web pages integrate
  /// natively with haptics, Offline Vault, Voice QoS, Game Launchers & PDF/PNG export.
  static String buildInjectionScript() {
    final platform = (!kIsWeb && Platform.isIOS) ? 'ios' : 'android';
    final perf = TournyxPerfController.instance;
    final qosJson = jsonEncode(VoiceScreenShareService.instance.getWebRtcQoSConfig());
    final privacyForced = VoiceScreenShareService.instance.isPrivacyShieldForced;

    return '''
(function() {
  try {
    document.documentElement.classList.add('is-native-app');
    document.documentElement.setAttribute('data-perf-tier', '${perf.tierName}');
    if (${privacyForced ? 'true' : 'false'}) {
      document.documentElement.classList.add('privacy-shield-on');
    }

    function postToNative(action, payload) {
      if (window.$channelName && typeof window.$channelName.postMessage === 'function') {
        window.$channelName.postMessage(JSON.stringify({
          action: action,
          payload: payload || {}
        }));
      }
    }

    window.TournyxNative = {
      isNative: true,
      platform: '$platform',
      appVersion: '${TournyxConfig.appVersion}',
      lowDataMode: ${ConnectivityEngine.instance.effectiveLowData ? 'true' : 'false'},
      qosConfig: $qosJson,

      haptic: function(style) { postToNative('haptic', { style: style || 'light' }); },
      setPerfTier: function(tier) { postToNative('set_perf_tier', { tier: tier }); },
      setLowData: function(enabled) { postToNative('set_low_data', { enabled: !!enabled }); },

      launchGame: function(opts) { postToNative('launch_game', opts || {}); },
      pinRoomPassword: function(opts) { postToNative('pin_room_password', opts || {}); },

      syncMatches: function(matches) {
        if (Array.isArray(matches)) postToNative('sync_matches', { matches: matches });
      },
      syncUser: function(userObj, isNewSignup) {
        if (userObj && typeof userObj === 'object') {
          postToNative('sync_user', { user: userObj, isNewSignup: !!isNewSignup });
        }
      },

      joinVoiceRoom: function(opts) { postToNative('voice_join', opts || {}); },
      leaveVoiceRoom: function() { postToNative('voice_leave', {}); },
      syncVoiceState: function(opts) { postToNative('voice_sync', opts || {}); },
      startScreenShare: function() { postToNative('screen_share_start', {}); },
      stopScreenShare: function() { postToNative('screen_share_stop', {}); },
      getQoSConfig: function() { return window.TournyxNative.qosConfig; },

      saveFile: function(filename, dataUrlOrBase64, mimeType) {
        postToNative('save_file', {
          filename: filename || 'tournyx-file.png',
          data: dataUrlOrBase64 || '',
          mimeType: mimeType || 'application/octet-stream'
        });
      },
      share: function(title, text, url) {
        postToNative('share', { title: title || 'Tournyx Esports', text: text || '', url: url || '' });
      },
      openExternal: function(url) { postToNative('open_external', { url: url || '' }); },
      openOfflineVault: function() { postToNative('open_offline_vault', {}); },
      openQrScanner: function() { postToNative('open_qr_scanner', {}); },
      logout: function() { postToNative('logout', {}); }
    };

    // Auto-hydrate Native Offline Vault whenever page loads user/matches from localStorage
    if (!window.__txBridgeWired) {
      window.__txBridgeWired = true;

      setTimeout(function() {
        try {
          var rawUser = localStorage.getItem('tournyx_user');
          if (rawUser && rawUser !== 'undefined') {
            var u = JSON.parse(rawUser);
            if (u && u.email && u.email !== 'guest@tournyx.com') {
              var isNew = sessionStorage.getItem('tx_just_signed_up') === 'true';
              if (isNew) sessionStorage.removeItem('tx_just_signed_up');
              postToNative('sync_user', { user: u, isNewSignup: isNew });
            }
          }
          var rawMatches = localStorage.getItem('tournyx_my_matches_v10');
          if (rawMatches) {
            var mParsed = JSON.parse(rawMatches);
            var mList = Array.isArray(mParsed) ? mParsed : (mParsed && Array.isArray(mParsed.matches) ? mParsed.matches : []);
            if (mList.length) postToNative('sync_matches', { matches: mList });
          }
        } catch (e) {}
      }, 450);

      // Smooth Scroll-Direction Reporter for Native Bottom Nav Auto-Hide
      var lastY = window.scrollY || 0;
      var ticking = false;
      window.addEventListener('scroll', function() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function() {
          var y = Math.max(0, window.scrollY || 0);
          var dy = y - lastY;
          if (y <= 28 || dy < -14) {
            postToNative('scroll_nav', { visible: true });
          } else if (y > 80 && dy > 18) {
            postToNative('scroll_nav', { visible: false });
          }
          lastY = y;
          ticking = false;
        });
      }, { passive: true });

      // Intercept data:image / data:application/pdf download anchors so Resume PDF & Entry Pass PNG save natively
      document.addEventListener('click', function(ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;
        if (!a) return;
        var href = a.getAttribute('href') || '';
        if (href.indexOf('data:') === 0) {
          ev.preventDefault();
          postToNative('save_file', {
            filename: a.getAttribute('download') || 'Tournyx_Document',
            data: href
          });
        }
      }, true);
    }
  } catch (err) {}
})();
''';
  }

  /// Push live native state updates (Graphics Tier, Low-Data, Privacy Shield, QoS) into an active WebView
  static Future<void> pushNativeStateToWebView(WebViewController controller) async {
    final perf = TournyxPerfController.instance;
    final privacy = VoiceScreenShareService.instance.isPrivacyShieldForced;
    final qosJson = jsonEncode(VoiceScreenShareService.instance.getWebRtcQoSConfig());
    final lowData = ConnectivityEngine.instance.effectiveLowData;

    final js = '''
(function() {
  try {
    document.documentElement.setAttribute('data-perf-tier', '${perf.tierName}');
    if (${privacy ? 'true' : 'false'}) {
      document.documentElement.classList.add('privacy-shield-on');
    } else if (localStorage.getItem('tournyx_profile_privacy') !== 'true') {
      document.documentElement.classList.remove('privacy-shield-on');
    }
    if (window.TournyxNative) {
      window.TournyxNative.lowDataMode = ${lowData ? 'true' : 'false'};
      window.TournyxNative.qosConfig = $qosJson;
    }
  } catch (e) {}
})();
''';
    try {
      await controller.runJavaScript(js);
    } catch (_) {}
  }

  /// Handle incoming JSON bridge messages from `window.TournyxNative`
  static Future<void> handleMessage({
    required BuildContext context,
    required String rawMessage,
    required TournyxBridgeCallbacks callbacks,
  }) async {
    Map<String, dynamic> decoded;
    try {
      final obj = jsonDecode(rawMessage);
      if (obj is! Map) return;
      decoded = Map<String, dynamic>.from(obj);
    } catch (_) {
      return;
    }

    final action = (decoded['action'] ?? '').toString();
    final payload = decoded['payload'] is Map
        ? Map<String, dynamic>.from(decoded['payload'] as Map)
        : <String, dynamic>{};

    switch (action) {
      case 'haptic':
        final style = (payload['style'] ?? 'light').toString();
        if (style == 'heavy') {
          HapticFeedback.heavyImpact();
        } else if (style == 'selection') {
          HapticFeedback.selectionClick();
        } else {
          HapticFeedback.lightImpact();
        }
        break;

      case 'scroll_nav':
        callbacks.onScrollNavVisibility(payload['visible'] != false);
        break;

      case 'set_perf_tier':
        final tier = (payload['tier'] ?? '').toString().toLowerCase();
        if (tier == 'ultra') {
          await TournyxPerfController.instance.setTier(PerfTier.ultra);
        } else if (tier == 'lite') {
          await TournyxPerfController.instance.setTier(PerfTier.lite);
        } else if (tier == 'balanced') {
          await TournyxPerfController.instance.setTier(PerfTier.balanced);
        }
        break;

      case 'set_low_data':
        await TournyxPerfController.instance
            .setLowDataMode(payload['enabled'] == true);
        break;

      case 'sync_user':
        final rawUser = payload['user'];
        if (rawUser is Map) {
          final userMap = Map<String, dynamic>.from(rawUser);
          await OfflineVaultCache.instance.saveUserProfile(userMap);

          final email = (userMap['email'] ?? '').toString().trim().toLowerCase();
          final ign = (userMap['ign'] ?? userMap['username'] ?? 'Athlete').toString();
          final role = (userMap['role'] ?? 'player').toString();
          final dossierId = (userMap['invite_code'] ?? 'TRNX-PRO').toString();
          final phone = (userMap['phone'] ?? '').toString();

          if (email.isNotEmpty && email != 'guest@tournyx.com') {
            await WelcomeNotificationService.instance.syncPushIdentity(
              email: email,
              role: role,
              ign: ign,
            );
            if (context.mounted) {
              await WelcomeNotificationService.instance.checkAndDispatchNewUserWelcome(
                context: context,
                email: email,
                playerIgn: ign,
                dossierId: dossierId,
                phone: phone,
                isExplicitNewSignup: payload['isNewSignup'] == true,
                onSetupUid: () => callbacks.onSwitchTab(4),
                onJoinFreeScrim: () =>
                    callbacks.onNavigateUrl('${TournyxConfig.webOrigin}/explore.html?native=1&tab=scrims'),
              );
            }
          }
        }
        break;

      case 'sync_matches':
        final rawList = payload['matches'];
        if (rawList is List) {
          final matches = rawList
              .whereType()
              .map((m) => Map<String, dynamic>.from(m))
              .toList();
          await OfflineVaultCache.instance.saveRegisteredMatches(matches);
        }
        break;

      case 'launch_game':
        await GameLauncherService.instance.launchGameForMatch(
          gameName: (payload['game'] ?? 'Free Fire MAX').toString(),
          roomId: (payload['roomId'] ?? payload['room_id'] ?? '').toString(),
          roomPass: (payload['roomPass'] ?? payload['room_pass'] ?? '').toString(),
          slotLabel: (payload['slotLabel'] ?? '').toString(),
          matchId: (payload['matchId'] ?? '').toString(),
          ffEdition: (payload['ffEdition'] ?? 'max').toString(),
        );
        break;

      case 'pin_room_password':
        await GameLauncherService.instance.show60sPasswordNotification(
          gameName: (payload['game'] ?? 'Tournament').toString(),
          roomId: (payload['roomId'] ?? '').toString(),
          roomPass: (payload['roomPass'] ?? '').toString(),
          slotLabel: (payload['slotLabel'] ?? '').toString(),
          matchId: (payload['matchId'] ?? '').toString(),
        );
        break;

      case 'voice_join':
        await VoiceScreenShareService.instance.joinVoiceRoom(
          roomId: (payload['roomId'] ?? 'squad').toString(),
          roomName: (payload['roomName'] ?? 'Squad Voice').toString(),
          memberCount: (payload['memberCount'] is int) ? payload['memberCount'] as int : 1,
        );
        break;

      case 'voice_sync':
        VoiceScreenShareService.instance.syncStateFromWeb(
          connected: payload['connected'] == true,
          roomId: payload['roomId']?.toString(),
          roomName: payload['roomName']?.toString(),
          memberCount: payload['memberCount'] is int ? payload['memberCount'] as int : null,
          muted: payload['muted'] is bool ? payload['muted'] as bool : null,
          sharing: payload['sharing'] is bool ? payload['sharing'] as bool : null,
        );
        break;

      case 'voice_leave':
        await VoiceScreenShareService.instance.leaveVoiceRoom();
        break;

      case 'screen_share_start':
        await VoiceScreenShareService.instance.startScreenShare();
        break;

      case 'screen_share_stop':
        await VoiceScreenShareService.instance.stopScreenShare();
        break;

      case 'save_file':
        await _saveAndShareBase64File(
          filename: (payload['filename'] ?? 'Tournyx_File.png').toString(),
          rawData: (payload['data'] ?? '').toString(),
        );
        break;

      case 'share':
        final title = (payload['title'] ?? 'Tournyx Esports').toString();
        final text = (payload['text'] ?? '').toString();
        final url = (payload['url'] ?? '').toString();
        final combined = [text, url].where((s) => s.trim().isNotEmpty).join('\n');
        if (combined.isNotEmpty) {
          await Share.share(combined, subject: title);
        }
        break;

      case 'open_external':
        final uri = Uri.tryParse((payload['url'] ?? '').toString());
        if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http' || TournyxConfig.isExternalNativeUri(uri))) {
          await GameLauncherService.instance.openExternalUri(uri);
        }
        break;

      case 'open_offline_vault':
        callbacks.onOpenOfflineVault();
        break;

      case 'open_qr_scanner':
        callbacks.onOpenQrScanner();
        break;

      case 'logout':
        await VoiceScreenShareService.instance.leaveVoiceRoom(silent: true);
        await BiometricAuthService.instance.clearActiveSession();
        await OfflineVaultCache.instance.clearPrivateVaultOnLogout();
        break;
    }
  }

  /// Writes exported PDFs / PNGs natively and opens OS Save/Share sheet
  static Future<void> _saveAndShareBase64File({
    required String filename,
    required String rawData,
  }) async {
    if (rawData.trim().isEmpty) return;
    try {
      String base64Part = rawData.trim();
      if (base64Part.contains(',')) {
        base64Part = base64Part.split(',').last;
      }
      final bytes = base64Decode(base64Part);
      final safeName = filename.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
      final dir = await getTemporaryDirectory();
      final outFile = File('${dir.path}/$safeName');
      await outFile.writeAsBytes(bytes, flush: true);

      OfflineVaultCache.instance.trackDataBytes(bytes.length);
      ConnectivityEngine.instance.showObsidianToast(
        'Saved $safeName — choose Gallery, Files, or WhatsApp',
      );
      await Share.shareXFiles([XFile(outFile.path)], text: 'Official Tournyx Esports Document');
    } catch (_) {
      ConnectivityEngine.instance.showObsidianToast(
        'Could not export document right now.',
        isError: true,
      );
    }
  }
}
