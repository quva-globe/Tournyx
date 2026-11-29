-keep class com.tournyx.esports.** { *; }
-keep class io.flutter.** { *; }
-keep class com.onesignal.** { *; }

# Official Flutter R8 rules when Play Core deferred components are unused
-dontwarn com.google.android.play.core.**
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-dontwarn org.codehaus.mojo.animal_sniffer.**
