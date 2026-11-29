import 'dart:async';
import 'dart:math';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../theme/tournyx_theme.dart';

enum NetworkQuality { offline, poor, mobile, wifi }

class PingDiagnosticsResult {
  final int avgMs;
  final int jitterMs;
  final String grade;
  final bool reachable;

  const PingDiagnosticsResult({
    required this.avgMs,
    required this.jitterMs,
    required this.grade,
    required this.reachable,
  });
}

class ConnectivityEngine extends ChangeNotifier {
  ConnectivityEngine._();
  static final ConnectivityEngine instance = ConnectivityEngine._();

  final Connectivity _connectivity = Connectivity();
  StreamSubscription<List<ConnectivityResult>>? _sub;
  Timer? _pingTimer;
  GlobalKey<ScaffoldMessengerState>? _messengerKey;

  NetworkQuality _quality = NetworkQuality.wifi;
  int _lastPingMs = 0;
  bool _initialized = false;
  DateTime? _lastToastAt;
  String _lastToastKey = '';

  NetworkQuality get quality => _quality;
  bool get isOffline => _quality == NetworkQuality.offline;
  bool get isOnline => _quality != NetworkQuality.offline;
  bool get isMeteredMobile => _quality == NetworkQuality.mobile || _quality == NetworkQuality.poor;
  int get lastPingMs => _lastPingMs;

  bool get effectiveLowData =>
      TournyxPerfController.instance.lowDataMode ||
      _quality == NetworkQuality.poor ||
      _quality == NetworkQuality.offline;

  /// Recommended Screen Share video bitrate cap (kbps) so BGMI/FF MAX ping never spikes
  int get recommendedScreenShareKbps {
    if (effectiveLowData) return 280;
    if (_quality == NetworkQuality.mobile) return 550;
    return 1100; // Wi-Fi
  }

  /// Recommended Screen Share FPS cap based on live link quality
  int get recommendedScreenShareFps {
    if (effectiveLowData) return 12;
    if (_quality == NetworkQuality.mobile) return 20;
    return 30;
  }

  void attachMessenger(GlobalKey<ScaffoldMessengerState> key) {
    _messengerKey = key;
  }

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;

    try {
      final results = await _connectivity.checkConnectivity();
      _applyConnectivityResults(results, announce: false);
    } catch (_) {
      _quality = NetworkQuality.mobile;
    }

    _sub = _connectivity.onConnectivityChanged.listen((results) {
      _applyConnectivityResults(results, announce: true);
    });

    // Background 35-second latency heartbeat (paused when offline)
    _pingTimer?.cancel();
    _pingTimer = Timer.periodic(const Duration(seconds: 35), (_) {
      if (isOnline) {
        measureSinglePing(silent: true);
      }
    });

