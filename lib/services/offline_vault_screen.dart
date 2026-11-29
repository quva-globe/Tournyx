import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/cache/offline_vault_cache.dart';
import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';
import '../core/theme/tournyx_theme.dart';
import '../services/game_launcher_service.dart';

class OfflineVaultScreen extends StatelessWidget {
  final bool embedded;
  final VoidCallback onRetryOnline;

  const OfflineVaultScreen({
    super.key,
    required this.onRetryOnline,
    this.embedded = false,
  });

  @override
  Widget build(BuildContext context) {
    final body = AnimatedBuilder(
      animation: Listenable.merge([
        OfflineVaultCache.instance,
        ConnectivityEngine.instance,
      ]),
      builder: (context, _) {
        final cache = OfflineVaultCache.instance;
        final net = ConnectivityEngine.instance;
        final profile = cache.getCachedUserProfile();
        final matches = cache.getCachedRegisteredMatches();
        final lastSync = cache.getMatchesLastSyncLabel() ?? 'Cached locally';

        return ListView(
          padding: EdgeInsets.fromLTRB(16, embedded ? 12 : 16, 16, 118),
          children: [
            // Connectivity & Offline Vault Status Banner
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(22),
                gradient: const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFF1A1436), Color(0xFF0C0E18)],
                ),
                border: Border.all(
                  color: (net.isOffline ? TournyxColors.goldBright : TournyxColors.emerald)
                      .withAlpha(135),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.asset(
                          TournyxConfig.logoAssetPath,
                          width: 38,
                          height: 38,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => const Icon(
                            Icons.offline_pin_rounded,
                            color: TournyxColors.goldBright,
                            size: 32,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              net.isOffline ? 'OFFLINE VAULT ACTIVE' : 'TOURNYX CACHED VAULT',
                              style: TextStyle(
                                color: net.isOffline
                                    ? TournyxColors.goldBright
                                    : TournyxColors.emerald,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w900,
                                letterSpacing: 1.1,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              net.isOffline
                                  ? 'No internet detected — Zero Data Mode'
                                  : 'Saved locally for instant zero-lag access',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Last sync: $lastSync • Cache: ${cache.estimateVaultSizeKb()} KB',
                          style: const TextStyle(
                            color: TournyxColors.textSecondary,
                            fontSize: 11,
                          ),
                        ),
                      ),
                      ElevatedButton.icon(
                        onPressed: onRetryOnline,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: TournyxColors.violet,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        icon: const Icon(Icons.refresh_rounded, size: 16),
                        label: const Text(
                          'Retry Live',
                          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Cached Player Identity Summary
            if (profile != null) ...[
              const SizedBox(height: 16),
              const Text(
                'CACHED ATHLETE DOSSIER',
                style: TextStyle(
                  color: TournyxColors.textSecondary,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.2,
                ),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: TournyxColors.surface1,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: Colors.white.withAlpha(24)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        color: TournyxColors.violet.withAlpha(45),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: TournyxColors.cyan.withAlpha(120)),
                      ),
                      alignment: Alignment.center,
                      child: const Icon(
                        Icons.verified_user_rounded,
                        color: TournyxColors.cyan,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (profile['username'] ?? profile['ign'] ?? 'Player').toString(),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'IGN: ${profile['ign'] ?? 'Not Set'} • UID: ${profile['uid'] ?? 'N/A'}',
                            style: const TextStyle(
                              color: TournyxColors.cyan,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          '${profile['points'] ?? 0} PTS',
                          style: const TextStyle(
                            color: TournyxColors.goldBright,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        Text(
                          '₹${profile['winnings'] ?? 0}',
                          style: const TextStyle(
                            color: TournyxColors.emerald,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],

            // Saved Private Registered Matches & Room Credentials
            const SizedBox(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'SAVED MATCH ROOMS (${matches.length})',
                  style: const TextStyle(
                    color: TournyxColors.textSecondary,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),
                TextButton(
                  onPressed: () async {
                    await cache.clearNonEssentialCache();
                    ConnectivityEngine.instance.showObsidianToast(
                      'Media cache cleared (Registered matches kept safe)',
                    );
                  },
                  child: const Text(
                    'Clean Media Cache',
                    style: TextStyle(color: TournyxColors.cyan, fontSize: 11),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),

            if (matches.isEmpty)
              Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  color: TournyxColors.surface1,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: Colors.white.withAlpha(20)),
                ),
                child: const Column(
                  children: [
                    Icon(Icons.emoji_events_outlined,
                        color: TournyxColors.textSecondary, size: 32),
                    SizedBox(height: 8),
                    Text(
                      'No Cached Matches Yet',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Open My Matches once while online — Tournyx will automatically cache your Slot #, Room ID, Password, and Roster for offline access.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: TournyxColors.textSecondary,
                        fontSize: 12,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              )
            else
              ...matches.map((m) => _OfflineMatchCard(match: m)),
          ],
        );
      },
    );

    if (embedded) return body;

    return Scaffold(
      backgroundColor: TournyxColors.obsidian,
      appBar: AppBar(
        title: const Text(
          'Offline Match Vault',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
        ),
        backgroundColor: TournyxColors.surface1,
      ),
      body: body,
    );
  }
}

class _OfflineMatchCard extends StatelessWidget {
  final Map<String, dynamic> match;

  const _OfflineMatchCard({required this.match});

  @override
  Widget build(BuildContext context) {
    final title = (match['title'] ?? 'Tournyx Match').toString();
    final game = (match['game'] ?? 'Free Fire MAX').toString();
    final matchId = (match['match_id'] ?? match['matchId'] ?? '').toString();
    final slot = (match['slot_number'] ?? match['slotNumber'] ?? 1).toString().padLeft(2, '0');
    final roomId = (match['room_id'] ?? match['roomId'] ?? '').toString().trim();
    final roomPass = (match['room_pass'] ?? match['roomPass'] ?? '').toString().trim();
    final unlocked = roomId.isNotEmpty &&
        !['waiting', 'pending', 'null', 'undefined'].contains(roomId.toLowerCase());

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: TournyxColors.surface1,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: (unlocked ? TournyxColors.emerald : TournyxColors.cyan).withAlpha(90),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: (unlocked ? TournyxColors.emerald : TournyxColors.violet)
                      .withAlpha(42),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  unlocked ? 'ROOM UNLOCKED • SLOT #$slot' : 'SLOT #$slot • $game',
                  style: TextStyle(
                    color: unlocked ? TournyxColors.emerald : TournyxColors.cyan,
                    fontSize: 10,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                matchId,
                style: const TextStyle(
                  color: TournyxColors.textSecondary,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            title,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 14.5,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 10),
          if (unlocked) ...[
            Row(
              children: [
                Expanded(
                  child: _CredentialChip(
                    label: 'ROOM ID',
                    value: roomId,
                    onCopy: () {
                      Clipboard.setData(ClipboardData(text: roomId));
                      ConnectivityEngine.instance.showObsidianToast('Room ID copied!');
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _CredentialChip(
                    label: 'PASSWORD',
                    value: roomPass.isNotEmpty ? roomPass : 'NONE',
                    onCopy: () {
                      Clipboard.setData(ClipboardData(text: roomPass));
                      ConnectivityEngine.instance.showObsidianToast('Password copied!');
                    },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              height: 42,
              child: ElevatedButton.icon(
                onPressed: () {
                  GameLauncherService.instance.launchGameForMatch(
                    gameName: game,
                    roomId: roomId,
                    roomPass: roomPass,
                    slotLabel: 'SLOT #$slot',
                    matchId: matchId,
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: TournyxColors.emerald,
                  foregroundColor: TournyxColors.obsidian,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.rocket_launch_rounded, size: 17),
                label: Text(
                  'LAUNCH $game (PIN PASS)',
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900),
                ),
              ),
            ),
          ] else
            const Text(
              'Room ID & Password will unlock here automatically when the organizer drops lobby credentials.',
              style: TextStyle(color: TournyxColors.textSecondary, fontSize: 11.5),
            ),
        ],
      ),
    );
  }
}

class _CredentialChip extends StatelessWidget {
  final String label;
  final String value;
  final VoidCallback onCopy;

  const _CredentialChip({
    required this.label,
    required this.value,
    required this.onCopy,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onCopy,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: const Color(0xFF070812),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.white.withAlpha(24)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: const TextStyle(
                      color: TournyxColors.textSecondary,
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: TournyxColors.goldBright,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.copy_rounded, color: TournyxColors.cyan, size: 15),
          ],
        ),
      ),
    );
  }
}
