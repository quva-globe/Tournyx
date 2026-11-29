import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';

class GameLauncherService {
  GameLauncherService._();
  static final GameLauncherService instance = GameLauncherService._();

  static const MethodChannel _nativeChannel =
      MethodChannel('com.tournyx.esports/media_service');

  final FlutterLocalNotificationsPlugin _notifications =
      FlutterLocalNotificationsPlugin();

  bool _notifInitialized = false;
  Timer? _passwordAutoCancelTimer;
  void Function(String payload)? _onNotificationTap;

  static const int _kPasswordNotifId = 10401;
  static const int _kWelcomeNotifId = 10402;
  static const int _kAlertNotifId = 10403;

  Future<void> init({void Function(String payload)? onTap}) async {
    _onNotificationTap = onTap;
    if (_notifInitialized) return;
    _notifInitialized = true;

    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosInit = DarwinInitializationSettings(
      requestAlertPermission: false,
      requestBadgePermission: false,
      requestSoundPermission: false,
    );

    try {
      await _notifications.initialize(
        const InitializationSettings(android: androidInit, iOS: iosInit),
        onDidReceiveNotificationResponse: (NotificationResponse resp) {
          final payload = resp.payload;
          if (payload != null && payload.isNotEmpty) {
            _onNotificationTap?.call(payload);
          }
        },
      );
    } catch (_) {}
  }

  Future<void> requestNotificationPermissionIfNeeded() async {
    try {
      if (!kIsWeb && Platform.isAndroid) {
        await _notifications
            .resolvePlatformSpecificImplementation<
                AndroidFlutterLocalNotificationsPlugin>()
            ?.requestNotificationsPermission();
      } else if (!kIsWeb && Platform.isIOS) {
        await _notifications
            .resolvePlatformSpecificImplementation<
                IOSFlutterLocalNotificationsPlugin>()
            ?.requestPermissions(alert: true, badge: true, sound: true);
      }
    } catch (_) {}
  }

  /// General instant Tournyx OS notification (Welcome greetings, Room Unlocked alerts)
  Future<void> showInstantNotification({
    required String title,
    required String body,
    String payload = '',
    bool isWelcome = false,
  }) async {
    await init(onTap: _onNotificationTap);
    const androidDetails = AndroidNotificationDetails(
      'tournyx_arena_alerts',
      'Tournyx Arena Alerts',
      channelDescription: 'Official Tournyx match rooms, payouts, and welcome alerts.',
      importance: Importance.high,
      priority: Priority.high,
      autoCancel: true,
    );
    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
    );

