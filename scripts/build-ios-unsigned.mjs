import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * İmzasız IPA üretir (sertifika/provisioning gerekmez).
 *
 *   node scripts/build-ios-unsigned.mjs
 *
 * Yalnızca macOS + Xcode ile çalışır: iOS uygulamaları Apple araç zinciri olmadan derlenemez.
 * Linux/Windows'ta bu betik derleme yapamaz; .github/workflows/apps.yml içindeki macOS işi
 * aynı adımları çalıştırıp imzasız IPA'yı artifact olarak üretir.
 *
 * Çıktı: artifacts/ipa/SerialAnime-unsigned.ipa
 * İmzasız IPA'yı cihaza kurmak için kendi sertifikanla yeniden imzalaman gerekir
 * (Sideloadly, AltStore, Xcode "Free provisioning" vb.).
 */

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const appDir = resolve(repo, "apps/mobile");
const iosDir = join(appDir, "ios/App");

if (process.platform !== "darwin") {
  console.error(
    [
      "[ipa] Bu betik yalnızca macOS üzerinde çalışır (xcodebuild gerekir).",
      "",
      "Seçenekler:",
      "  1) GitHub Actions → “Uygulamalar (APK + IPA)” iş akışını çalıştır; imzasız IPA artifact olarak iner.",
      "  2) Bir Mac'te: pnpm install && node scripts/build-ios-unsigned.mjs",
      "",
      "Not: Bu ortamda (Linux) iOS derlemesi teknik olarak mümkün değil; Android APK'ları üretildi.",
    ].join("\n"),
  );
  process.exit(1);
}

const pnpm = "pnpm";

function run(command, args, cwd) {
  console.log(`\n[ipa] ${command} ${args.join(" ")}  (${cwd.replace(repo + "/", "")})`);
  execFileSync(command, args, { cwd, stdio: "inherit" });
}

run(pnpm, ["--filter", "@serialanime/mobile", "build"], repo);
run(pnpm, ["--filter", "@serialanime/mobile", "exec", "cap", "sync", "ios"], repo);

if (!existsSync(join(iosDir, "App.xcworkspace"))) {
  console.error("[ipa] App.xcworkspace bulunamadı. `cap add ios` çalıştırılmış mı?");
  process.exit(1);
}

run("pod", ["install"], iosDir);

const derived = join(appDir, "build/ios");
rmSync(derived, { recursive: true, force: true });

run(
  "xcodebuild",
  [
    "-workspace",
    "App.xcworkspace",
    "-scheme",
    "App",
    "-configuration",
    "Release",
    "-sdk",
    "iphoneos",
    "-derivedDataPath",
    derived,
    "CODE_SIGNING_ALLOWED=NO",
    "CODE_SIGNING_REQUIRED=NO",
    "CODE_SIGN_IDENTITY=",
    "CODE_SIGN_ENTITLEMENTS=",
    "DEVELOPMENT_TEAM=",
    "build",
  ],
  iosDir,
);

const builtApp = join(derived, "Build/Products/Release-iphoneos/App.app");
if (!existsSync(builtApp)) {
  console.error(`[ipa] Derlenmiş .app bulunamadı: ${builtApp}`);
  process.exit(1);
}

const outDir = resolve(repo, "artifacts/ipa");
mkdirSync(outDir, { recursive: true });
const staging = join(outDir, "Payload");
rmSync(staging, { recursive: true, force: true });
mkdirSync(staging, { recursive: true });

execFileSync("cp", ["-R", builtApp, join(staging, "App.app")], { stdio: "inherit" });

const ipaPath = join(outDir, "SerialAnime-unsigned.ipa");
rmSync(ipaPath, { force: true });
// ditto, macOS'te zip'in kaynak/izin meta verilerini korur.
execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", staging, ipaPath], { stdio: "inherit" });
rmSync(staging, { recursive: true, force: true });

console.log(`\n[ipa] ✓ ${ipaPath}`);
console.log("[ipa] İmzasız IPA'yı cihaza kurmak için kendi sertifikanla yeniden imzala (Sideloadly/AltStore).");
