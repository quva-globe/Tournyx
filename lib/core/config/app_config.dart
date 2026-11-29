class TournyxConfig {
  TournyxConfig._();

  static const String appName = 'Tournyx Esports';
  static const String appVersion = '10.0.0';
  static const int buildNumber = 100;
  static const String packageId = 'com.tournyx.esports';

  // Primary Web Origin & Deep-Link Scheme
  static const String webOrigin = 'https://tournyx.in';
  static const String appScheme = 'tournyx';

  // Cloud Public Endpoint (Zero Private Secrets in Client)
  static const String cloudUrl = 'https://zuatrwfrejnwfnldqqgy.supabase.co';
  static const String cloudPublicKey =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g';

  // OneSignal Push App ID
  static const String oneSignalAppId = '15a8e2b2-240c-4547-929e-797d7170e988';

  // Welcome Dispatcher Edge Function
  static const String welcomeDispatcherFn = 'tournyx-welcome-dispatcher';

  // Native Asset Path (New Metallic Dragon + TX Logo)
  static const String logoAssetPath = 'assets/images/tx_logo.png';

  // 5 Primary Shell Tabs (Loaded with ?native=1 so web bottom nav auto-hides!)
  static const List<String> tabRoutes = [
    '$webOrigin/index.html?native=1',
    '$webOrigin/explore.html?native=1',
    '$webOrigin/matches.html?native=1',
    '$webOrigin/clans.html?native=1',
    '$webOrigin/profile.html?native=1',
  ];

  // Strict Domain Allowlist Inside In-App WebView (Blocks Phishing / Untrusted Redirects)
  static const List<String> allowedInAppHosts = [
    'tournyx.in',
    'www.tournyx.in',
    'api.razorpay.com',
    'checkout.razorpay.com',
    'accounts.google.com',
    'discord.com',
    'zuatrwfrejnwfnldqqgy.supabase.co',
  ];

  // External Native Schemes Handed Off Directly to OS (UPI, WhatsApp, Games)
  static const List<String> externalNativeSchemes = [
    'upi',
    'tez',
    'phonepe',
    'paytmmp',
    'bhim',
    'whatsapp',
    'intent',
    'freefiremax',
    'freefireth',
    'pubg',
    'cod',
    'mailto',
    'tel',
  ];

  // Rotating Search Hints for Zomato/Blinkit-Style Arena Banner
  static const List<String> rotatingSearchHints = [
    'Search "Free Fire MAX" cups...',
    'Search "BGMI Daily Scrims"...',
    'Search "CODM Ranked" lobbies...',
    'Search "₹0 Entry" tournaments...',
    'Search "Vellore / Chennai" cups...',
  ];

  // Android Direct Package IDs for 1-Tap Game Launch
  static const Map<String, String> androidGamePackages = {
    'freefiremax': 'com.dts.freefiremax',
    'freefire': 'com.dts.freefireth',
    'bgmi': 'com.pubg.imobile',
    'codm': 'com.activision.callofduty.shooter',
    'clashroyale': 'com.supercell.clashroyale',
  };

  static bool isHostAllowedInApp(Uri uri) {
    final host = uri.host.toLowerCase();
    return allowedInAppHosts.any(
      (allowed) => host == allowed || host.endsWith('.$allowed'),
    );
  }

  static bool isExternalNativeUri(Uri uri) {
    final scheme = uri.scheme.toLowerCase();
    if (externalNativeSchemes.contains(scheme)) return true;
    final host = uri.host.toLowerCase();
    if (host == 'wa.me' || host.contains('whatsapp.com')) return true;
    return false;
  }
}
