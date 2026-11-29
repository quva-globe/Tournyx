import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/theme/tournyx_theme.dart';

class FloatingVoicePillData {
  final String roomName;
  final int memberCount;
  final bool isMuted;
  final bool isScreenSharing;
  final int pingMs;

  const FloatingVoicePillData({
    required this.roomName,
    required this.memberCount,
    required this.isMuted,
    required this.isScreenSharing,
    required this.pingMs,
  });
}

class FloatingMatchPillData {
  final String matchId;
  final String title;
  final String game;
  final String slotLabel;
  final bool isRoomUnlocked;

  const FloatingMatchPillData({
    required this.matchId,
    required this.title,
    required this.game,
    required this.slotLabel,
    required this.isRoomUnlocked,
  });
}

class FloatingLivePill extends StatefulWidget {
  final FloatingVoicePillData? activeVoice;
  final FloatingMatchPillData? upcomingMatch;
  final VoidCallback onOpenVoice;
  final VoidCallback onToggleMute;
  final VoidCallback onLeaveVoice;
  final ValueChanged<String> onOpenMatch;

  const FloatingLivePill({
    super.key,
    required this.activeVoice,
    required this.upcomingMatch,
    required this.onOpenVoice,
    required this.onToggleMute,
    required this.onLeaveVoice,
    required this.onOpenMatch,
  });

  @override
  State<FloatingLivePill> createState() => _FloatingLivePillState();
}

class _FloatingLivePillState extends State<FloatingLivePill>
    with SingleTickerProviderStateMixin {
  late final AnimationController _waveCtrl;

  @override
  void initState() {
    super.initState();
    _waveCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _waveCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final hasVoice = widget.activeVoice != null;
    final hasMatch = widget.upcomingMatch != null;
    if (!hasVoice && !hasMatch) return const SizedBox.shrink();

    final isLite = TournyxPerfController.instance.isLite;

    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 0, 14, 8),
      child: Center(
        heightFactor: 1.0,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 500),
          child: hasVoice
              ? _buildVoicePill(widget.activeVoice!, isLite)
              : _buildMatchPill(widget.upcomingMatch!, isLite),
        ),
      ),
    );
  }

  Widget _buildVoicePill(FloatingVoicePillData v, bool isLite) {
    final accent = v.isScreenSharing ? TournyxColors.crimson : TournyxColors.violet;
    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        widget.onOpenVoice();
      },
      child: Container(
        height: 52,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          gradient: LinearGradient(
            colors: [
              accent.withAlpha(65),
              const Color(0xF50B0E1A),
            ],
          ),
          border: Border.all(color: accent.withAlpha(165), width: 1.1),
          boxShadow: isLite
              ? null
              : [
                  BoxShadow(
                    color: accent.withAlpha(80),
                    blurRadius: 18,
                    offset: const Offset(0, 6),
                  ),
                ],
        ),
        child: Row(
          children: [
            // Animated Voice Wave / Static Icon in Lite Mode
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: accent.withAlpha(45),
                borderRadius: BorderRadius.circular(10),
              ),
              child: isLite || v.isMuted
                  ? Icon(
                      v.isMuted ? Icons.mic_off_rounded : Icons.graphic_eq_rounded,
                      color: v.isMuted ? TournyxColors.textSecondary : accent,
                      size: 18,
                    )
                  : AnimatedBuilder(
                      animation: _waveCtrl,
                      builder: (_, __) {
                        final h1 = 6.0 + 10.0 * _waveCtrl.value;
                        final h2 = 16.0 - 9.0 * _waveCtrl.value;
                        final h3 = 8.0 + 8.0 * _waveCtrl.value;
                        return Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [h1, h2, h3]
                              .map(
                                (h) => Container(
                                  width: 3,
                                  height: h,
                                  margin: const EdgeInsets.symmetric(horizontal: 1.5),
                                  decoration: BoxDecoration(
                                    color: TournyxColors.cyan,
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                ),
                              )
                              .toList(),
                        );
                      },
                    ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          v.roomName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      if (v.isScreenSharing) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: TournyxColors.crimson,
                            borderRadius: BorderRadius.circular(5),
                          ),
                          child: const Text(
                            'SHARING',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 8,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  Text(
                    '${v.memberCount} in squad • ${v.pingMs > 0 ? '${v.pingMs}ms' : 'QoS Voice'}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: TournyxColors.textSecondary,
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              onPressed: () {
                HapticFeedback.selectionClick();
                widget.onToggleMute();
              },
              tooltip: v.isMuted ? 'Unmute Mic' : 'Mute Mic',
              icon: Icon(
                v.isMuted ? Icons.mic_off_rounded : Icons.mic_rounded,
                color: v.isMuted ? TournyxColors.crimson : TournyxColors.emerald,
                size: 20,
              ),
            ),
            IconButton(
              onPressed: () {
                HapticFeedback.mediumImpact();
                widget.onLeaveVoice();
              },
              tooltip: 'Leave Voice',
              icon: const Icon(
                Icons.call_end_rounded,
                color: TournyxColors.crimson,
                size: 20,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMatchPill(FloatingMatchPillData m, bool isLite) {
    final accent = m.isRoomUnlocked ? TournyxColors.emerald : TournyxColors.cyan;
    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        widget.onOpenMatch(m.matchId);
      },
      child: Container(
        height: 52,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          gradient: LinearGradient(
            colors: [
              accent.withAlpha(50),
              const Color(0xF50B0E1A),
            ],
          ),
          border: Border.all(color: accent.withAlpha(155), width: 1.1),
          boxShadow: isLite
              ? null
              : [
                  BoxShadow(
                    color: accent.withAlpha(70),
                    blurRadius: 18,
                    offset: const Offset(0, 6),
                  ),
                ],
        ),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: accent.withAlpha(42),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                m.isRoomUnlocked ? Icons.vpn_key_rounded : Icons.schedule_rounded,
                color: accent,
                size: 18,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    m.isRoomUnlocked
                        ? '● ROOM LIVE • ${m.slotLabel}'
                        : 'UPCOMING • ${m.slotLabel}',
                    style: TextStyle(
                      color: accent,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 0.7,
                    ),
                  ),
                  Text(
                    '${m.title} (${m.game})',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
              decoration: BoxDecoration(
                color: accent,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                m.isRoomUnlocked ? 'LAUNCH' : 'VAULT',
                style: const TextStyle(
                  color: TournyxColors.obsidian,
                  fontSize: 10,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 0.6,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
