import 'dart:async';
import 'package:app_links/app_links.dart';

import '../core/config/app_config.dart';

class ResolvedDeepLink {
  final int tabIndex;
  final String webUrl;
  final String? referralCode;

  const ResolvedDeepLink({
    required this.tabIndex,
    required this.webUrl,
    this.referralCode,
  });
}

class DeepLinkService {
  DeepLinkService._();
  static final DeepLinkService instance = DeepLinkService._();

  final AppLinks _appLinks = AppLinks();
  StreamSubscription<Uri>? _sub;
  void Function(ResolvedDeepLink resolved)? _onResolved;
  String? _capturedReferralCode;

  String? get capturedReferralCode => _capturedReferralCode;

  Future<void> init({
    required void Function(ResolvedDeepLink resolved) onRouteResolved,
  }) async {
    _onResolved = onRouteResolved;

    // 1. Cold-Start Deep Link
    try {
      final initialUri = await _appLinks.getInitialLink();
      if (initialUri != null) {
        _handleIncomingUri(initialUri);
      }
    } catch (_) {}

    // 2. Warm/Background Incoming Deep Links
    await _sub?.cancel();
    _sub = _appLinks.uriLinkStream.listen(
      _handleIncomingUri,
      onError: (_) {},
    );
  }

  void handleRawLinkString(String raw) {
    final uri = Uri.tryParse(raw.trim());
    if (uri != null) {
      _handleIncomingUri(uri);
    }
  }

  void _handleIncomingUri(Uri uri) {
    final resolved = resolveUri(uri);
    if (resolved == null) return;
    if (resolved.referralCode != null && resolved.referralCode!.isNotEmpty) {
      _capturedReferralCode = resolved.referralCode;
    }
    _onResolved?.call(resolved);
  }

  /// Strict Allowlist Route Resolver (Blocks Untrusted External Hosts)
  ResolvedDeepLink? resolveUri(Uri uri) {
    final scheme = uri.scheme.toLowerCase();
    final isCustomScheme = scheme == TournyxConfig.appScheme;
    final isOfficialWeb = (scheme == 'https' || scheme == 'http') &&
        (uri.host.toLowerCase() == 'tournyx.in' ||
            uri.host.toLowerCase() == 'www.tournyx.in');

    if (!isCustomScheme && !isOfficialWeb) return null;

    // Normalize route segment (e.g., tournyx://matches -> matches, https://tournyx.in/explore.html -> explore)
    String route = isCustomScheme
        ? uri.host.toLowerCase()
        : (uri.pathSegments.isNotEmpty ? uri.pathSegments.first.toLowerCase() : 'index');
    route = route.replaceAll('.html', '').trim();
    if (route.isEmpty) route = 'index';

    final query = Map<String, String>.from(uri.queryParameters);
    query['native'] = '1';
    final refCode = query['ref']?.trim();

    int tabIndex = 0;
    String targetPage = 'index.html';

    switch (route) {
      case 'explore':
      case 'tournaments':
      case 'scrims':
      case 'brackets':
        tabIndex = 1;
        targetPage = 'explore.html';
        break;
      case 'matches':
      case 'rooms':
      case 'vault':
        tabIndex = 2;
        targetPage = 'matches.html';
        break;
      case 'clans':
      case 'voice':
      case 'servers':
      case 'discord':
        tabIndex = 3;
        targetPage = 'clans.html';
        break;
      case 'profile':
      case 'dossier':
        tabIndex = 4;
        targetPage = 'profile.html';
        break;
      case 'tickets':
        tabIndex = 4;
        targetPage = 'tickets.html';
        break;
      case 'withdraw':
        tabIndex = 4;
        targetPage = 'withdraw.html';
        break;
      case 'tournament':
      case 'host':
        tabIndex = 1;
        targetPage = 'tournament.html';
        break;
      case 'resolve':
        tabIndex = 4;
        targetPage = 'resolve.html';
        break;
      case 'login':
      case 'register':
        tabIndex = 4;
        targetPage = 'login.html';
        break;
      default:
        tabIndex = 0;
        targetPage = 'index.html';
        break;
    }

    final finalUri = Uri.parse('${TournyxConfig.webOrigin}/$targetPage')
        .replace(queryParameters: query);

    return ResolvedDeepLink(
      tabIndex: tabIndex,
      webUrl: finalUri.toString(),
      referralCode: refCode,
    );
  }

  Future<void> dispose() async {
    await _sub?.cancel();
    _sub = null;
  }
}