    try {
      await _notifications.show(
        isWelcome ? _kWelcomeNotifId : _kAlertNotifId,
        title,
        body,
        const NotificationDetails(android: androidDetails, iOS: iosDetails),
        payload: payload,
      );
    } catch (_) {}
  }

  /// 60-Second Pinned Password Notification (Pull down status bar inside game to read Pass!)
  Future<void> show60sPasswordNotification({
    required String gameName,
    required String roomId,
    required String roomPass,
    String slotLabel = '',
    String matchId = '',
  }) async {
    await init(onTap: _onNotificationTap);
    await requestNotificationPermissionIfNeeded();

    final slotSuffix = slotLabel.isNotEmpty ? ' • $slotLabel' : '';
    final title = 'Password: $roomPass$slotSuffix';
    final body =
        'Room ID ($roomId) copied. Paste inside $gameName & enter Pass: $roomPass.';

    const androidDetails = AndroidNotificationDetails(
      'tournyx_room_launch',
      'Tournyx Room Launch Vault',
      channelDescription: '60-second temporary Room Password banner during game launch.',
      importance: Importance.max,
      priority: Priority.max,
      timeoutAfter: 60000,
      autoCancel: true,
      ticker: 'Tournyx Room Credentials Ready',
    );
    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentSound: true,
    );

    try {
      await _notifications.show(
        _kPasswordNotifId,
        title,
        body,
        const NotificationDetails(android: androidDetails, iOS: iosDetails),
        payload: matchId.isNotEmpty ? 'tournyx://matches?focus=$matchId' : '',
      );
    } catch (_) {}

    _passwordAutoCancelTimer?.cancel();
    _passwordAutoCancelTimer = Timer(const Duration(seconds: 60), () {
      _notifications.cancel(_kPasswordNotifId);
    });
  }

  /// 1-Tap Pro Match Launch: Copy Room ID -> Pin 60s Password -> Open Installed Game Directly
  Future<bool> launchGameForMatch({
    required String gameName,
    required String roomId,
    required String roomPass,
    String slotLabel = '',
    String matchId = '',
    String ffEdition = 'max',
  }) async {
    HapticFeedback.heavyImpact();

    // 1. Copy Room ID directly to OS Clipboard
    if (roomId.trim().isNotEmpty) {
      await Clipboard.setData(ClipboardData(text: roomId.trim()));
    }

    // 2. Pin 60-second Password Notification
    if (roomPass.trim().isNotEmpty) {
      await show60sPasswordNotification(
        gameName: gameName,
        roomId: roomId,
        roomPass: roomPass,
        slotLabel: slotLabel,
        matchId: matchId,
      );
    }

    // 3. Resolve Target Game Key
    final g = gameName.toLowerCase();
    String pkgKey = 'freefiremax';
    String iosScheme = 'freefiremax://';

    if (g.contains('bgmi') || g.contains('pubg')) {
      pkgKey = 'bgmi';
      iosScheme = 'pubg://';
    } else if (g.contains('cod')) {
      pkgKey = 'codm';
      iosScheme = 'cod://';
    } else if (g.contains('clash')) {
      pkgKey = 'clashroyale';
      iosScheme = 'clashroyale://';
    } else if (g.contains('free fire') || g.contains('ff')) {
      pkgKey = ffEdition == 'std' ? 'freefire' : 'freefiremax';
      iosScheme = ffEdition == 'std' ? 'freefireth://' : 'freefiremax://';
    }

    // 4. Android Direct Package Launch via Native MethodChannel (Auto-falls back FF MAX <-> FF Classic)
    if (!kIsWeb && Platform.isAndroid) {
      final primaryPkg = TournyxConfig.androidGamePackages[pkgKey];
      if (primaryPkg != null) {
        try {
          final launched = await _nativeChannel.invokeMethod<bool>(
                'launchGamePackage',
                {'packageName': primaryPkg},
              ) ??
              false;
          if (launched) return true;

          // Auto-fallback between Free Fire MAX and Free Fire Classic if only one is installed
          if (pkgKey == 'freefiremax' || pkgKey == 'freefire') {
            final altPkg = pkgKey == 'freefiremax'
                ? TournyxConfig.androidGamePackages['freefire']
                : TournyxConfig.androidGamePackages['freefiremax'];
            if (altPkg != null) {
              final altLaunched = await _nativeChannel.invokeMethod<bool>(
                    'launchGamePackage',
                    {'packageName': altPkg},
                  ) ??
                  false;
              if (altLaunched) return true;
            }
          }
        } catch (_) {}
      }
    }

    // 5. iOS / Fallback Custom Scheme Launch
    try {
      final uri = Uri.parse(iosScheme);
      if (await canLaunchUrl(uri)) {
        return await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } catch (_) {}

    ConnectivityEngine.instance.showObsidianToast(
      'Room ID ($roomId) copied! Open $gameName manually (Pass pinned in status bar).',
      dedupeKey: 'game_not_found',
    );
    return false;
  }

  /// Native External URI Handoff (UPI GPay/PhonePe/Paytm, WhatsApp, YouTube, Discord)
  Future<bool> openExternalUri(Uri uri) async {
    try {
      return await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      ConnectivityEngine.instance.showObsidianToast(
        'Could not find an installed app to open this link.',
        isWarning: true,
        dedupeKey: 'ext_uri_fail',
      );
      return false;
    }
  }
}
