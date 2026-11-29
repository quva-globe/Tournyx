import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/cache/offline_vault_cache.dart';
import '../core/network/connectivity_engine.dart';
import '../core/security/biometric_auth_service.dart';
import '../core/theme/tournyx_theme.dart';

class TournyxQuickActionSheet extends StatefulWidget {
  final VoidCallback onOpenClansVoice;
  final VoidCallback onHostEvent;
  final VoidCallback onOpenQrScanner;
  final VoidCallback onOpenOfflineVault;
  final VoidCallback onBuyPasses;

  const TournyxQuickActionSheet({
    super.key,
    required this.onOpenClansVoice,
    required this.onHostEvent,
    required this.onOpenQrScanner,
    required this.onOpenOfflineVault,
    required this.onBuyPasses,
  });

  static Future<void> show(
    BuildContext context, {
    required VoidCallback onOpenClansVoice,
    required VoidCallback onHostEvent,
    required VoidCallback onOpenQrScanner,
    required VoidCallback onOpenOfflineVault,
    required VoidCallback onBuyPasses,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => TournyxQuickActionSheet(
        onOpenClansVoice: onOpenClansVoice,
        onHostEvent: onHostEvent,
        onOpenQrScanner: onOpenQrScanner,
        onOpenOfflineVault: onOpenOfflineVault,
        onBuyPasses: onBuyPasses,
      ),
    );
  }

  @override
  State<TournyxQuickActionSheet> createState() => _TournyxQuickActionSheetState();
}

class _TournyxQuickActionSheetState extends State<TournyxQuickActionSheet> {
  bool _testingPing = false;
  PingDiagnosticsResult? _pingResult;
  bool _biometricEnabled = false;
  bool _biometricSupported = false;

  @override
  void initState() {
    super.initState();
    _loadBiometricState();
  }

  Future<void> _loadBiometricState() async {
    final supported = await BiometricAuthService.instance.isBiometricSupported();
    final enabled = await BiometricAuthService.instance.isVaultLockEnabled();
    if (mounted) {
      setState(() {
        _biometricSupported = supported;
        _biometricEnabled = enabled;
      });
    }
  }

  Future<void> _runPingCheck() async {
    if (_testingPing) return;
    HapticFeedback.lightImpact();
    setState(() => _testingPing = true);
    try {
      final res = await ConnectivityEngine.instance.runFourPacketDiagnostics();
      if (mounted) setState(() => _pingResult = res);
    } finally {
      if (mounted) setState(() => _testingPing = false);
    }
  }

