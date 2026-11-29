import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/cache/offline_vault_cache.dart';
import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';
import '../core/theme/tournyx_theme.dart';

class ArenaPromoItem {
  final String tag;
  final String title;
  final String subtitle;
  final String targetPath;
  final Color accent;
  final IconData icon;

  const ArenaPromoItem({
    required this.tag,
    required this.title,
    required this.subtitle,
    required this.targetPath,
    required this.accent,
    required this.icon,
  });
}

class AnimatedArenaBanner extends StatefulWidget {
  final bool collapsed;
  final ValueChanged<String> onNavigatePath;
  final VoidCallback onSearchTap;
  final VoidCallback onToggleCollapse;

  const AnimatedArenaBanner({
    super.key,
    required this.collapsed,
    required this.onNavigatePath,
    required this.onSearchTap,
    required this.onToggleCollapse,
  });

  @override
  State<AnimatedArenaBanner> createState() => _AnimatedArenaBannerState();
}

class _AnimatedArenaBannerState extends State<AnimatedArenaBanner>
    with SingleTickerProviderStateMixin {
  late final AnimationController _sparkleCtrl;
  Timer? _hintTimer;
  int _hintIndex = 0;

  static const List<ArenaPromoItem> _defaultPromos = [
    ArenaPromoItem(
      tag: 'LIVE MEGA CUP',
      title: 'Free Fire MAX & BGMI Series',
      subtitle: 'Instant Slot Lock • 0% UPI Payouts',
      targetPath: '/explore.html?native=1',
      accent: TournyxColors.goldBright,
      icon: Icons.emoji_events_rounded,
    ),
    ArenaPromoItem(
      tag: 'DAILY ₹0 SCRIMS',
      title: 'T1 / T2 / T3 Practice Lobbies',
      subtitle: 'Auto Room Vault • Verified E-Certs',
      targetPath: '/explore.html?native=1&tab=scrims',
      accent: TournyxColors.cyan,
      icon: Icons.flash_on_rounded,
    ),
    ArenaPromoItem(
      tag: 'CLAN VOICE PRO',
      title: 'Zero-Ping Squad Comms',
      subtitle: 'Opus QoS Audio + Adaptive Share',
      targetPath: '/clans.html?native=1',
      accent: TournyxColors.violet,
      icon: Icons.headset_mic_rounded,
    ),
    ArenaPromoItem(
      tag: 'PRO DOSSIER',
      title: 'Official Esports Resume PDF',
      subtitle: 'QR Verified Stats & Creator Studio',
      targetPath: '/profile.html?native=1',
      accent: TournyxColors.emerald,
      icon: Icons.verified_rounded,
    ),
  ];

  List<ArenaPromoItem> _promos = _defaultPromos;

  @override
  void initState() {
    super.initState();
    _sparkleCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3800),
    )..repeat();

    _hydrateCachedPromos();

    _hintTimer = Timer.periodic(const Duration(milliseconds: 2800), (_) {
      if (!mounted) return;
      setState(() {
        _hintIndex = (_hintIndex + 1) % TournyxConfig.rotatingSearchHints.length;
      });
    });
  }

  void _hydrateCachedPromos() {
    final cached = OfflineVaultCache.instance.getCachedPromoBanners();
    if (cached.isEmpty) return;
    final mapped = cached.map((m) {
      return ArenaPromoItem(
        tag: (m['tag'] ?? 'ARENA LIVE').toString(),
        title: (m['title'] ?? 'Tournyx Cup').toString(),
        subtitle: (m['subtitle'] ?? 'Tap to enter lobby').toString(),
        targetPath: (m['target_path'] ?? '/explore.html?native=1').toString(),
        accent: TournyxColors.cyan,
        icon: Icons.bolt_rounded,
      );
    }).toList();
    if (mapped.isNotEmpty) {
      _promos = mapped;
    }
  }

  @override
  void dispose() {
    _hintTimer?.cancel();
    _sparkleCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLite = TournyxPerfController.instance.isLite;
    final net = ConnectivityEngine.instance;

    return AnimatedSize(
      duration: const Duration(milliseconds: 280),
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 6, 12, 4),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF1A1038),
              Color(0xFF0E1328),
              Color(0xFF0A0D18),
            ],
          ),
          border: Border.all(
            color: TournyxColors.violet.withAlpha(110),
            width: 1,
          ),
          boxShadow: isLite
              ? null
              : [
                  BoxShadow(
                    color: TournyxColors.violet.withAlpha(42),
                    blurRadius: 22,
                    offset: const Offset(0, 8),
                  ),
                ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(21),
          child: Stack(
            children: [
              // Animated Zomato/Blinkit-Style Twinkling Micro-Sparkles
              if (!isLite && !widget.collapsed)
                Positioned.fill(
                  child: AnimatedBuilder(
                    animation: _sparkleCtrl,
                    builder: (_, __) => CustomPaint(
                      painter: _ArenaSparklePainter(t: _sparkleCtrl.value),
                    ),
                  ),
                ),

              Padding(
                padding: EdgeInsets.fromLTRB(
                  12,
                  widget.collapsed ? 8 : 10,
                  12,
                  widget.collapsed ? 8 : 12,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Top Row: Vertical-Flip Search Pill + Ping/Offline Dot + Collapse Toggle
                    Row(
                      children: [
                        Expanded(
                          child: GestureDetector(
                            onTap: () {
                              HapticFeedback.selectionClick();
                              widget.onSearchTap();
                            },
                            child: Container(
                              height: 40,
                              padding: const EdgeInsets.symmetric(horizontal: 12),
                              decoration: BoxDecoration(
                                color: const Color(0xD9070812),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: Colors.white.withAlpha(32),
                                ),
                              ),
                              child: Row(
                                children: [
                                  const Icon(
                                    Icons.search_rounded,
                                    color: TournyxColors.cyan,
                                    size: 18,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: ClipRect(
                                      child: AnimatedSwitcher(
                                        duration: const Duration(milliseconds: 340),
                                        transitionBuilder: (child, anim) {
                                          final offset = Tween<Offset>(
                                            begin: const Offset(0, 0.7),
                                            end: Offset.zero,
                                          ).animate(CurvedAnimation(
                                            parent: anim,
                                            curve: Curves.easeOutCubic,
                                          ));
                                          return SlideTransition(
                                            position: offset,
                                            child: FadeTransition(
                                              opacity: anim,
                                              child: child,
                                            ),
                                          );
                                        },
                                        child: Align(
                                          key: ValueKey<int>(_hintIndex),
                                          alignment: Alignment.centerLeft,
                                          child: Text(
                                            TournyxConfig.rotatingSearchHints[_hintIndex],
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              color: TournyxColors.textSecondary,
                                              fontSize: 12.5,
                                              fontWeight: FontWeight.w500,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  if (net.isOffline)
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: TournyxColors.gold.withAlpha(45),
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: const Text(
                                        'OFFLINE',
                                        style: TextStyle(
                                          color: TournyxColors.goldBright,
                                          fontSize: 8.5,
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                    )
                                  else if (net.lastPingMs > 0)
                                    Text(
                                      '${net.lastPingMs}ms',
                                      style: TextStyle(
                                        color: net.lastPingMs < 80
                                            ? TournyxColors.emerald
                                            : TournyxColors.goldBright,
                                        fontSize: 10,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        GestureDetector(
                          onTap: () {
                            HapticFeedback.lightImpact();
                            widget.onToggleCollapse();
                          },
                          child: Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: Colors.white.withAlpha(18),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: Colors.white.withAlpha(32)),
                            ),
                            child: Icon(
                              widget.collapsed
                                  ? Icons.keyboard_arrow_down_rounded
                                  : Icons.keyboard_arrow_up_rounded,
                              color: TournyxColors.textPrimary,
                              size: 20,
                            ),
                          ),
                        ),
                      ],
                    ),

                    // Expanded Horizontal Animated Promo Cards Strip
                    if (!widget.collapsed) ...[
                      const SizedBox(height: 10),
                      SizedBox(
                        height: 76,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          physics: const BouncingScrollPhysics(),
                          itemCount: _promos.length,
                          separatorBuilder: (_, __) => const SizedBox(width: 9),
                          itemBuilder: (context, idx) {
                            final item = _promos[idx];
                            return GestureDetector(
                              onTap: () {
                                HapticFeedback.lightImpact();
                                widget.onNavigatePath(item.targetPath);
                              },
                              child: Container(
                                width: 236,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 9,
                                ),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(16),
                                  gradient: LinearGradient(
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                    colors: [
                                      item.accent.withAlpha(38),
                                      const Color(0xCC0A0D18),
                                    ],
                                  ),
                                  border: Border.all(
                                    color: item.accent.withAlpha(105),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 40,
                                      height: 40,
                                      decoration: BoxDecoration(
                                        color: item.accent.withAlpha(42),
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(
                                          color: item.accent.withAlpha(120),
                                        ),
                                      ),
                                      child: Icon(
                                        item.icon,
                                        color: item.accent,
                                        size: 20,
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Column(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            item.tag,
                                            style: TextStyle(
                                              color: item.accent,
                                              fontSize: 9,
                                              fontWeight: FontWeight.w900,
                                              letterSpacing: 0.9,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            item.title,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              color: TournyxColors.textPrimary,
                                              fontSize: 12.5,
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                          Text(
                                            item.subtitle,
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
                          },
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ArenaSparklePainter extends CustomPainter {
  final double t;

  _ArenaSparklePainter({required this.t});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..style = PaintingStyle.fill;
    for (int i = 0; i < 14; i++) {
      final phase = (t * 2 * math.pi) + i * 0.9;
      final twinkle = (math.sin(phase) * 0.5 + 0.5);
      final x = ((i * 73.1) % size.width);
      final y = ((i * 29.7) % size.height);
      final col = i % 3 == 0
          ? TournyxColors.goldBright
          : (i % 3 == 1 ? TournyxColors.cyan : Colors.white);
      paint.color = col.withAlpha((125 * twinkle).round());
      final r = 1.0 + twinkle * 1.4;
      canvas.drawCircle(Offset(x, y), r, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _ArenaSparklePainter oldDelegate) =>
      oldDelegate.t != t;
}
