# R.E.A.R. (Master Parking) v1.5.0 — iOS Export Guide

This folder is a complete, self-contained **Xcode 15 / 16 Swift project** (`com.masterparking.rear`, iOS 15.0+, iPhone & iPad) bundling the full offline 3D WebGL PBR game, all 10 smooth sculpted vehicles, 10 parking venues, Settings, Home/Pause Menu, Google Play / Email login, and 3-track stereo MP3 soundtrack inside `REARMasterParking/www/`.

## Why `.ipa` Cannot Be Compiled Directly on Windows
Apple requires macOS + Xcode (Apple's proprietary iOS SDK, `arm64-apple-ios` toolchain, and Apple Developer signing certificates) to compile native Mach-O binaries and produce an `.ipa`. Everything else — native Swift `WKWebView` + `WKURLSchemeHandler` (HTTP 206 Byte-Range audio streaming), opaque 1024×1024 App Store icon, LaunchScreen storyboard, Info.plist, shared Xcode scheme, and all offline game assets — is already prepared and ready to build.

---

## Option A — Build & Install on iPhone/iPad with Xcode (macOS)
1. Copy `REAR-MasterParking-iOS-v1.5-XcodeProject.zip` (or the `iOSBuild/` folder) to a Mac with Xcode 15+.
2. Double-click `REARMasterParking.xcodeproj`.
3. Select the **REARMasterParking** target → **Signing & Capabilities** → choose your Apple ID / Team.
4. Connect your iPhone/iPad and click **Run (▶)**, or go to **Product → Archive → Distribute App** to export a signed `.ipa` for TestFlight, App Store, or Ad-Hoc install.

## Option B — One-Command CLI Export on macOS / CI (GitHub Actions, Codemagic, Xcode Cloud)
```bash
chmod +x build_ipa.sh
# Signed IPA (ad-hoc, app-store, or development):
TEAM_ID=YOUR_TEAM_ID ./build_ipa.sh ad-hoc

# Or unsigned IPA (for Sideloadly / AltStore / CI re-signing):
./build_ipa.sh unsigned
```

## Option C — Play Immediately on iPhone / iPad Without a Mac (iOS Safari PWA)
While the local server is running on your Wi-Fi (`http://192.168.1.41:8088/Demo/index.html`):
1. Open the URL in **Safari** on your iPhone or iPad.
2. Tap **Share (↑)** → **Add to Home Screen** → **Add**.
3. Launch **R.E.A.R.** from your Home Screen for full-screen app-icon gameplay (auto Portrait & Landscape).
