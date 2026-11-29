import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/config/app_config.dart';
import '../core/theme/tournyx_theme.dart';

class WelcomeGreetingModal extends StatefulWidget {
  final String playerIgn;
  final String dossierId;
  final bool emailDispatched;
  final bool whatsappDispatched;
  final VoidCallback onSetupUid;
  final VoidCallback onJoinFreeScrim;

  const WelcomeGreetingModal({
    super.key,
    required this.playerIgn,
    required this.dossierId,
    required this.emailDispatched,
    required this.whatsappDispatched,
    required this.onSetupUid,
    required this.onJoinFreeScrim,
  });

  static Future<void> show(
    BuildContext context, {
    required String playerIgn,
    required String dossierId,
    required bool emailDispatched,
    required bool whatsappDispatched,
    required VoidCallback onSetupUid,
    required VoidCallback onJoinFreeScrim,
  }) {
    return showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Welcome to Tournyx',
      barrierColor: Colors.black.withAlpha(205),
      transitionDuration: const Duration(milliseconds: 300),
      pageBuilder: (_, __, ___) => WelcomeGreetingModal(
        playerIgn: playerIgn,
        dossierId: dossierId,
        emailDispatched: emailDispatched,
        whatsappDispatched: whatsappDispatched,
        onSetupUid: onSetupUid,
        onJoinFreeScrim: onJoinFreeScrim,
      ),
      transitionBuilder: (_, anim, __, child) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutBack);
        return FadeTransition(
          opacity: anim,
          child: ScaleTransition(scale: Tween(begin: 0.88, end: 1.0).animate(curved), child: child),
        );
      },
    );
  }

  @override
  State<WelcomeGreetingModal> createState() => _WelcomeGreetingModalState();
}

class _WelcomeGreetingModalState extends State<WelcomeGreetingModal>
    with SingleTickerProviderStateMixin {
  late final AnimationController _confettiCtrl;

  @override
  void initState() {
    super.initState();
    HapticFeedback.heavyImpact();
    _confettiCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 4200),
    )..repeat();
  }

  @override
  void dispose() {
    _confettiCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLite = TournyxPerfController.instance.isLite;

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 410),
          child: Material(
            color: Colors.transparent,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(28),
              child: Container(
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [Color(0xFF191334), Color(0xFF0B0E1A), Color(0xFF0A1424)],
                  ),
                  borderRadius: BorderRadius.circular(28),
                  border: Border.all(
                    color: TournyxColors.cyan.withAlpha(140),
                    width: 1.2,
                  ),
                ),
                child: Stack(
                  children: [
                    if (!isLite)
                      Positioned.fill(
                        child: AnimatedBuilder(
                          animation: _confettiCtrl,
                          builder: (_, __) => CustomPaint(
                            painter: _WelcomeSparkPainter(t: _confettiCtrl.value),
                          ),
                        ),
                      ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 72,
                            height: 72,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: TournyxColors.goldBright, width: 1.5),
                              boxShadow: isLite
                                  ? null
                                  : [
                                      BoxShadow(
                                        color: TournyxColors.violet.withAlpha(145),
                                        blurRadius: 26,
                                      ),
                                    ],
                            ),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(18),
                              child: Image.asset(
                                TournyxConfig.logoAssetPath,
                                fit: BoxFit.cover,
                                errorBuilder: (_, __, ___) => const Icon(
                                  Icons.emoji_events_rounded,
                                  color: TournyxColors.goldBright,
                                  size: 38,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: TournyxColors.emerald.withAlpha(36),
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: TournyxColors.emerald.withAlpha(120)),
                            ),
                            child: Text(
                              'OFFICIAL DOSSIER • ${widget.dossierId}',
                              style: const TextStyle(
                                color: TournyxColors.emerald,
                                fontSize: 10,
                                fontWeight: FontWeight.w900,
                                letterSpacing: 1.0,
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            'Welcome to Tournyx, ${widget.playerIgn}!',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            'Your competitive esports dossier, offline room vault, and 0% UPI winnings account are live.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: TournyxColors.textSecondary,
                              fontSize: 12.5,
                              height: 1.45,
                            ),
                          ),
                          const SizedBox(height: 14),

                          // Multi-Channel Delivery Confirmation Pills
                          Wrap(
                            alignment: WrapAlignment.center,
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              const _ChannelPill(
                                label: 'App Push ✓',
                                color: TournyxColors.cyan,
                              ),
                              if (widget.emailDispatched)
                                const _ChannelPill(
                                  label: 'Welcome Email ✓',
                                  color: TournyxColors.violet,
                                ),
                              if (widget.whatsappDispatched)
                                const _ChannelPill(
                                  label: 'WhatsApp ✓',
                                  color: TournyxColors.emerald,
                                ),
                            ],
                          ),
                          const SizedBox(height: 20),

                          // Primary Onboarding CTAs
                          SizedBox(
                            width: double.infinity,
                            height: 46,
                            child: ElevatedButton.icon(
                              onPressed: () {
                                Navigator.pop(context);
                                widget.onJoinFreeScrim();
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: TournyxColors.violet,
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(14),
                                ),
                              ),
                              icon: const Icon(Icons.flash_on_rounded, size: 18),
                              label: const Text(
                                'JOIN FIRST ₹0 DAILY SCRIM',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 0.6,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: OutlinedButton(
                                  onPressed: () {
                                    Navigator.pop(context);
                                    widget.onSetupUid();
                                  },
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: TournyxColors.cyan,
                                    side: BorderSide(
                                      color: TournyxColors.cyan.withAlpha(120),
                                    ),
                                    minimumSize: const Size.fromHeight(44),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                  ),
                                  child: const Text(
                                    'Add Game UID',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: TextButton(
                                  onPressed: () => Navigator.pop(context),
                                  style: TextButton.styleFrom(
                                    foregroundColor: TournyxColors.textSecondary,
                                    minimumSize: const Size.fromHeight(44),
                                  ),
                                  child: const Text(
                                    'Enter Arena',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ChannelPill extends StatelessWidget {
  final String label;
  final Color color;

  const _ChannelPill({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withAlpha(32),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withAlpha(110)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _WelcomeSparkPainter extends CustomPainter {
  final double t;

  _WelcomeSparkPainter({required this.t});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..style = PaintingStyle.fill;
    for (int i = 0; i < 16; i++) {
      final x = (i * 53.7) % size.width;
      final y = ((i * 39.1 + t * size.height) % size.height);
      final alpha = (math.sin((t * 2 * math.pi) + i) * 0.5 + 0.5);
      final col = i % 3 == 0
          ? TournyxColors.goldBright
          : (i % 3 == 1 ? TournyxColors.cyan : TournyxColors.violet);
      paint.color = col.withAlpha((110 * alpha).round());
      canvas.drawCircle(Offset(x, y), 1.6 + (i % 2), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _WelcomeSparkPainter oldDelegate) =>
      oldDelegate.t != t;
}
