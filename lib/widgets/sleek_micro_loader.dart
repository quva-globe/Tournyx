import 'package:flutter/material.dart';

import '../core/config/app_config.dart';
import '../core/theme/tournyx_theme.dart';

/// Ultra-slim 2.5px glowing aurora progress line pinned at the top edge
class TournyxTopMicroLoader extends StatelessWidget {
  final double progress; // 0.0 to 1.0
  final bool visible;

  const TournyxTopMicroLoader({
    super.key,
    required this.progress,
    required this.visible,
  });

  @override
  Widget build(BuildContext context) {
    final clamped = progress.clamp(0.05, 1.0);
    return IgnorePointer(
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 220),
        opacity: visible ? 1.0 : 0.0,
        child: Container(
          height: 2.5,
          width: double.infinity,
          color: Colors.white.withAlpha(12),
          alignment: Alignment.centerLeft,
          child: AnimatedFractionallySizedBox(
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOutCubic,
            widthFactor: clamped,
            child: Container(
              height: 2.5,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [
                    TournyxColors.violet,
                    TournyxColors.cyan,
                    TournyxColors.goldBright,
                  ],
                ),
                boxShadow: TournyxPerfController.instance.isLite
                    ? null
                    : [
                        BoxShadow(
                          color: TournyxColors.cyan.withAlpha(185),
                          blurRadius: 8,
                          spreadRadius: 0.5,
                        ),
                      ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Minute, non-blocking pulsing Tournyx Crest micro-pill for quick sync transitions
class TournyxCrestPulseBadge extends StatefulWidget {
  final bool visible;
  final String label;

  const TournyxCrestPulseBadge({
    super.key,
    required this.visible,
    this.label = 'Syncing',
  });

  @override
  State<TournyxCrestPulseBadge> createState() => _TournyxCrestPulseBadgeState();
}

class _TournyxCrestPulseBadgeState extends State<TournyxCrestPulseBadge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulseCtrl;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.visible) return const SizedBox.shrink();
    final isLite = TournyxPerfController.instance.isLite;

    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _pulseCtrl,
        builder: (context, _) {
          final scale = isLite ? 1.0 : (0.92 + 0.12 * _pulseCtrl.value);
          return Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: const Color(0xEB0C0E18),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(
                color: TournyxColors.cyan.withAlpha(110),
                width: 1,
              ),
              boxShadow: isLite
                  ? null
                  : [
                      BoxShadow(
                        color: TournyxColors.violet.withAlpha(85),
                        blurRadius: 16,
                      ),
                    ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Transform.scale(
                  scale: scale,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(6),
                    child: Image.asset(
                      TournyxConfig.logoAssetPath,
                      width: 16,
                      height: 16,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.bolt_rounded,
                        size: 14,
                        color: TournyxColors.cyan,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 7),
                Text(
                  widget.label.toUpperCase(),
                  style: const TextStyle(
                    color: TournyxColors.textPrimary,
                    fontSize: 9.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.1,
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
