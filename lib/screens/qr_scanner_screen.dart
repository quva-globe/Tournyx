import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../core/theme/tournyx_theme.dart';

class QrScannerScreen extends StatefulWidget {
  const QrScannerScreen({super.key});

  @override
  State<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends State<QrScannerScreen> {
  final MobileScannerController _scannerCtrl = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    facing: CameraFacing.back,
  );

  bool _captured = false;
  bool _torchOn = false;

  @override
  void dispose() {
    _scannerCtrl.dispose();
    super.dispose();
  }

  void _onDetect(BarcodeCapture capture) {
    if (_captured) return;
    for (final barcode in capture.barcodes) {
      final raw = barcode.rawValue?.trim();
      if (raw != null && raw.isNotEmpty) {
        _captured = true;
        HapticFeedback.heavyImpact();
        Navigator.of(context).pop(raw);
        return;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: TournyxColors.obsidian,
      appBar: AppBar(
        title: const Text(
          'Scan Tournyx QR',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
        ),
        backgroundColor: TournyxColors.surface1,
        actions: [
          IconButton(
            tooltip: 'Toggle Flash',
            onPressed: () async {
              HapticFeedback.selectionClick();
              await _scannerCtrl.toggleTorch();
              if (mounted) setState(() => _torchOn = !_torchOn);
            },
            icon: Icon(
              _torchOn ? Icons.flash_on_rounded : Icons.flash_off_rounded,
              color: _torchOn ? TournyxColors.goldBright : Colors.white,
            ),
          ),
          IconButton(
            tooltip: 'Flip Camera',
            onPressed: () {
              HapticFeedback.selectionClick();
              _scannerCtrl.switchCamera();
            },
            icon: const Icon(Icons.cameraswitch_rounded, color: TournyxColors.cyan),
          ),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          MobileScanner(
            controller: _scannerCtrl,
            onDetect: _onDetect,
          ),

          // Viewfinder Frame Overlay
          Center(
            child: Container(
              width: 248,
              height: 248,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(26),
                border: Border.all(
                  color: TournyxColors.cyan,
                  width: 2.5,
                ),
                boxShadow: [
                  BoxShadow(
                    color: TournyxColors.violet.withAlpha(90),
                    blurRadius: 28,
                    spreadRadius: 2,
                  ),
                ],
              ),
            ),
          ),

          // Instruction Pill
          Positioned(
            left: 24,
            right: 24,
            bottom: 44,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: const Color(0xEB0C0E18),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: TournyxColors.cyan.withAlpha(110)),
              ),
              child: const Text(
                'Point at any Tournyx Scouting Dossier, Tournament Poster, or Entry Pass QR Code',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