    if (isOnline) {
      unawaited(measureSinglePing(silent: true));
    }
  }

  void _applyConnectivityResults(
    List<ConnectivityResult> results, {
    required bool announce,
  }) {
    final prev = _quality;
    final hasWifi = results.contains(ConnectivityResult.wifi) ||
        results.contains(ConnectivityResult.ethernet);
    final hasMobile = results.contains(ConnectivityResult.mobile);
    final hasVpn = results.contains(ConnectivityResult.vpn);

    NetworkQuality next;
    if (hasWifi) {
      next = NetworkQuality.wifi;
    } else if (hasMobile || hasVpn) {
      next = NetworkQuality.mobile;
    } else {
      next = NetworkQuality.offline;
      _lastPingMs = 0;
    }

    _quality = next;
    notifyListeners();

    if (!announce || prev == next) return;

    if (next == NetworkQuality.offline) {
      showObsidianToast(
        'No Internet — Showing Cached Offline Vault (Zero Data Used)',
        isWarning: true,
        dedupeKey: 'net_offline',
      );
    } else if (prev == NetworkQuality.offline && next != NetworkQuality.offline) {
      unawaited(measureSinglePing(silent: true));
      showObsidianToast(
        effectiveLowData
            ? 'Back Online — Low-Data Sync Active'
            : 'Back Online — Synced Live Tournyx Arena',
        dedupeKey: 'net_online',
      );
    } else if (next == NetworkQuality.mobile && TournyxPerfController.instance.lowDataMode) {
      showObsidianToast(
        'Mobile Data • Low-Data Saver Active (Compressed Media)',
        dedupeKey: 'net_lowdata',
      );
    }
  }

  Future<int> measureSinglePing({bool silent = false}) async {
    if (isOffline) {
      _lastPingMs = 0;
      notifyListeners();
      return -1;
    }
    final sw = Stopwatch()..start();
    try {
      final uri = Uri.parse('${TournyxConfig.cloudUrl}/rest/v1/');
      final res = await http
          .head(uri, headers: {'apikey': TournyxConfig.cloudPublicKey})
          .timeout(const Duration(seconds: 5));
      sw.stop();

      if (res.statusCode < 500) {
        _lastPingMs = max(8, sw.elapsedMilliseconds);
        if (_lastPingMs > 240 && _quality == NetworkQuality.mobile) {
          _quality = NetworkQuality.poor;
          if (!silent) {
            showObsidianToast(
              'High Latency (${_lastPingMs}ms) — Low-Data Protection Enabled',
              isWarning: true,
              dedupeKey: 'net_poor',
            );
          }
        }
        notifyListeners();
        return _lastPingMs;
      }
    } catch (_) {
      sw.stop();
    }
    return -1;
  }

  /// 4-Packet Indian Esports Server Readiness Diagnostics
  Future<PingDiagnosticsResult> runFourPacketDiagnostics() async {
    if (isOffline) {
      return const PingDiagnosticsResult(
        avgMs: 0,
        jitterMs: 0,
        grade: 'OFFLINE',
        reachable: false,
      );
    }
    final samples = <int>[];
    for (int i = 0; i < 4; i++) {
      final ms = await measureSinglePing(silent: true);
      if (ms > 0) samples.add(ms);
    }
    if (samples.isEmpty) {
      return const PingDiagnosticsResult(
        avgMs: 0,
        jitterMs: 0,
        grade: 'UNREACHABLE',
        reachable: false,
      );
    }
    final avg = (samples.reduce((a, b) => a + b) / samples.length).round();
    final jitter = samples.reduce(max) - samples.reduce(min);
    final grade = (avg < 65 && jitter < 35)
        ? 'S-TIER'
        : (avg < 115)
            ? 'A-TIER'
            : (avg < 185)
                ? 'PLAYABLE'
                : 'HIGH PING';

    _lastPingMs = avg;
    notifyListeners();
    return PingDiagnosticsResult(
      avgMs: avg,
      jitterMs: jitter,
      grade: grade,
      reachable: true,
    );
  }

  /// Unified Branded Tournyx Obsidian Toast (Auto-appends Low-Data / Offline pill when relevant)
  void showObsidianToast(
    String message, {
    bool isError = false,
    bool isWarning = false,
    String dedupeKey = '',
  }) {
    final now = DateTime.now();
    if (dedupeKey.isNotEmpty &&
        dedupeKey == _lastToastKey &&
        _lastToastAt != null &&
        now.difference(_lastToastAt!).inSeconds < 4) {
      return;
    }
    _lastToastKey = dedupeKey;
    _lastToastAt = now;

    final messenger = _messengerKey?.currentState;
    if (messenger == null) return;

    if (!TournyxPerfController.instance.isLite) {
      HapticFeedback.lightImpact();
    }

    final Color accent = isError
        ? TournyxColors.crimson
        : (isWarning ? TournyxColors.goldBright : TournyxColors.emerald);

    final IconData icon = isError
        ? Icons.error_outline_rounded
        : (isWarning ? Icons.wifi_off_rounded : Icons.bolt_rounded);

    final String statusTag = isOffline
        ? 'OFFLINE VAULT'
        : (effectiveLowData ? 'TOURNYX • LOW DATA' : 'TOURNYX SHIELD');

    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        duration: const Duration(milliseconds: 3200),
        margin: const EdgeInsets.fromLTRB(14, 0, 14, 92),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        backgroundColor: const Color(0xF5121526),
        elevation: 10,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: accent.withAlpha(140), width: 1),
        ),
        content: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: accent.withAlpha(38),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: accent.withAlpha(110)),
              ),
              child: Icon(icon, color: accent, size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    statusTag,
                    style: TextStyle(
                      color: accent,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1.1,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    message,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: TournyxColors.textPrimary,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _sub?.cancel();
    _pingTimer?.cancel();
    super.dispose();
  }
}
