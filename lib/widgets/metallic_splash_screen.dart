import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/config/app_config.dart';
import '../core/theme/tournyx_theme.dart';

class MetallicSplashScreen extends StatefulWidget {
  final VoidCallback onCompleted;

  const MetallicSplashScreen({
    super.key,
    required this.onCompleted,
  });

  @override
  State<MetallicSplashScreen> createState() => _MetallicSplashScreenState();
}

class _MetallicSplashScreenState extends State<MetallicSplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _zoomScale;
  late final Animation<double> _tiltX;
  late final Animation<double> _logoOpacity;
  late final Animation<double> _eyeIgnition;
  late final Animation<double> _glareSweep;
  late final Animation<double> _textReveal;
  late final Animation<double> _exitFade;
  bool _doneCalled = false;

  @override
  void initState() {
    super.initState();
    final isLite = TournyxPerfController.instance.isLite;

    _controller = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: isLite ? 1650 : 2800),
    );

    // 1. 3D Forward Perspective Zoom (0.58x -> 1.05x overshoot -> 1.0x settle)
    _zoomScale = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween(begin: 0.56, end: 1.05)
            .chain(CurveTween(curve: Curves.easeOutCubic)),
        weight: 46,
      ),
      TweenSequenceItem(
        tween: Tween(begin: 1.05, end: 1.00)
            .chain(CurveTween(curve: Curves.easeInOutSine)),
        weight: 20,
      ),
      TweenSequenceItem(
        tween: ConstantTween(1.00),
        weight: 20,
      ),
      TweenSequenceItem(
        tween: Tween(begin: 1.00, end: 1.05)
            .chain(CurveTween(curve: Curves.easeIn)),
        weight: 14,
      ),
    ]).animate(_controller);

    // Subtle 3D tilt-in that levels flat as the crest arrives
    _tiltX = Tween<double>(begin: 0.28, end: 0.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.48, curve: Curves.easeOutCubic),
      ),
    );

    _logoOpacity = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.24, curve: Curves.easeOut),
      ),
    );

    // 2. Violet-Cyan Plasma Ignition Aura behind the metallic crest
    _eyeIgnition = TweenSequence<double>([
      TweenSequenceItem(tween: ConstantTween(0.0), weight: 22),
      TweenSequenceItem(
        tween: Tween(begin: 0.0, end: 1.0)
            .chain(CurveTween(curve: Curves.easeOutQuart)),
        weight: 30,
      ),
      TweenSequenceItem(
        tween: Tween(begin: 1.0, end: 0.65)
            .chain(CurveTween(curve: Curves.easeInOut)),
        weight: 48,
      ),
    ]).animate(_controller);

    // 3. Diagonal Metallic Chrome Glare & 4-Point Lens Star-Flare Sweep
    _glareSweep = Tween<double>(begin: -0.45, end: 1.45).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.32, 0.80, curve: Curves.easeInOutCubic),
      ),
    );

    // 4. Crisp Brand Wordmark Reveal
    _textReveal = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.46, 0.72, curve: Curves.easeOutCubic),
      ),
    );

    // 5. Seamless Dissolve Into Pre-Warmed Shell Underneath
    _exitFade = Tween<double>(begin: 1.0, end: 0.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.86, 1.00, curve: Curves.easeInOut),
      ),
    );

    _controller.addStatusListener((status) {
      if (status == AnimationStatus.completed && !_doneCalled) {
        _doneCalled = true;
        widget.onCompleted();
      }
    });

    if (!isLite) {
      Future.delayed(const Duration(milliseconds: 850), () {
        if (mounted) HapticFeedback.lightImpact();
      });
    }

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        precacheImage(const AssetImage(TournyxConfig.logoAssetPath), context);
        _controller.forward();
      }
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLite = TournyxPerfController.instance.isLite;
    final size = MediaQuery.sizeOf(context);
    final double crestSize = math.min(220.0, size.width * 0.54);

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final transform = Matrix4.identity()
          ..setEntry(3, 2, 0.0018)
          ..rotateX(_tiltX.value)
          ..scale(_zoomScale.value, _zoomScale.value, 1.0);

        return IgnorePointer(
          ignoring: _exitFade.value < 0.2,
          child: Opacity(
            opacity: _exitFade.value.clamp(0.0, 1.0),
            child: Material(
              color: TournyxColors.obsidian,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  // Obsidian Radial Stage Glow
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        center: Alignment.center,
                        radius: 0.85,
                        colors: [
                          TournyxColors.violet
                              .withAlpha((46 * _eyeIgnition.value).round()),
                          TournyxColors.cyan
                              .withAlpha((20 * _eyeIgnition.value).round()),
                          TournyxColors.obsidian,
                        ],
                        stops: const [0.0, 0.42, 1.0],
                      ),
                    ),
                  ),

                  // Ambient Metallic Star Dust (Skipped in Lite Mode)
                  if (!isLite)
                    CustomPaint(
                      painter: _SplashAmbientDustPainter(
                        progress: _controller.value,
                        intensity: _eyeIgnition.value,
                      ),
                    ),

                  // Center 3D Zooming Crest + Chrome Specular Sheen + Star-Flare
                  Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Opacity(
                          opacity: _logoOpacity.value.clamp(0.0, 1.0),
                          child: Transform(
                            alignment: Alignment.center,
                            transform: transform,
                            child: SizedBox(
                              width: crestSize,
                              height: crestSize,
                              child: Stack(
                                alignment: Alignment.center,
                                children: [
                                  // Expanding Plasma Ignition Halo
                                  if (!isLite)
                                    Container(
                                      width: crestSize * (0.78 + 0.16 * _eyeIgnition.value),
                                      height: crestSize * (0.78 + 0.16 * _eyeIgnition.value),
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        boxShadow: [
                                          BoxShadow(
                                            color: TournyxColors.violet.withAlpha(
                                              (135 * _eyeIgnition.value).round(),
                                            ),
                                            blurRadius: 56,
                                            spreadRadius: 8,
                                          ),
                                          BoxShadow(
                                            color: TournyxColors.cyan.withAlpha(
                                              (95 * _eyeIgnition.value).round(),
                                            ),
                                            blurRadius: 34,
                                            spreadRadius: 2,
                                          ),
                                        ],
                                      ),
                                    ),

                                  // Metallic Logo With Diagonal Chrome Glare Sweep
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(32),
                                    child: ShaderMask(
                                      blendMode: BlendMode.srcATop,
                                      shaderCallback: (bounds) {
                                        final p = _glareSweep.value;
                                        return LinearGradient(
                                          begin: Alignment.topLeft,
                                          end: Alignment.bottomRight,
                                          stops: [
                                            (p - 0.22).clamp(0.0, 1.0),
                                            p.clamp(0.0, 1.0),
                                            (p + 0.22).clamp(0.0, 1.0),
                                          ],
                                          colors: const [
                                            Color(0x00FFFFFF),
                                            Color(0xD6FFFFFF),
                                            Color(0x00FFFFFF),
                                          ],
                                        ).createShader(bounds);
                                      },
                                      child: Image.asset(
                                        TournyxConfig.logoAssetPath,
                                        width: crestSize,
                                        height: crestSize,
                                        fit: BoxFit.contain,
                                        errorBuilder: (_, __, ___) =>
                                            _FallbackMetallicCrest(size: crestSize),
                                      ),
                                    ),
                                  ),

                                  // Diagonal Lens Star-Flare Spark (Traveling Top-Left -> Crossbar -> Bottom-Right)
                                  if (!isLite &&
                                      _glareSweep.value > -0.1 &&
                                      _glareSweep.value < 1.15)
                                    Positioned.fill(
                                      child: CustomPaint(
                                        painter: _MetallicStarFlarePainter(
                                          sweep: _glareSweep.value,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 26),

                        // Wordmark & Clean Hairline Loader Progress
                        Opacity(
                          opacity: _textReveal.value.clamp(0.0, 1.0),
                          child: Transform.translate(
                            offset: Offset(0, 14 * (1 - _textReveal.value)),
                            child: Column(
                              children: [
                                ShaderMask(
                                  shaderCallback: (bounds) =>
                                      TournyxColors.chromeGradient.createShader(bounds),
                                  child: const Text(
                                    'TOURNYX',
                                    style: TextStyle(
                                      fontSize: 28,
                                      fontWeight: FontWeight.w900,
                                      letterSpacing: 7.5,
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                const Text(
                                  'INDIA ESPORTS ARENA',
                                  style: TextStyle(
                                    color: TournyxColors.cyan,
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 3.4,
                                  ),
                                ),
                                const SizedBox(height: 22),
                                SizedBox(
                                  width: 130,
                                  height: 2.5,
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(99),
                                    child: LinearProgressIndicator(
                                      value: _controller.value.clamp(0.0, 1.0),
                                      backgroundColor: Colors.white.withAlpha(22),
                                      valueColor: const AlwaysStoppedAnimation<Color>(
                                        TournyxColors.cyan,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Subtle Institutional Bottom Signature
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 34,
                    child: Opacity(
                      opacity: (_textReveal.value * 0.72).clamp(0.0, 1.0),
                      child: const Text(
                        'POWERED BY QUVA TECHNOLOGIES',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: TournyxColors.textSecondary,
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 2.6,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MetallicStarFlarePainter extends CustomPainter {
  final double sweep;

  _MetallicStarFlarePainter({required this.sweep});

  @override
  void paint(Canvas canvas, Size size) {
    final t = sweep.clamp(0.0, 1.0);
    final flareCenter = Offset(
      size.width * (0.16 + 0.70 * t),
      size.height * (0.20 + 0.64 * t),
    );

    final pulse = math.sin(t * math.pi).clamp(0.0, 1.0);
    if (pulse <= 0.02) return;

    // Soft Cyan-White Lens Bloom
    final glowPaint = Paint()
      ..shader = RadialGradient(
        colors: [
          Colors.white.withAlpha((235 * pulse).round()),
          TournyxColors.cyan.withAlpha((155 * pulse).round()),
          TournyxColors.violet.withAlpha((45 * pulse).round()),
          Colors.transparent,
        ],
        stops: const [0.0, 0.28, 0.62, 1.0],
      ).createShader(Rect.fromCircle(center: flareCenter, radius: 36 * pulse));

    canvas.drawCircle(flareCenter, 36 * pulse, glowPaint);

    // Crisp 4-Point Metallic Star-Spikes
    final spikePaint = Paint()
      ..color = Colors.white.withAlpha((245 * pulse).round())
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.0;

    final hLen = 30.0 * pulse;
    final vLen = 24.0 * pulse;
    canvas.drawLine(
      Offset(flareCenter.dx - hLen, flareCenter.dy),
      Offset(flareCenter.dx + hLen, flareCenter.dy),
      spikePaint,
    );
    canvas.drawLine(
      Offset(flareCenter.dx, flareCenter.dy - vLen),
      Offset(flareCenter.dx, flareCenter.dy + vLen),
      spikePaint,
    );

    // Diagonal Corner Spark Accent
    final diagLen = 13.0 * pulse;
    final diagPaint = Paint()
      ..color = TournyxColors.cyan.withAlpha((210 * pulse).round())
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 1.3;
    canvas.drawLine(
      Offset(flareCenter.dx - diagLen, flareCenter.dy - diagLen),
      Offset(flareCenter.dx + diagLen, flareCenter.dy + diagLen),
      diagPaint,
    );
    canvas.drawLine(
      Offset(flareCenter.dx + diagLen, flareCenter.dy - diagLen),
      Offset(flareCenter.dx - diagLen, flareCenter.dy + diagLen),
      diagPaint,
    );
  }

  @override
  bool shouldRepaint(covariant _MetallicStarFlarePainter oldDelegate) =>
      oldDelegate.sweep != sweep;
}

class _SplashAmbientDustPainter extends CustomPainter {
  final double progress;
  final double intensity;

  _SplashAmbientDustPainter({
    required this.progress,
    required this.intensity,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (intensity <= 0.02) return;
    final paint = Paint()..style = PaintingStyle.fill;

    for (int i = 0; i < 18; i++) {
      final seed = i * 37.3;
      final x = ((math.sin(seed) * 0.5 + 0.5) * size.width);
      final baseY = ((math.cos(seed * 1.4) * 0.5 + 0.5) * size.height);
      final y = (baseY - progress * (45 + (i % 5) * 14)) % size.height;
      final r = 1.0 + (i % 3) * 0.7;
      final col = i % 3 == 0
          ? TournyxColors.cyan
          : (i % 3 == 1 ? TournyxColors.violet : TournyxColors.goldBright);
      paint.color = col.withAlpha((115 * intensity).round());
      canvas.drawCircle(Offset(x, y < 0 ? y + size.height : y), r, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _SplashAmbientDustPainter oldDelegate) =>
      oldDelegate.progress != progress;
}

class _FallbackMetallicCrest extends StatelessWidget {
  final double size;
  const _FallbackMetallicCrest({required this.size});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(32),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1F1638), Color(0xFF0A0D18), Color(0xFF132238)],
        ),
        border: Border.all(color: TournyxColors.cyan.withAlpha(140), width: 2),
      ),
      alignment: Alignment.center,
      child: ShaderMask(
        shaderCallback: (bounds) =>
            TournyxColors.chromeGradient.createShader(bounds),
        child: const Text(
          'TX',
          style: TextStyle(
            fontSize: 72,
            fontWeight: FontWeight.w900,
            letterSpacing: 2,
            color: Colors.white,
          ),
        ),
      ),
    );
  }
}
