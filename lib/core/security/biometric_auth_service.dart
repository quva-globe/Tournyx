import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:local_auth/local_auth.dart';

class BiometricAuthService {
  BiometricAuthService._();
  static final BiometricAuthService instance = BiometricAuthService._();

  static const _secureStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  final LocalAuthentication _localAuth = LocalAuthentication();

  static const String _kBiometricEnabled = 'tx_biometric_vault_enabled';
  static const String _kSessionEmail = 'tx_secure_session_email';
  static const String _kWelcomeSentPrefix = 'tx_welcome_done_';

  /// Check if the phone supports Fingerprint, Face ID, or Device Passcode
  Future<bool> isBiometricSupported() async {
    try {
      final canCheck = await _localAuth.canCheckBiometrics;
      final isSupported = await _localAuth.isDeviceSupported();
      return canCheck || isSupported;
    } catch (_) {
      return false;
    }
  }

  Future<bool> isVaultLockEnabled() async {
    final val = await _secureStorage.read(key: _kBiometricEnabled);
    return val == 'true';
  }

  Future<void> setVaultLockEnabled(bool enabled) async {
    await _secureStorage.write(
      key: _kBiometricEnabled,
      value: enabled ? 'true' : 'false',
    );
  }

  /// Prompt Fingerprint / Face ID before Withdrawals or Sensitive Vault Actions
  Future<bool> authenticateForVault({
    String reason = 'Verify your identity to unlock Tournyx Vault',
  }) async {
    final lockOn = await isVaultLockEnabled();
    if (!lockOn) return true;

    try {
      final supported = await isBiometricSupported();
      if (!supported) return true;

      return await _localAuth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          stickyAuth: true,
          biometricOnly: false,
          useErrorDialogs: true,
        ),
      );
    } on PlatformException {
      return false;
    } catch (_) {
      return false;
    }
  }

  // Hardware-Encrypted Session Helpers
  Future<void> saveActiveSessionEmail(String email) async {
    final clean = email.trim().toLowerCase();
    if (clean.isEmpty) return;
    await _secureStorage.write(key: _kSessionEmail, value: clean);
  }

  Future<String?> getActiveSessionEmail() async {
    return _secureStorage.read(key: _kSessionEmail);
  }

  Future<void> clearActiveSession() async {
    await _secureStorage.delete(key: _kSessionEmail);
  }

  // Local Idempotency Cache for First-Time Welcome Greeting
  Future<bool> hasSentWelcomeLocally(String email) async {
    final clean = email.trim().toLowerCase();
    if (clean.isEmpty) return true;
    final val = await _secureStorage.read(key: '$_kWelcomeSentPrefix$clean');
    return val == 'true';
  }

  Future<void> markWelcomeSentLocally(String email) async {
    final clean = email.trim().toLowerCase();
    if (clean.isEmpty) return;
    await _secureStorage.write(key: '$_kWelcomeSentPrefix$clean', value: 'true');
  }
}
