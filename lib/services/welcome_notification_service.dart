import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:onesignal_flutter/onesignal_flutter.dart';

import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';
import '../core/security/biometric_auth_service.dart';
import '../widgets/welcome_greeting_modal.dart';
import 'game_launcher_service.dart';

class WelcomeNotificationService {
  WelcomeNotificationService._();
  static final WelcomeNotificationService instance =
      WelcomeNotificationService._();

  final Set<String> _inFlightEmails = <String>{};

  /// Re-bind OneSignal Push Identity whenever user logs in or uses Direct Switch Account
  Future<void> syncPushIdentity({
    required String email,
    String role = 'player',
    String ign = '',
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.isEmpty || cleanEmail == 'guest@tournyx.com') return;

    await BiometricAuthService.instance.saveActiveSessionEmail(cleanEmail);
    try {
      await OneSignal.login(cleanEmail);
      await OneSignal.User.addTags({
        'email': cleanEmail,
        'role': role.toLowerCase(),
        if (ign.isNotEmpty) 'ign': ign,
        'app_version': TournyxConfig.appVersion,
      });
    } catch (_) {}
  }

  /// Triggered on signup or first authenticated boot.
  /// Strictly idempotent (local Keystore check + atomic server welcome_sent flag).
  Future<void> checkAndDispatchNewUserWelcome({
    required BuildContext context,
    required String email,
    required String playerIgn,
    required String dossierId,
    String phone = '',
    bool isExplicitNewSignup = false,
    required VoidCallback onSetupUid,
    required VoidCallback onJoinFreeScrim,
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.isEmpty ||
        cleanEmail == 'guest@tournyx.com' ||
        _inFlightEmails.contains(cleanEmail)) {
      return;
    }

    // 1. Fast local check — zero network overhead for returning users
    final alreadyLocal =
        await BiometricAuthService.instance.hasSentWelcomeLocally(cleanEmail);
    if (alreadyLocal && !isExplicitNewSignup) return;

    if (ConnectivityEngine.instance.isOffline) return;

    _inFlightEmails.add(cleanEmail);
    try {
      // 2. Atomic Server Idempotency Gate (tx_check_and_mark_welcome in Part 8 SQL)
      final rpcUri = Uri.parse(
        '${TournyxConfig.cloudUrl}/rest/v1/rpc/tx_check_and_mark_welcome',
      );
      final rpcRes = await http
          .post(
            rpcUri,
            headers: {
              'apikey': TournyxConfig.cloudPublicKey,
              'Authorization': 'Bearer ${TournyxConfig.cloudPublicKey}',
              'Content-Type': 'application/json',
            },
            body: jsonEncode({
              'p_email': cleanEmail,
              'p_force_check_only': false,
            }),
          )
          .timeout(const Duration(seconds: 8));

      bool shouldSend = isExplicitNewSignup;
      if (rpcRes.statusCode >= 200 && rpcRes.statusCode < 300) {
        final decoded = jsonDecode(rpcRes.body);
        if (decoded is Map && decoded['should_send'] is bool) {
          shouldSend = decoded['should_send'] as bool;
        }
      }

      // Mark locally regardless so we never re-check on every app open
      await BiometricAuthService.instance.markWelcomeSentLocally(cleanEmail);
      if (!shouldSend) return;

      // 3. Request Push Permission politely & fire Branded Email + WhatsApp + Push Edge Function
      try {
        await OneSignal.Notifications.requestPermission(true);
      } catch (_) {}
      await syncPushIdentity(email: cleanEmail, ign: playerIgn);

      bool emailOk = false;
      bool whatsappOk = false;
      final cleanPhone = phone.replaceAll(RegExp(r'[^0-9]'), '');
      final phone10 =
          cleanPhone.length >= 10 ? cleanPhone.substring(cleanPhone.length - 10) : '';

      try {
        final fnUri = Uri.parse(
          '${TournyxConfig.cloudUrl}/functions/v1/${TournyxConfig.welcomeDispatcherFn}',
        );
        final fnRes = await http
            .post(
              fnUri,
              headers: {
                'apikey': TournyxConfig.cloudPublicKey,
                'Authorization': 'Bearer ${TournyxConfig.cloudPublicKey}',
                'Content-Type': 'application/json',
              },
              body: jsonEncode({
                'email': cleanEmail,
                'player_ign': playerIgn.isNotEmpty ? playerIgn : 'Athlete',
                'dossier_id': dossierId.isNotEmpty ? dossierId : 'TRNX-PRO',
                'phone': phone10,
              }),
            )
            .timeout(const Duration(seconds: 9));

        if (fnRes.statusCode >= 200 && fnRes.statusCode < 300) {
          final fnBody = jsonDecode(fnRes.body);
          if (fnBody is Map) {
            emailOk = fnBody['emailSent'] == true;
            whatsappOk = fnBody['whatsappSent'] == true;
          }
        }
      } catch (_) {}

      // 4. Instant Native OS Welcome Notification
      final displayIgn = playerIgn.isNotEmpty ? playerIgn : 'Athlete';
      await GameLauncherService.instance.showInstantNotification(
        title: 'Welcome to Tournyx Esports, $displayIgn!',
        body:
            'Your Arena Dossier ($dossierId) is live. Tap to join your first ₹0 Daily Scrim.',
        payload: 'tournyx://explore?tab=scrims',
        isWelcome: true,
      );

      // 5. Show Animated In-App Welcome Greeting Modal
      if (context.mounted) {
        await WelcomeGreetingModal.show(
          context,
          playerIgn: displayIgn,
          dossierId: dossierId.isNotEmpty ? dossierId : 'TRNX-PRO',
          emailDispatched: emailOk,
          whatsappDispatched: whatsappOk,
          onSetupUid: onSetupUid,
          onJoinFreeScrim: onJoinFreeScrim,
        );
      }
    } finally {
      _inFlightEmails.remove(cleanEmail);
    }
  }
}
