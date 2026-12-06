#!/usr/bin/env bash
set -euo pipefail

# R.E.A.R. (Master Parking) v1.5.0 â€” macOS Xcode IPA Export Script
# Usage:
#   TEAM_ID=YOUR_APPLE_TEAM_ID ./build_ipa.sh [ad-hoc|app-store|development]
# Or without TEAM_ID to build an unsigned .xcarchive / Simulator build:
#   ./build_ipa.sh unsigned

MODE="${1:-ad-hoc}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJ="$SCRIPT_DIR/REARMasterParking.xcodeproj"
SCHEME="REARMasterParking"
OUT_DIR="$SCRIPT_DIR/build_out"
ARCHIVE_PATH="$OUT_DIR/REARMasterParking.xcarchive"
EXPORT_DIR="$OUT_DIR/ipa"

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

if [[ "$MODE" == "unsigned" ]]; then
  echo "[1/2] Building unsigned Release .app for arm64 iOS..."
  xcodebuild \
    -project "$PROJ" \
    -scheme "$SCHEME" \
    -configuration Release \
    -sdk iphoneos \
    -derivedDataPath "$OUT_DIR/DerivedData" \
    CODE_SIGNING_ALLOWED=NO \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY="" \
    build

  echo "[2/2] Packaging unsigned Payload IPA (for AltStore / Sideloadly / macOS resigning)..."
  mkdir -p "$OUT_DIR/Payload"
  cp -R "$OUT_DIR/DerivedData/Build/Products/Release-iphoneos/REARMasterParking.app" "$OUT_DIR/Payload/"
  (cd "$OUT_DIR" && zip -qr "REAR-MasterParking-v1.5-unsigned.ipa" Payload)
  echo "SUCCESS: $OUT_DIR/REAR-MasterParking-v1.5-unsigned.ipa"
  exit 0
fi

if [[ -z "${TEAM_ID:-}" ]]; then
  echo "ERROR: Set TEAM_ID=<Your 10-character Apple Developer Team ID> (or run './build_ipa.sh unsigned')."
  exit 1
fi

echo "[1/2] Archiving R.E.A.R. v1.5.0 for iOS (Team: $TEAM_ID)..."
xcodebuild archive \
  -project "$PROJ" \
  -scheme "$SCHEME" \
  -configuration Release \
  -archivePath "$ARCHIVE_PATH" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM_ID"

TMP_PLIST="$OUT_DIR/ExportOptions.resolved.plist"
sed "s|<string>ad-hoc</string>|<string>${MODE}</string>|" "$SCRIPT_DIR/ExportOptions.plist" > "$TMP_PLIST"

echo "[2/2] Exporting signed IPA ($MODE)..."
xcodebuild -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_DIR" \
  -exportOptionsPlist "$TMP_PLIST" \
  -allowProvisioningUpdates

echo "SUCCESS: Signed IPA exported to $EXPORT_DIR"
ls -lh "$EXPORT_DIR"
