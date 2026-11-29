import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../core/cache/offline_vault_cache.dart';
import '../core/config/app_config.dart';
import '../core/network/connectivity_engine.dart';
import '../core/security/biometric_auth_service.dart';
import '../core/theme/tournyx_theme.dart';
import '../main.dart';
import '../services/deep_link_service.dart';
import '../services/game_launcher_service.dart';
import '../services/tournyx_native_bridge.dart';
import '../services/voice_screenshare_service.dart';
import '../widgets/adaptive_liquid_bottom_nav.dart';
import '../widgets/animated_arena_banner.dart';
import '../widgets/floating_live_pill.dart';
import '../widgets/quick_action_sheet.dart';
import '../widgets/sleek_micro_loader.dart';
import 'offline_vault_screen.dart';
import 'qr_scanner_screen.dart';

class AppShellScreen extends StatefulWidget {
  const AppShellScreen({super.key});

  @override
  State<AppShellScreen> createState() => _AppShellScreenState();
}

class _AppShellScreenState extends State<AppShellScreen>
    with WidgetsBindingObserver {
  final Map<int, WebViewController> _controllers = <int, WebViewController>{};
  final Map<int, double> _tabProgress = <int, double>{};
  final Map<int, bool> _tabFailedOffline = <int, bool>{};

  int _activeTab = 0;
  bool _navVisible = true;
  bool _bannerCollapsed = false;
  DateTime? _lastBackPressed;
  bool _wasOffline = false;

  late final TournyxBridgeCallbacks _bridgeCallbacks;

  /// webview_flutter natively supports Android, iOS, and macOS.
  /// Windows uses the built-in Tournyx Desktop Command Hub + Offline Vault.
  bool get _supportsEmbeddedWebView =>
      !kIsWeb && (Platform.isAndroid || Platform.isIOS || Platform.isMacOS);

  bool get _supportsCameraQrScanner =>
      !kIsWeb && (Platform.isAndroid || Platform.isIOS || Platform.isMacOS);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    ConnectivityEngine.instance.attachMessenger(tournyxMessengerKey);
    _wasOffline = ConnectivityEngine.instance.isOffline;

    _bridgeCallbacks = TournyxBridgeCallbacks(
      onScrollNavVisibility: _setNavVisible,
      onOpenOfflineVault: _openOfflineVault,
      onOpenQrScanner: _openQrScanner,
      onSwitchTab: _selectTab,
      onNavigateUrl: _openUrlInMatchingTab,
    );

    // Pre-warm Home tab during the 2.8s Metallic Splash (Android, iOS & macOS)
    if (_supportsEmbeddedWebView) {
      _ensureTabController(0);
    }

    // Wire native notification taps & universal deep links
    unawaited(GameLauncherService.instance.init(
      onTap: (payload) => DeepLinkService.instance.handleRawLinkString(payload),
    ));

    unawaited(DeepLinkService.instance.init(
      onRouteResolved: (resolved) {
        if (!mounted) return;
        _selectTab(resolved.tabIndex, overrideUrl: resolved.webUrl);
      },
    ));

    ConnectivityEngine.instance.addListener(_onNetworkStateChanged);
    TournyxPerfController.instance.addListener(_syncStateToAllTabs);
    VoiceScreenShareService.instance.addListener(_syncStateToAllTabs);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    ConnectivityEngine.instance.removeListener(_onNetworkStateChanged);
    TournyxPerfController.instance.removeListener(_syncStateToAllTabs);
    VoiceScreenShareService.instance.removeListener(_syncStateToAllTabs);
    unawaited(DeepLinkService.instance.dispose());
    super.dispose();
  }

  @override
  void didHaveMemoryPressure() {
    // Low-RAM (2GB–4GB) survival: release inactive background WebViews cleanly
    final inactiveKeys = _controllers.keys.where((k) => k != _activeTab).toList();
    for (final k in inactiveKeys) {
      _controllers.remove(k);
      _tabProgress.remove(k);
    }
    if (mounted) setState(() {});
  }

  void _onNetworkStateChanged() {
    final nowOffline = ConnectivityEngine.instance.isOffline;
    if (_wasOffline && !nowOffline) {
      if (_supportsEmbeddedWebView && _tabFailedOffline[_activeTab] == true) {
        _tabFailedOffline[_activeTab] = false;
        _controllers[_activeTab]?.reload();
      }
      _syncStateToAllTabs();
    }
    _wasOffline = nowOffline;
    if (mounted) setState(() {});
  }

  void _syncStateToAllTabs() {
    for (final ctrl in _controllers.values) {
      unawaited(TournyxNativeBridge.pushNativeStateToWebView(ctrl));
    }
    if (mounted) setState(() {});
  }

  void _setNavVisible(bool visible) {
    if (_navVisible == visible || !mounted) return;
    setState(() => _navVisible = visible);
  }

  WebViewController _ensureTabController(int index, {String? initialUrl}) {
    final existing = _controllers[index];
    if (existing != null) {
      if (initialUrl != null) {
        _tabFailedOffline[index] = false;
        existing.loadRequest(Uri.parse(initialUrl));
      }
      return existing;
    }

    final targetUrl = initialUrl ?? TournyxConfig.tabRoutes[index];
    _tabProgress[index] = 0.08;
    _tabFailedOffline[index] = ConnectivityEngine.instance.isOffline;

    final controller = WebViewController(
      onPermissionRequest: (WebViewPermissionRequest request) async {
        // Grant Microphone & Camera for Clan Voice / QR / Proof features after OS permission check
        final types = request.types;
        try {
          if (types.contains(WebViewPermissionResourceType.microphone)) {
            await Permission.microphone.request();
          }
          if (types.contains(WebViewPermissionResourceType.camera)) {
            await Permission.camera.request();
          }
        } catch (_) {}
        await request.grant();
      },
    )
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(TournyxColors.obsidian)
      ..addJavaScriptChannel(
        TournyxNativeBridge.channelName,
        onMessageReceived: (JavaScriptMessage msg) {
          if (!mounted) return;
          unawaited(TournyxNativeBridge.handleMessage(
            context: context,
            rawMessage: msg.message,
            callbacks: _bridgeCallbacks,
          ));
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (int p) {
            if (!mounted) return;
            setState(() => _tabProgress[index] = p / 100.0);
          },
          onPageStarted: (String url) {
            if (!mounted) return;
            setState(() {
              _tabProgress[index] = 0.12;
              _tabFailedOffline[index] = false;
            });
          },
          onPageFinished: (String url) async {
            final ctrl = _controllers[index];
            if (ctrl != null) {
              try {
                await ctrl.runJavaScript(TournyxNativeBridge.buildInjectionScript());
              } catch (_) {}
            }
            if (!mounted) return;
            setState(() => _tabProgress[index] = 1.0);
          },
          onWebResourceError: (WebResourceError error) {
            if (error.isForMainFrame == true) {
              if (!mounted) return;
              setState(() {
                _tabFailedOffline[index] = true;
                _tabProgress[index] = 1.0;
              });
              if (ConnectivityEngine.instance.isOffline) {
                ConnectivityEngine.instance.showObsidianToast(
                  'Offline — Viewing Saved Offline Vault',
                  isWarning: true,
                  dedupeKey: 'webview_offline',
                );
              }
            }
          },
          onNavigationRequest: (NavigationRequest request) async {
            final uri = Uri.tryParse(request.url);
            if (uri == null) return NavigationDecision.prevent;

            // 1. Intercept Custom App Links (tournyx://)
            if (uri.scheme.toLowerCase() == TournyxConfig.appScheme) {
              DeepLinkService.instance.handleRawLinkString(request.url);
              return NavigationDecision.prevent;
            }

            // 2. Intercept UPI Payments, WhatsApp, Mail, Tel & Native Game Schemes
            if (TournyxConfig.isExternalNativeUri(uri)) {
              await GameLauncherService.instance.openExternalUri(uri);
              return NavigationDecision.prevent;
            }

            // 3. Biometric Vault Lock Guard on Withdraw Page
            if (uri.host.toLowerCase().contains('tournyx.in') &&
                uri.path.toLowerCase().contains('withdraw')) {
              final unlocked = await BiometricAuthService.instance.authenticateForVault(
                reason: 'Verify identity to access Tournyx Winnings Vault',
              );
              if (!unlocked) {
                ConnectivityEngine.instance.showObsidianToast(
                  'Vault authentication cancelled.',
                  isWarning: true,
                  dedupeKey: 'bio_cancel',
                );
                return NavigationDecision.prevent;
              }
            }

            // 4. Strict Domain Allowlist (Open external social/YouTube links in native OS browser/app)
            if (!TournyxConfig.isHostAllowedInApp(uri)) {
              await GameLauncherService.instance.openExternalUri(uri);
              return NavigationDecision.prevent;
            }

            return NavigationDecision.navigate;
          },
        ),
      );

    // Allow autoplay audio for Clan Voice & Watch-Party on Android
    final platformCtrl = controller.platform;
    if (platformCtrl is AndroidWebViewController) {
      platformCtrl.setMediaPlaybackRequiresUserGesture(false);
    }

    _controllers[index] = controller;
    if (!ConnectivityEngine.instance.isOffline) {
      controller.loadRequest(Uri.parse(targetUrl));
    }
    return controller;
  }

  void _selectTab(int index, {String? overrideUrl}) {
    if (index < 0 || index >= TournyxConfig.tabRoutes.length) return;
    if (_supportsEmbeddedWebView) {
      _ensureTabController(index, initialUrl: overrideUrl);
    } else if (overrideUrl != null && overrideUrl.isNotEmpty) {
      final uri = Uri.tryParse(overrideUrl);
      if (uri != null) {
        unawaited(GameLauncherService.instance.openExternalUri(uri));
      }
    }
    setState(() {
      _activeTab = index;
      _navVisible = true;
      // Keep the Arena Banner compact on Matches/Clans/Profile so content has maximum room
      if (index >= 2) _bannerCollapsed = true;
    });
  }

  void _openUrlInMatchingTab(String rawUrl) {
    final uri = Uri.tryParse(rawUrl);
    if (!_supportsEmbeddedWebView) {
      if (uri != null) {
        unawaited(GameLauncherService.instance.openExternalUri(uri));
      }
      return;
    }

    if (uri != null) {
      final resolved = DeepLinkService.instance.resolveUri(uri);
      if (resolved != null) {
        _selectTab(resolved.tabIndex, overrideUrl: resolved.webUrl);
        return;
      }
    }
    _ensureTabController(_activeTab, initialUrl: rawUrl);
    setState(() => _navVisible = true);
  }

  void _openOfflineVault() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => OfflineVaultScreen(
          onRetryOnline: () {
            Navigator.of(context).pop();
            if (ConnectivityEngine.instance.isOnline && _supportsEmbeddedWebView) {
              _tabFailedOffline[_activeTab] = false;
              _controllers[_activeTab]?.reload();
              setState(() {});
            }
          },
        ),
      ),
    );
  }

  Future<void> _openQrScanner() async {
    if (!_supportsCameraQrScanner) {
      ConnectivityEngine.instance.showObsidianToast(
        'Camera QR Scanner is available on Android, iOS & macOS.',
        isWarning: true,
        dedupeKey: 'qr_desktop_unsupported',
      );
      return;
    }

    final scanned = await Navigator.of(context).push<String>(
      MaterialPageRoute<String>(builder: (_) => const QrScannerScreen()),
    );
    if (!mounted || scanned == null || scanned.trim().isEmpty) return;

    final resolved = DeepLinkService.instance.resolveUri(
      Uri.tryParse(scanned.trim()) ?? Uri(),
    );
    if (resolved != null) {
      _selectTab(resolved.tabIndex, overrideUrl: resolved.webUrl);
      ConnectivityEngine.instance.showObsidianToast('Tournyx QR verified — opening!');
    } else {
      await Clipboard.setData(ClipboardData(text: scanned.trim()));
      ConnectivityEngine.instance.showObsidianToast(
        'QR code copied to clipboard.',
      );
    }
  }

  void _openQuickActionSheet() {
    TournyxQuickActionSheet.show(
      context,
      onOpenClansVoice: () => _selectTab(3),
      onHostEvent: () => _openUrlInMatchingTab('${TournyxConfig.webOrigin}/tournament.html?native=1'),
      onOpenQrScanner: _openQrScanner,
      onOpenOfflineVault: _openOfflineVault,
      onBuyPasses: () => _openUrlInMatchingTab('${TournyxConfig.webOrigin}/tickets.html?native=1'),
    );
  }

  /// Hardware Back-Gesture Orchestrator:
  /// 1. Closes open web modal/drawer via page back hook
  /// 2. Steps back in WebView history
  /// 3. Returns to Home tab from secondary tabs
  /// 4. Double-back confirmation guard on Home tab
  Future<void> _handleHardwareBack() async {
    final ctrl = _controllers[_activeTab];
    if (_supportsEmbeddedWebView && ctrl != null && _tabFailedOffline[_activeTab] != true) {
      try {
        final raw = await ctrl.runJavaScriptReturningResult('''
(function() {
  var hooks = ['__txHandleProfileBack','__txHandleMatchesBack','__txHandleExploreBack','__txHandleClansBack','__txHandleHomeBack'];
  for (var i = 0; i < hooks.length; i++) {
    if (typeof window[hooks[i]] === 'function') {
      if (window[hooks[i]]() === true) return 'handled';
    }
  }
  return 'none';
})()
''');
        if (raw.toString().contains('handled')) return;
      } catch (_) {}

      if (await ctrl.canGoBack()) {
        await ctrl.goBack();
        return;
      }
    }

    if (_activeTab != 0) {
      _selectTab(0);
      return;
    }

    final now = DateTime.now();
    if (_lastBackPressed == null ||
        now.difference(_lastBackPressed!) > const Duration(seconds: 2)) {
      _lastBackPressed = now;
      ConnectivityEngine.instance.showObsidianToast(
        'Press back again to exit Tournyx Esports',
        dedupeKey: 'exit_guard',
      );
      return;
    }

    await SystemNavigator.pop();
  }

  FloatingMatchPillData? _getNextLiveMatchPill() {
    final cached = OfflineVaultCache.instance.getCachedRegisteredMatches();
    if (cached.isEmpty) return null;

    for (final m in cached) {
      final status = (m['reg_status'] ?? m['status'] ?? '').toString().toLowerCase();
      if (status.contains('unjoined') || status.contains('cancelled') || status.contains('completed')) {
        continue;
      }
      final roomId = (m['room_id'] ?? m['roomId'] ?? '').toString().trim();
      final unlocked = roomId.isNotEmpty &&
          !['waiting', 'pending', 'null', 'undefined'].contains(roomId.toLowerCase());
      final slot = (m['slot_number'] ?? m['slotNumber'] ?? 1).toString().padLeft(2, '0');

      return FloatingMatchPillData(
        matchId: (m['match_id'] ?? m['matchId'] ?? '').toString(),
        title: (m['title'] ?? 'Registered Match').toString(),
        game: (m['game'] ?? 'Esports').toString(),
        slotLabel: 'SLOT #$slot',
        isRoomUnlocked: unlocked,
      );
    }
    return null;
  }

  Widget _buildWindowsDesktopHub(int tabIndex) {
    const labels = [
      'Home Feed',
      'Explore Cups',
      'My Matches',
      'Clans & Voice',
      'Scouting Dossier',
    ];
    final route = TournyxConfig.tabRoutes[tabIndex];

    return Column(
      children: [
        Container(
          margin: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: TournyxColors.surface1,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: TournyxColors.cyan.withAlpha(110)),
          ),
          child: Row(
            children: [
              const Icon(
                Icons.desktop_windows_rounded,
                color: TournyxColors.cyan,
                size: 28,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Tournyx Desktop • ${labels[tabIndex]}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    const Text(
                      'Launch live arena in your desktop browser or manage your Offline Match Vault below.',
                      style: TextStyle(
                        color: TournyxColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              ElevatedButton.icon(
                onPressed: () =>
                    GameLauncherService.instance.openExternalUri(Uri.parse(route)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: TournyxColors.violet,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.open_in_new_rounded, size: 16),
                label: const Text(
                  'Open Live Arena',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: OfflineVaultScreen(
            embedded: true,
            onRetryOnline: () =>
                GameLauncherService.instance.openExternalUri(Uri.parse(route)),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final activeProgress = _tabProgress[_activeTab] ?? 1.0;
    final isTabLoading = _supportsEmbeddedWebView &&
        activeProgress < 0.99 &&
        _tabFailedOffline[_activeTab] != true;
    final showBanner = _activeTab == 0 || _activeTab == 1;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (bool didPop, Object? result) {
        if (didPop) return;
        unawaited(_handleHardwareBack());
      },
      child: Scaffold(
        backgroundColor: TournyxColors.obsidian,
        body: SafeArea(
          bottom: false,
          child: AnimatedBuilder(
            animation: Listenable.merge([
              ConnectivityEngine.instance,
              VoiceScreenShareService.instance,
              OfflineVaultCache.instance,
              TournyxPerfController.instance,
            ]),
            builder: (context, _) {
              final nextMatch = _getNextLiveMatchPill();
              final activeVoice = VoiceScreenShareService.instance.livePillData;

              return Stack(
                children: [
                  Column(
                    children: [
                      // Ultra-Slim 2.5px Aurora Micro-Loader
                      TournyxTopMicroLoader(
                        progress: activeProgress,
                        visible: isTabLoading,
                      ),

                      // Zomato/Blinkit-Style Sparkling Promo Banner (Home & Explore)
                      if (showBanner)
                        AnimatedArenaBanner(
                          collapsed: _bannerCollapsed,
                          onNavigatePath: (path) =>
                              _openUrlInMatchingTab('${TournyxConfig.webOrigin}$path'),
                          onSearchTap: () => _selectTab(
                            1,
                            overrideUrl:
                                '${TournyxConfig.webOrigin}/explore.html?native=1&focus=search',
                          ),
                          onToggleCollapse: () =>
                              setState(() => _bannerCollapsed = !_bannerCollapsed),
                        ),

                      // Main 5-Tab Pre-Warmed WebView Pool (Auto-Falls Back to Offline Vault / Windows Hub)
                      Expanded(
                        child: IndexedStack(
                          index: _activeTab,
                          children: List.generate(TournyxConfig.tabRoutes.length, (i) {
                            if (!_supportsEmbeddedWebView) {
                              return _buildWindowsDesktopHub(i);
                            }

                            if (_tabFailedOffline[i] == true) {
                              return OfflineVaultScreen(
                                embedded: true,
                                onRetryOnline: () {
                                  if (ConnectivityEngine.instance.isOffline) {
                                    ConnectivityEngine.instance.showObsidianToast(
                                      'Still offline — your cached matches & IDs remain ready.',
                                      isWarning: true,
                                      dedupeKey: 'retry_still_offline',
                                    );
                                    return;
                                  }
                                  _tabFailedOffline[i] = false;
                                  _ensureTabController(i).loadRequest(
                                    Uri.parse(TournyxConfig.tabRoutes[i]),
                                  );
                                  setState(() {});
                                },
                              );
                            }

                            final ctrl = _controllers[i];
                            if (ctrl == null) {
                              return const ColoredBox(color: TournyxColors.obsidian);
                            }
                            return WebViewWidget(controller: ctrl);
                          }),
                        ),
                      ),
                    ],
                  ),

                  // Minute Non-Blocking Crest Sync Pill (Top-Center During Initial Load)
                  Positioned(
                    top: showBanner ? 12 : 10,
                    left: 0,
                    right: 0,
                    child: Center(
                      child: TournyxCrestPulseBadge(
                        visible: isTabLoading && activeProgress < 0.78,
                        label: 'Loading Arena',
                      ),
                    ),
                  ),

                  // Bottom Floating Stack: Live Voice / Match Pill + Platform-Adaptive Liquid Glass Dock
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 0,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        FloatingLivePill(
                          activeVoice: activeVoice,
                          upcomingMatch: nextMatch,
                          onOpenVoice: () => _selectTab(3),
                          onToggleMute: () {
                            VoiceScreenShareService.instance.toggleMute();
                            _controllers[3]?.runJavaScript(
                              'if(window.TournyxVoice && window.TournyxVoice.toggleMute){window.TournyxVoice.toggleMute();}',
                            );
                          },
                          onLeaveVoice: () async {
                            await VoiceScreenShareService.instance.leaveVoiceRoom();
                            _controllers[3]?.runJavaScript(
                              'if(window.TournyxVoice && window.TournyxVoice.leave){window.TournyxVoice.leave();}',
                            );
                          },
                          onOpenMatch: (matchId) => _selectTab(
                            2,
                            overrideUrl:
                                '${TournyxConfig.webOrigin}/matches.html?native=1${matchId.isNotEmpty ? '&focus=$matchId' : ''}',
                          ),
                        ),
                        AdaptiveLiquidBottomNav(
                          activeTabIndex: _activeTab,
                          visible: _navVisible,
                          hasLiveRoomBadge: nextMatch?.isRoomUnlocked == true,
                          onTabSelected: (idx) => _selectTab(idx),
                          onCenterActionTap: _openQuickActionSheet,
                        ),
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