  Future<void> _toggleBiometric(bool next) async {
    HapticFeedback.selectionClick();
    if (next) {
      await BiometricAuthService.instance.setVaultLockEnabled(true);
      final ok = await BiometricAuthService.instance.authenticateForVault(
        reason: 'Confirm Fingerprint / Face ID to enable Tournyx Vault Lock',
      );
      if (!ok) {
        await BiometricAuthService.instance.setVaultLockEnabled(false);
        return;
      }
    } else {
      await BiometricAuthService.instance.setVaultLockEnabled(false);
    }
    if (mounted) {
      setState(() => _biometricEnabled = next);
      ConnectivityEngine.instance.showObsidianToast(
        next ? 'Biometric Vault Lock Enabled' : 'Biometric Vault Lock Disabled',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final perf = TournyxPerfController.instance;
    final net = ConnectivityEngine.instance;
    final cache = OfflineVaultCache.instance;
    final bottomPad = MediaQuery.paddingOf(context).bottom;

    return AnimatedBuilder(
      animation: Listenable.merge([perf, net, cache]),
      builder: (context, _) {
        return Container(
          decoration: const BoxDecoration(
            color: Color(0xFA0C0E18),
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
            border: Border(
              top: BorderSide(color: Color(0x3DFFFFFF)),
              left: BorderSide(color: Color(0x26FFFFFF)),
              right: BorderSide(color: Color(0x26FFFFFF)),
            ),
          ),
          padding: EdgeInsets.fromLTRB(18, 12, 18, (bottomPad > 0 ? bottomPad : 16) + 8),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Grip Bar
                Center(
                  child: Container(
                    width: 42,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(55),
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                // Header + Live Data Meter
                Row(
                  children: [
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Tournyx Quick Command',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          SizedBox(height: 2),
                          Text(
                            'Voice, Host Studio, QR Scanner & Offline Vault',
                            style: TextStyle(
                              color: TournyxColors.textSecondary,
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF14182B),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: Colors.white.withAlpha(24)),
                      ),
                      child: Text(
                        '${cache.sessionDataMb.toStringAsFixed(2)} MB',
                        style: const TextStyle(
                          color: TournyxColors.cyan,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),

                // 6-Tile Native Command Grid
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 2.1,
                  children: [
                    _QuickTile(
                      icon: Icons.headset_mic_rounded,
                      title: 'Clans & Voice',
                      subtitle: 'QoS Voice + Share',
                      accent: TournyxColors.violet,
                      onTap: () {
                        Navigator.pop(context);
                        widget.onOpenClansVoice();
                      },
                    ),
                    _QuickTile(
                      icon: Icons.add_circle_outline_rounded,
                      title: 'Host Cup / Scrim',
                      subtitle: 'Create live lobby',
                      accent: TournyxColors.emerald,
                      onTap: () {
                        Navigator.pop(context);
                        widget.onHostEvent();
                      },
                    ),
                    _QuickTile(
                      icon: Icons.qr_code_scanner_rounded,
                      title: 'Scan Tournyx QR',
                      subtitle: 'Dossiers & Passes',
                      accent: TournyxColors.cyan,
                      onTap: () {
                        Navigator.pop(context);
                        widget.onOpenQrScanner();
                      },
                    ),
                    _QuickTile(
                      icon: Icons.offline_pin_rounded,
                      title: 'Offline Vault',
                      subtitle: '${cache.getCachedRegisteredMatches().length} saved lobbies',
                      accent: TournyxColors.goldBright,
                      onTap: () {
                        Navigator.pop(context);
                        widget.onOpenOfflineVault();
                      },
                    ),
                    _QuickTile(
                      icon: Icons.confirmation_number_rounded,
                      title: 'Arena Passes',
                      subtitle: 'Standard & Universal',
                      accent: TournyxColors.gold,
                      onTap: () {
                        Navigator.pop(context);
                        widget.onBuyPasses();
                      },
                    ),
                    _QuickTile(
                      icon: _testingPing ? Icons.sync_rounded : Icons.speed_rounded,
                      title: _testingPing ? 'Testing...' : 'Ping Check',
                      subtitle: _pingResult != null
                          ? '${_pingResult!.avgMs}ms • ${_pingResult!.grade}'
                          : '4-packet test',
                      accent: TournyxColors.emerald,
                      onTap: _runPingCheck,
                    ),
                  ],
                ),

                // Inline 4-Packet Diagnostics Readout
                if (_pingResult != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF080A14),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: (_pingResult!.reachable
                                ? TournyxColors.emerald
                                : TournyxColors.crimson)
                            .withAlpha(110),
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _MetricMini(
                          label: 'AVG PING',
                          value: _pingResult!.reachable ? '${_pingResult!.avgMs}ms' : 'OFFLINE',
                          color: TournyxColors.emerald,
                        ),
                        _MetricMini(
                          label: 'JITTER',
                          value: _pingResult!.reachable ? '±${_pingResult!.jitterMs}ms' : '--',
                          color: TournyxColors.cyan,
                        ),
                        _MetricMini(
                          label: 'GRADE',
                          value: _pingResult!.grade,
                          color: TournyxColors.goldBright,
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 14),
                const Divider(color: Color(0x1AFFFFFF), height: 1),
                const SizedBox(height: 12),

                // System & Indian Gamer Controls Row
                Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () async {
                          HapticFeedback.selectionClick();
                          await perf.cycleTier();
                          ConnectivityEngine.instance.showObsidianToast(
                            'Graphics set to ${perf.tierName.toUpperCase()}',
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFF12162A),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: TournyxColors.cyan.withAlpha(75)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'Graphics',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                perf.tierName.toUpperCase(),
                                style: const TextStyle(
                                  color: TournyxColors.cyan,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: GestureDetector(
                        onTap: () async {
                          HapticFeedback.selectionClick();
                          final next = !perf.lowDataMode;
                          await perf.setLowDataMode(next);
                          ConnectivityEngine.instance.showObsidianToast(
                            next
                                ? 'Low-Data Saver ON — Stream & media capped'
                                : 'Low-Data Saver OFF — Full HD arena',
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFF12162A),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: (perf.lowDataMode
                                      ? TournyxColors.goldBright
                                      : Colors.white.withAlpha(35)),
                            ),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'Low Data',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                perf.lowDataMode ? 'ON' : 'OFF',
                                style: TextStyle(
                                  color: perf.lowDataMode
                                      ? TournyxColors.goldBright
                                      : TournyxColors.textSecondary,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),

                if (_biometricSupported) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: const Color(0xFF101322),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.white.withAlpha(20)),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.fingerprint_rounded,
                          color: TournyxColors.emerald,
                          size: 20,
                        ),
                        const SizedBox(width: 10),
                        const Expanded(
                          child: Text(
                            'Biometric Vault Lock (Withdrawals & IDs)',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        Switch.adaptive(
                          value: _biometricEnabled,
                          activeColor: TournyxColors.emerald,
                          onChanged: _toggleBiometric,
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

class _QuickTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color accent;
  final VoidCallback onTap;

  const _QuickTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFF111424),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: accent.withAlpha(70)),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: accent.withAlpha(38),
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(icon, color: accent, size: 19),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: TournyxColors.textSecondary,
                      fontSize: 10,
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
}

class _MetricMini extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _MetricMini({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: TournyxColors.textSecondary,
            fontSize: 9,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          value,
          style: TextStyle(
            color: color,
            fontSize: 14,
            fontWeight: FontWeight.w900,
          ),
        ),
      ],
    );
  }
}
