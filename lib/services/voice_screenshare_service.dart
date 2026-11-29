import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/network/connectivity_engine.dart';
import '../widgets/floating_live_pill.dart';

class VoiceScreenShareService extends ChangeNotifier {
  VoiceScreenShareService._();
  static final VoiceScreenShareService instance = VoiceScreenShareService._();

  static const MethodChannel _mediaChannel =
      MethodChannel('com.tournyx.esports/media_service');

  bool _inVoiceRoom = false;
  String _roomId = '';
  String _roomName = '';
  int _memberCount = 1;
  bool _isMuted = false;
  bool _isDeafened = false;
  bool _isScreenSharing = false;
  bool _privacyShieldAutoActive = false;

  bool get inVoiceRoom => _inVoiceRoom;
  String get roomId => _roomId;
  String get roomName => _roomName;
  int get memberCount => _memberCount;
  bool get isMuted => _isMuted;
  bool get isDeafened => _isDeafened;
  bool get isScreenSharing => _isScreenSharing;
  bool get isPrivacyShieldForced => _privacyShieldAutoActive;

  /// Exposed directly to FloatingLivePill above the bottom navigation bar
  FloatingVoicePillData? get livePillData {
    if (!_inVoiceRoom) return null;
    return FloatingVoicePillData(
      roomName: _roomName.isNotEmpty ? _roomName : 'Squad Voice Room',
      memberCount: _memberCount,
      isMuted: _isMuted,
      isScreenSharing: _isScreenSharing,
      pingMs: ConnectivityEngine.instance.lastPingMs,
    );
  }

  /// Store-compliant WebRTC QoS & adaptive ceiling payload passed to the web Voice Bar.
  /// Prioritizes Opus voice (28kbps DTX+FEC) and caps video bitrate so BGMI/FF MAX ping never spikes.
  Map<String, dynamic> getWebRtcQoSConfig() {
    final net = ConnectivityEngine.instance;
    return {
      'dscp': true,
      'audio': {
        'priority': 'high',
        'codec': 'opus',
        'maxBitrateKbps': net.effectiveLowData ? 20 : 32,
        'dtx': true,
        'fec': true,
        'echoCancellation': true,
        'noiseSuppression': true,
        'autoGainControl': true,
      },
      'screenShare': {
        'priority': 'low',
        'maxBitrateKbps': net.recommendedScreenShareKbps,
        'maxFps': net.recommendedScreenShareFps,
        'maxWidth': net.effectiveLowData ? 640 : 1280,
        'degradationPreference': 'maintain-framerate',
      },
    };
  }

  /// Join a Clan Voice Room: requests Mic permission, starts Android Low-Latency Foreground Service
  Future<bool> joinVoiceRoom({
    required String roomId,
    required String roomName,
    int memberCount = 1,
  }) async {
    final micStatus = await Permission.microphone.request();
    if (!micStatus.isGranted) {
      ConnectivityEngine.instance.showObsidianToast(
        'Microphone permission is required for Clan Voice Room.',
        isWarning: true,
        dedupeKey: 'mic_denied',
      );
      return false;
    }

    _inVoiceRoom = true;
    _roomId = roomId;
    _roomName = roomName.trim().isEmpty ? 'Squad Voice' : roomName.trim();
    _memberCount = memberCount < 1 ? 1 : memberCount;
    _isMuted = false;

    if (!kIsWeb && Platform.isAndroid) {
      try {
        await _mediaChannel.invokeMethod('startVoiceService', {
          'roomName': _roomName,
          'enableLowLatencyWifi': true,
        });
      } catch (_) {}
    }

    try {
      await WakelockPlus.enable();
    } catch (_) {}

    notifyListeners();
    ConnectivityEngine.instance.showObsidianToast(
      'Connected to $_roomName • Low-Latency QoS Audio Active',
      dedupeKey: 'voice_join',
    );
    return true;
  }

  /// Sync live voice room metadata pushed from web tournyx-voice.js
  void syncStateFromWeb({
    required bool connected,
    String? roomId,
    String? roomName,
    int? memberCount,
    bool? muted,
    bool? sharing,
  }) {
    final wasSharing = _isScreenSharing;
    _inVoiceRoom = connected;
    if (roomId != null) _roomId = roomId;
    if (roomName != null && roomName.isNotEmpty) _roomName = roomName;
    if (memberCount != null && memberCount > 0) _memberCount = memberCount;
    if (muted != null) _isMuted = muted;
    if (sharing != null) _isScreenSharing = sharing;

    if (!connected) {
      unawaited(leaveVoiceRoom(silent: true));
      return;
    }

    if (!wasSharing && _isScreenSharing) {
      _privacyShieldAutoActive = true;
    } else if (wasSharing && !_isScreenSharing) {
      _privacyShieldAutoActive = false;
    }

    notifyListeners();
  }

  void toggleMute() {
    if (!_inVoiceRoom) return;
    _isMuted = !_isMuted;
    HapticFeedback.selectionClick();
    notifyListeners();
  }

  void toggleDeafen() {
    if (!_inVoiceRoom) return;
    _isDeafened = !_isDeafened;
    if (_isDeafened) _isMuted = true;
    HapticFeedback.selectionClick();
    notifyListeners();
  }

  /// Start Screen Share with Adaptive Bitrate Cap + Auto Privacy Shield Blur
  Future<bool> startScreenShare() async {
    final net = ConnectivityEngine.instance;
    if (net.isOffline) {
      net.showObsidianToast(
        'Cannot start Screen Share while offline.',
        isError: true,
        dedupeKey: 'share_offline',
      );
      return false;
    }

    if (!kIsWeb && Platform.isAndroid) {
      try {
        await _mediaChannel.invokeMethod('startScreenShareService', {
          'roomName': _roomName.isNotEmpty ? _roomName : 'Tournyx Squad',
          'maxBitrateKbps': net.recommendedScreenShareKbps,
        });
      } catch (_) {}
    }

    _isScreenSharing = true;
    _privacyShieldAutoActive = true;
    notifyListeners();

    net.showObsidianToast(
      'Screen Share Live (${net.recommendedScreenShareKbps} kbps cap) • Privacy Shield ON',
      dedupeKey: 'share_on',
    );
    return true;
  }

  Future<void> stopScreenShare({bool silent = false}) async {
    if (!_isScreenSharing) return;
    _isScreenSharing = false;
    _privacyShieldAutoActive = false;

    if (!kIsWeb && Platform.isAndroid) {
      try {
        await _mediaChannel.invokeMethod('stopScreenShareService');
      } catch (_) {}
    }

    notifyListeners();
    if (!silent) {
      ConnectivityEngine.instance.showObsidianToast(
        'Screen Share Stopped',
        dedupeKey: 'share_off',
      );
    }
  }

  Future<void> leaveVoiceRoom({bool silent = false}) async {
    final wasActive = _inVoiceRoom || _isScreenSharing;
    _inVoiceRoom = false;
    _isScreenSharing = false;
    _privacyShieldAutoActive = false;
    _isMuted = false;
    _isDeafened = false;
    _roomId = '';
    _roomName = '';

    if (!kIsWeb && Platform.isAndroid) {
      try {
        await _mediaChannel.invokeMethod('stopAllMediaServices');
      } catch (_) {}
    }

    try {
      await WakelockPlus.disable();
    } catch (_) {}

    notifyListeners();
    if (wasActive && !silent) {
      ConnectivityEngine.instance.showObsidianToast(
        'Left Clan Voice Room',
        dedupeKey: 'voice_leave',
      );
    }
  }
}
