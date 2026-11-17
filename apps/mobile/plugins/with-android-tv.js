const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

/**
 * Android TV desteği.
 *
 * Aynı APK hem telefonda hem Android TV'de çalışır: manifestoya LEANBACK_LAUNCHER kategorisi,
 * TV banner görseli ve dokunmatik ekranın ZORUNLU OLMADIĞI bildirimi eklenir. Böylece uygulama
 * TV ana ekranında görünür ve Play Store'da TV cihazlarına açılabilir.
 */
function withAndroidManifestTV(config) {
  return withAndroidManifest(config, (configWithManifest) => {
    const manifest = configWithManifest.modResults;
    const application = manifest.manifest.application?.[0];
    if (!application) return configWithManifest;

    application.$["android:banner"] = "@drawable/tv_banner";

    const activity = application.activity?.find(
      (entry) => entry.$?.["android:name"] === ".MainActivity",
    );
    if (activity) {
      activity["intent-filter"] = activity["intent-filter"] ?? [];
      const hasLeanback = activity["intent-filter"].some((filter) =>
        (filter.category ?? []).some(
          (category) =>
            category.$?.["android:name"] === "android.intent.category.LEANBACK_LAUNCHER",
        ),
      );
      if (!hasLeanback) {
        activity["intent-filter"].push({
          action: [{ $: { "android:name": "android.intent.action.MAIN" } }],
          category: [{ $: { "android:name": "android.intent.category.LEANBACK_LAUNCHER" } }],
        });
      }
    }

    manifest.manifest["uses-feature"] = manifest.manifest["uses-feature"] ?? [];
    const features = manifest.manifest["uses-feature"];
    const ensureFeature = (name, required) => {
      const existing = features.find((entry) => entry.$?.["android:name"] === name);
      if (existing) existing.$["android:required"] = required;
      else features.push({ $: { "android:name": name, "android:required": required } });
    };
    ensureFeature("android.software.leanback", "false");
    ensureFeature("android.hardware.touchscreen", "false");

    return configWithManifest;
  });
}

/** Banner'ı native kaynaklara kopyalar (prebuild her seferinde android/ klasörünü yeniden üretir). */
function withTVBanner(config) {
  return withDangerousMod(config, [
    "android",
    async (configWithMod) => {
      const projectRoot = configWithMod.modRequest.projectRoot;
      const source = path.join(projectRoot, "assets", "tv-banner.png");
      const targetDir = path.join(
        configWithMod.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "drawable",
      );
      if (fs.existsSync(source)) {
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(source, path.join(targetDir, "tv_banner.png"));
      }
      return configWithMod;
    },
  ]);
}

module.exports = function withAndroidTV(config) {
  return withTVBanner(withAndroidManifestTV(config));
};
