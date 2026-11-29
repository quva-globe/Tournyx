import 'dart:io';
import 'dart:ui';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/theme/tournyx_theme.dart';

class AdaptiveLiquidBottomNav extends StatelessWidget {
  /// Maps to TournyxConfig.tabRoutes:
  /// 0 = Home, 1 = Explore, 2 = Matches, 3 = Clans (via + / Live Pill), 4 = Profile
  final int activeTabIndex;
  final bool visible;
  final bool hasLiveRoomBadge;
  final ValueChanged<int> onTabSelected;
  final VoidCallback onCenterActionTap;

  const AdaptiveLiquidBottomNav({
    super.key,
    required this.activeTabIndex,
    required this.visible,
    required this.onTabSelected,
    required this.onCenterActionTap,
    this.hasLiveRoomBadge = false,
  });

  bool get _isCupertino => !kIsWeb && Platform.isIOS;

  @override
  Widget build(BuildContext context) {
    final perf = TournyxPerfController.instance;
    final isLite = perf.isLite;
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final screenW = MediaQuery.sizeOf(context).width;
    final isCompact = screenW < 360;

    return AnimatedSlide(
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
      offset: visible ? Offset.zero : const Offset(0, 1.35),
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 200),
        opacity: visible ? 1.0 : 0.0,
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            _isCupertino ? 14 : 10,
            0,
            _isCupertino ? 14 : 10,
            (bottomInset > 0 ? bottomInset : 10) + (_isCupertino ? 6 : 4),
          ),
          child: Center(
            heightFactor: 1.0,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: _isCupertino
                  ? _buildCupertinoLiquidCapsule(isLite, isCompact, perf.glassBlurSigma)
                  : _buildMaterialObsidianDock(isLite, isCompact, perf.glassBlurSigma),
            ),
          ),
        ),
      ),
    );
  }

  /// iOS: Floating Frosted Cupertino Liquid Glass Capsule
  Widget _buildCupertinoLiquidCapsule(bool isLite, bool isCompact, double sigma) {
    final radius = BorderRadius.circular(30);
    final dockContent = Container(
      height: 66,
      padding: EdgeInsets.symmetric(horizontal: isCompact ? 6 : 10),
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: isLite
              ? const [Color(0xF5121526), Color(0xFA090B14)]
              : const [Color(0xD91A1F38), Color(0xEB0A0C16)],
        ),
        border: Border.all(
          color: Colors.white.withAlpha(isLite ? 38 : 54),
          width: 1,
        ),
        boxShadow: isLite
            ? null
            : [
                BoxShadow(
                  color: Colors.black.withAlpha(185),
                  blurRadius: 28,
                  offset: const Offset(0, 12),
                ),
                BoxShadow(
                  color: TournyxColors.violet.withAlpha(38),
                  blurRadius: 18,
                  spreadRadius: -4,
                ),
              ],
      ),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          // Specular Liquid-Glass Top Rim Reflection
          if (!isLite)
            Positioned(
              left: 24,
              right: 24,
              top: 0,
              child: Container(
                height: 1.2,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.transparent,
                      Colors.white.withAlpha(120),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
          Row(
            children: [
              _buildNavSlot(
                index: 0,
                icon: Icons.home_rounded,
                outlinedIcon: Icons.home_outlined,
                label: 'Home',
                isCupertino: true,
                isCompact: isCompact,
              ),
              _buildNavSlot(
                index: 1,
                icon: Icons.explore_rounded,
                outlinedIcon: Icons.explore_outlined,
                label: 'Explore',
                isCupertino: true,
                isCompact: isCompact,
              ),
              _buildCenterOrb(isCupertino: true, isLite: isLite),
              _buildNavSlot(
                index: 2,
                icon: Icons.emoji_events_rounded,
                outlinedIcon: Icons.emoji_events_outlined,
                label: 'Matches',
                isCupertino: true,
                isCompact: isCompact,
                showDot: hasLiveRoomBadge,
              ),
              _buildNavSlot(
                index: 4,
                icon: Icons.person_rounded,
                outlinedIcon: Icons.person_outline_rounded,
                label: 'Profile',
                isCupertino: true,
                isCompact: isCompact,
              ),
            ],
          ),
        ],
      ),
    );

    if (isLite || sigma <= 0) return dockContent;
    return ClipRRect(
      borderRadius: radius,
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: sigma, sigmaY: sigma),
        child: dockContent,
      ),
    );
  }

  /// Android: Sleek Material 3 Obsidian Glass Dock with Active Indicator Pill
  Widget _buildMaterialObsidianDock(bool isLite, bool isCompact, double sigma) {
    final radius = BorderRadius.circular(24);
    final dockContent = Material(
      color: Colors.transparent,
      borderRadius: radius,
      child: Container(
        height: 66,
        padding: EdgeInsets.symmetric(horizontal: isCompact ? 4 : 8),
        decoration: BoxDecoration(
          borderRadius: radius,
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: isLite
                ? const [Color(0xF8101322), Color(0xFC080A14)]
                : const [Color(0xE615192E), Color(0xF2080A14)],
          ),
          border: Border.all(
            color: TournyxColors.cyan.withAlpha(isLite ? 40 : 62),
            width: 1,
          ),
          boxShadow: isLite
              ? null
              : [
                  BoxShadow(
                    color: Colors.black.withAlpha(200),
                    blurRadius: 26,
                    offset: const Offset(0, 10),
                  ),
                ],
        ),
        child: Row(
          children: [
            _buildNavSlot(
              index: 0,
              icon: Icons.home_rounded,
              outlinedIcon: Icons.home_outlined,
              label: 'Home',
              isCupertino: false,
              isCompact: isCompact,
            ),
            _buildNavSlot(
              index: 1,
              icon: Icons.explore_rounded,
              outlinedIcon: Icons.explore_outlined,
              label: 'Explore',
              isCupertino: false,
              isCompact: isCompact,
            ),
            _buildCenterOrb(isCupertino: false, isLite: isLite),
            _buildNavSlot(
              index: 2,
              icon: Icons.emoji_events_rounded,
              outlinedIcon: Icons.emoji_events_outlined,
              label: 'Matches',
              isCupertino: false,
              isCompact: isCompact,
              showDot: hasLiveRoomBadge,
            ),
            _buildNavSlot(
              index: 4,
              icon: Icons.person_rounded,
              outlinedIcon: Icons.person_outline_rounded,
              label: 'Profile',
              isCupertino: false,
              isCompact: isCompact,
            ),
          ],
        ),
      ),
    );

    if (isLite || sigma <= 0) return dockContent;
    return ClipRRect(
      borderRadius: radius,
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: sigma, sigmaY: sigma),
        child: dockContent,
      ),
    );
  }

  Widget _buildNavSlot({
    required int index,
    required IconData icon,
    required IconData outlinedIcon,
    required String label,
    required bool isCupertino,
    required bool isCompact,
    bool showDot = false,
  }) {
    final isActive = activeTabIndex == index;
    final activeColor = isCupertino ? TournyxColors.cyan : Colors.white;

    final inner = Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          padding: EdgeInsets.symmetric(
            horizontal: (!isCupertino && isActive) ? 14 : 6,
            vertical: (!isCupertino && isActive) ? 4 : 2,
          ),
          decoration: (!isCupertino && isActive)
              ? BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  gradient: LinearGradient(
                    colors: [
                      TournyxColors.violet.withAlpha(115),
                      TournyxColors.cyan.withAlpha(85),
                    ],
                  ),
                  border: Border.all(
                    color: TournyxColors.cyan.withAlpha(135),
                    width: 0.8,
                  ),
                )
              : null,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              AnimatedScale(
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOutBack,
                scale: isActive ? 1.12 : 1.0,
                child: Icon(
                  isActive ? icon : outlinedIcon,
                  size: isCompact ? 20 : 22,
                  color: isActive ? activeColor : TournyxColors.textSecondary,
                ),
              ),
              if (showDot)
                Positioned(
                  right: -3,
                  top: -2,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: TournyxColors.emerald,
                      shape: BoxShape.circle,
                      border: Border.all(color: TournyxColors.obsidian, width: 1.5),
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 3),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: isActive ? Colors.white : TournyxColors.textSecondary,
            fontSize: isCompact ? 9.5 : 10,
            fontWeight: isActive ? FontWeight.w800 : FontWeight.w600,
            letterSpacing: 0.2,
          ),
        ),
      ],
    );

    return Expanded(
      child: isCupertino
          ? GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () {
                HapticFeedback.selectionClick();
                onTabSelected(index);
              },
              child: SizedBox(height: 58, child: inner),
            )
          : InkWell(
              borderRadius: BorderRadius.circular(16),
              splashColor: TournyxColors.cyan.withAlpha(35),
              highlightColor: TournyxColors.violet.withAlpha(25),
              onTap: () {
                HapticFeedback.lightImpact();
                onTabSelected(index);
              },
              child: SizedBox(height: 58, child: inner),
            ),
    );
  }

  /// Shared Luminous Center "+" Quick-Action Orb (Highlights when Clans tab #3 is active)
  Widget _buildCenterOrb({required bool isCupertino, required bool isLite}) {
    final isClansActive = activeTabIndex == 3;
    final orbRadius = BorderRadius.circular(isCupertino ? 999 : 17);

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 6),
      child: GestureDetector(
        onTap: () {
          HapticFeedback.mediumImpact();
          onCenterActionTap();
        },
        child: Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            borderRadius: orbRadius,
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                TournyxColors.violet,
                Color(0xFF6D28D9),
                TournyxColors.cyan,
              ],
            ),
            border: Border.all(
              color: isClansActive
                  ? TournyxColors.goldBright
                  : Colors.white.withAlpha(115),
              width: isClansActive ? 2.0 : 1.4,
            ),
            boxShadow: isLite
                ? null
                : [
                    BoxShadow(
                      color: TournyxColors.violet.withAlpha(140),
                      blurRadius: 18,
                      offset: const Offset(0, 6),
                    ),
                    BoxShadow(
                      color: TournyxColors.cyan.withAlpha(85),
                      blurRadius: 10,
                    ),
                  ],
          ),
          child: const Icon(
            Icons.add_rounded,
            color: Colors.white,
            size: 26,
          ),
        ),
      ),
    );
  }
}
