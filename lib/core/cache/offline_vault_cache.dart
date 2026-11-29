import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:hive_flutter/hive_flutter.dart';

typedef VaultRecord = Map<String, dynamic>;

class OfflineVaultCache extends ChangeNotifier {
  OfflineVaultCache._();
  static final OfflineVaultCache instance = OfflineVaultCache._();

  static const String _vaultBoxName = 'tournyx_offline_vault_v10';
  static const String _queueBoxName = 'tournyx_offline_queue_v10';

  Box<String>? _vaultBox;
  Box<String>? _queueBox;
  int _sessionBytesTransferred = 0;

  double get sessionDataMb => _sessionBytesTransferred / (1024 * 1024);

  Future<void> init() async {
    _vaultBox = await Hive.openBox<String>(_vaultBoxName);
    _queueBox = await Hive.openBox<String>(_queueBoxName);
  }

  void trackDataBytes(int bytes) {
    if (bytes <= 0) return;
    _sessionBytesTransferred += bytes;
    notifyListeners();
  }

  Future<void> saveRegisteredMatches(List<VaultRecord> matches) async {
    final payload = jsonEncode({
      'updated_at': DateTime.now().toIso8601String(),
      'matches': matches,
    });
    await _vaultBox?.put('registered_matches', payload);
    trackDataBytes(payload.length);
    notifyListeners();
  }

  List<VaultRecord> getCachedRegisteredMatches() {
    final raw = _vaultBox?.get('registered_matches');
    if (raw == null || raw.isEmpty) return <VaultRecord>[];
    try {
      final decoded = jsonDecode(raw) as VaultRecord;
      final list = decoded['matches'];
      if (list is List) {
        return list
            .whereType()
            .map((m) => VaultRecord.from(m))
            .toList();
      }
    } catch (_) {}
    return <VaultRecord>[];
  }

  String? getMatchesLastSyncLabel() {
    final raw = _vaultBox?.get('registered_matches');
    if (raw == null) return null;
    try {
      final decoded = jsonDecode(raw) as VaultRecord;
      final ts = DateTime.tryParse(decoded['updated_at']?.toString() ?? '');
      if (ts == null) return null;
      final diff = DateTime.now().difference(ts);
      if (diff.inMinutes < 1) return 'Just now';
      if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
      if (diff.inHours < 24) return '${diff.inHours}h ago';
      return '${diff.inDays}d ago';
    } catch (_) {
      return null;
    }
  }

  Future<void> saveUserProfile(VaultRecord profile) async {
    final clean = VaultRecord.from(profile)
      ..remove('password')
      ..remove('password_hash')
      ..remove('phone_otp_hash')
      ..remove('email_reset_otp_hash');
    final payload = jsonEncode(clean);
    await _vaultBox?.put('user_profile', payload);
    trackDataBytes(payload.length);
    notifyListeners();
  }

  VaultRecord? getCachedUserProfile() {
    final raw = _vaultBox?.get('user_profile');
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map) return VaultRecord.from(decoded);
    } catch (_) {}
    return null;
  }

  Future<void> savePromoBanners(List<VaultRecord> banners) async {
    final payload = jsonEncode(banners);
    await _vaultBox?.put('promo_banners', payload);
    trackDataBytes(payload.length);
    notifyListeners();
  }

  List<VaultRecord> getCachedPromoBanners() {
    final raw = _vaultBox?.get('promo_banners');
    if (raw == null || raw.isEmpty) return <VaultRecord>[];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded
            .whereType()
            .map((e) => VaultRecord.from(e))
            .toList();
      }
    } catch (_) {}
    return <VaultRecord>[];
  }

  Future<void> enqueueOfflineAction(String type, VaultRecord data) async {
    final id = 'act_${DateTime.now().millisecondsSinceEpoch}';
    await _queueBox?.put(
      id,
      jsonEncode({
        'id': id,
        'type': type,
        'data': data,
        'created_at': DateTime.now().toIso8601String(),
      }),
    );
    notifyListeners();
  }

  List<VaultRecord> getPendingOfflineActions() {
    if (_queueBox == null) return <VaultRecord>[];
    final out = <VaultRecord>[];
    for (final raw in _queueBox!.values) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map) out.add(VaultRecord.from(decoded));
      } catch (_) {}
    }
    return out;
  }

  Future<void> removeOfflineAction(String id) async {
    await _queueBox?.delete(id);
    notifyListeners();
  }

  int estimateVaultSizeKb() {
    int bytes = 0;
    for (final v in _vaultBox?.values ?? const <String>[]) {
      bytes += v.length;
    }
    for (final v in _queueBox?.values ?? const <String>[]) {
      bytes += v.length;
    }
    return (bytes / 1024).ceil();
  }

  Future<void> clearNonEssentialCache() async {
    await _vaultBox?.delete('promo_banners');
    _sessionBytesTransferred = 0;
    notifyListeners();
  }

  Future<void> clearPrivateVaultOnLogout() async {
    await _vaultBox?.delete('registered_matches');
    await _vaultBox?.delete('user_profile');
    await _queueBox?.clear();
    notifyListeners();
  }
}
