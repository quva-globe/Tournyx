import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_displaymode/flutter_displaymode.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:onesignal_flutter/onesignal_flutter.dart';

import 'core/cache/offline_vault_cache.dart';
import 'core/config/app_config.dart';
import 'core/network/connectivity_engine.dart';
import 'core/theme/tournyx_theme.dart';
import 'screens/app_shell_screen.dart';
import 'widgets/metallic_splash_screen.dart';

final GlobalKey<ScaffoldMessengerState> tournyxMessengerKey =
    GlobalKey<ScaffoldMessengerState>();

Future<void> main() async {
  runZonedGuarded(() async {
    WidgetsFlutterBinding.ensureInitialized();

    final isMobile = !kIsWeb && (Platform.isAndroid || Platform.isIOS);

    // Mobile System UI & Portrait Orientation Lock (Desktop stays resizable)
    if (isMobile) {
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
      SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarIconBrightness: Brightness.light,
      ));

      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        DeviceOrientation.portraitDown,
      ]);
    }

    // Unlock 90Hz / 120Hz High Refresh Rate on Android Gaming Devices
    if (!kIsWeb && Platform.isAndroid) {
      try {
        await FlutterDisplayMode.setHighRefreshRate();
      } catch (_) {}
    }

    // Core Local Storage, Adaptive Performance & Offline Vault Init
    await Hive.initFlutter();
    await Future.wait([
      TournyxPerfController.instance.init(),
      OfflineVaultCache.instance.init(),
      ConnectivityEngine.instance.init(),
    ]);

    // Passive OneSignal Push Init (Mobile Only: Android & iOS)
    if (isMobile) {
      try {
        OneSignal.initialize(TournyxConfig.oneSignalAppId);
      } catch (_) {}
    }

    // Crash-Safe Release Error Widget
    ErrorWidget.builder = (FlutterErrorDetails details) {
      return const Material(
        color: TournyxColors.obsidian,
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text(
              'Tournyx Shield recovered from a display glitch.\nTap back or reopen.',
              textAlign: TextAlign.center,
              style: TextStyle(color: TournyxColors.textSecondary, fontSize: 13),
            ),
          ),
        ),
      );
    };

    runApp(const TournyxApp());
  }, (error, stack) {
    if (kDebugMode) {
      debugPrint('Tournyx Zone Guard: $error');
    }
  });
}

class TournyxApp extends StatelessWidget {
  const TournyxApp({super.key});

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: TournyxPerfController.instance,
      builder: (context, _) {
        return MaterialApp(
          title: TournyxConfig.appName,
          debugShowCheckedModeBanner: false,
          scaffoldMessengerKey: tournyxMessengerKey,
          theme: TournyxTheme.buildDarkTheme(),
          darkTheme: TournyxTheme.buildDarkTheme(),
          themeMode: ThemeMode.dark,
          home: const _TournyxBootGate(),
        );
      },
    );
  }
}

class _TournyxBootGate extends StatefulWidget {
  const _TournyxBootGate();

  @override
  State<_TournyxBootGate> createState() => _TournyxBootGateState();
}

class _TournyxBootGateState extends State<_TournyxBootGate> {
  bool _splashCompleted = false;

  @override
  Widget build(BuildContext context) {
    // Keep AppShellScreen mounted underneath during the 2.8s Metallic Splash
    // so WebViews & Offline Cache hydrate in parallel with ZERO second loader!
    return Stack(
      children: [
        const AppShellScreen(),
        if (!_splashCompleted)
          Positioned.fill(
            child: MetallicSplashScreen(
              onCompleted: () {
                if (mounted) setState(() => _splashCompleted = true);
              },
            ),
          ),
      ],
    );
  }
}
