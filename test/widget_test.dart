import 'package:flutter_test/flutter_test.dart';
import 'package:tournyx_esports/core/config/app_config.dart';

void main() {
  test('TournyxConfig allows official domain and blocks untrusted hosts', () {
    expect(TournyxConfig.isHostAllowedInApp(Uri.parse('https://tournyx.in/explore')), isTrue);
    expect(TournyxConfig.isHostAllowedInApp(Uri.parse('https://evil.example.com')), isFalse);
  });
}
