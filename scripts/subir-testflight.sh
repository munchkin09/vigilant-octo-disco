#!/usr/bin/env bash
# Compila la app de iOS, la firma y la sube a TestFlight. Lo ejecuta .github/workflows/movil.yml en macOS.
set -euo pipefail

for name in APP_URL NUMERO_BUILD GOOGLE_SERVICE_INFO_PLIST IOS_CERT_P12_BASE64 IOS_CERT_PASSWORD \
	IOS_PROFILE_BASE64 ASC_KEY_P8 ASC_KEY_ID ASC_ISSUER_ID; do
	[ -n "${!name:-}" ] || { echo "Falta $name" >&2; exit 1; }
done

work="$(mktemp -d)"
keychain="$work/firma.keychain-db"
trap 'security delete-keychain "$keychain" 2>/dev/null || true; rm -rf "$work"' EXIT

printf '%s' "$GOOGLE_SERVICE_INFO_PLIST" > ios/App/App/GoogleService-Info.plist
npx cap sync ios

# Certificado, en un llavero de usar y tirar
printf '%s' "$IOS_CERT_P12_BASE64" | base64 -D > "$work/cert.p12"
password="$(uuidgen)"
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$work/cert.p12" -k "$keychain" -P "$IOS_CERT_PASSWORD" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain" > /dev/null
security list-keychains -d user -s "$keychain" login.keychain-db

# Perfil: de él salen el equipo y el nombre, para no repetirlos en más secretos
printf '%s' "$IOS_PROFILE_BASE64" | base64 -D > "$work/perfil.mobileprovision"
security cms -D -i "$work/perfil.mobileprovision" > "$work/perfil.plist"
read_profile() { /usr/libexec/PlistBuddy -c "Print :$1" "$work/perfil.plist"; }
uuid="$(read_profile UUID)"
profile="$(read_profile Name)"
team="$(read_profile TeamIdentifier:0)"
bundle=dev.munchkin09.planificador
[ "$(read_profile Entitlements:application-identifier)" = "$team.$bundle" ] ||
	{ echo "El perfil no es de $bundle" >&2; exit 1; }
[ "$(read_profile Entitlements:aps-environment)" = production ] ||
	{ echo 'El perfil no incluye Push Notifications de producción' >&2; exit 1; }
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
cp "$work/perfil.mobileprovision" "$profiles/$uuid.mobileprovision"

printf '%s' "$ASC_KEY_P8" > "$work/asc.p8"
cat > "$work/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>signingStyle</key><string>manual</string>
<key>teamID</key><string>$team</string>
<key>provisioningProfiles</key><dict><key>$bundle</key><string>$uuid</string></dict>
</dict></plist>
PLIST

xcodebuild archive -quiet -project ios/App/App.xcodeproj -scheme App -configuration Release \
	-destination 'generic/platform=iOS' -archivePath "$work/App.xcarchive" \
	FIRMA_EQUIPO="$team" FIRMA_PERFIL="$profile" CURRENT_PROJECT_VERSION="$NUMERO_BUILD"
xcodebuild -exportArchive -archivePath "$work/App.xcarchive" -exportPath "$work/salida" \
	-exportOptionsPlist "$work/export.plist" \
	-authenticationKeyPath "$work/asc.p8" -authenticationKeyID "$ASC_KEY_ID" \
	-authenticationKeyIssuerID "$ASC_ISSUER_ID"
