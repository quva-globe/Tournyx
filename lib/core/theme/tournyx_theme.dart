import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';

enum PerfTier { ultra, balanced, lite }

class TournyxColors {
  TournyxColors._();

  static const Color obsidian = Color(0xFF050508);
  static const Color surface1 = Color(0xFF0C0E18);
  static const Color surface2 = Color(0xFF131628);
  static const Color glassBorder = Color(0x26FFFFFF);

  static const Color violet = Color(0xFF8B5CF6);
  static const Color cyan = Color(0xFF38BDF8);
  static const Color gold = Color(0xFFF59E0B);
  static const Color goldBright = Color(0xFFFBBF24);
  static const Color emerald = Color(0xFF10B981);
  static const Color crimson = Color(0xFFF43F5E);

  static const Color textPrimary = Color(0xFFF8FAFC);
  static const Color textSecondary = Color(0xFF94A3B8);

  static const LinearGradient primaryGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [violet, cyan],
  );

  static const LinearGradient chromeGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFFFFFFF), Color(0xFFC4B5FD), Color(0xFF38BDF8), Color(0xFFFFFFFF)],
  );
}

class TournyxPerfController extends ChangeNotifier {
  TournyxPerfController._();
  static final TournyxPerfController instance = TournyxPerfController._();

  static const String _boxName = 'tournyx_prefs';
  static const String _tierKey = 'perf_tier';
  static const String _lowDataKey = 'low_data_mode';

  PerfTier _tier = PerfTier.balanced;
  bool _lowDataMode = false;

  PerfTier get tier => _tier;
  bool get isLite => _tier == PerfTier.lite;
  bool get isUltra => _tier == PerfTier.ultra;
  bool get lowDataMode => _lowDataMode;

  String get tierName => _tier.name;
  double get glassBlurSigma => _tier == PerfTier.ultra ? 20.0 : (_tier == PerfTier.balanced ? 10.0 : 0.0);

  Future<void> init() async {
    final box = await Hive.openBox(_boxName);
    final saved = box.get(_tierKey) as String?;
    if (saved == 'ultra') {
      _tier = PerfTier.ultra;
    } else if (saved == 'lite') {
      _tier = PerfTier.lite;
    } else {
      _tier = PerfTier.balanced;
    }
    _lowDataMode = (box.get(_lowDataKey) as bool?) ?? false;
    notifyListeners();
  }

  Future<void> setTier(PerfTier next) async {
    if (_tier == next) return;
    _tier = next;
    final box = await Hive.openBox(_boxName);
    await box.put(_tierKey, next.name);
    notifyListeners();
  }

  Future<void> cycleTier() async {
    final next = _tier == PerfTier.ultra
        ? PerfTier.balanced
        : (_tier == PerfTier.balanced ? PerfTier.lite : PerfTier.ultra);
    await setTier(next);
  }

  Future<void> setLowDataMode(bool enabled) async {
    if (_lowDataMode == enabled) return;
    _lowDataMode = enabled;
    final box = await Hive.openBox(_boxName);
    await box.put(_lowDataKey, enabled);
    notifyListeners();
  }
}

class TournyxTheme {
  TournyxTheme._();

  static ThemeData buildDarkTheme() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: TournyxColors.obsidian,
      canvasColor: TournyxColors.obsidian,
      colorScheme: const ColorScheme.dark(
        primary: TournyxColors.violet,
        secondary: TournyxColors.cyan,
        tertiary: TournyxColors.gold,
        surface: TournyxColors.surface1,
        error: TournyxColors.crimson,
        onPrimary: Colors.white,
        onSecondary: TournyxColors.obsidian,
        onSurface: TournyxColors.textPrimary,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        foregroundColor: TournyxColors.textPrimary,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: const Color(0xFF161828),
        contentTextStyle: const TextStyle(
          color: TournyxColors.textPrimary,
          fontSize: 13,
          fontWeight: FontWeight.w600,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: Color(0x668B5CF6)),
        ),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }
}
