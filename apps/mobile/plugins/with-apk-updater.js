const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

/**
 * Uygulama içi güncelleme için native hazırlık.
 *
 * 1. `REQUEST_INSTALL_PACKAGES` izni: APK'yı indirip kurulum ekranını açabilmek için.
 * 2. FileProvider (`<paket>.updater`): Android 7+ `file://` adreslerini paylaşmayı yasakladığı için
 *    indirilen APK, `content://` adresiyle kurulum ekranına verilir.
 *    Adres şeması: `content://<paket>.updater/cache/<dosya>` (bkz. `src/updater.ts`).
 */

const INSTALL_PERMISSION = "android.permission.REQUEST_INSTALL_PACKAGES";
const AUTHORITY = "${applicationId}.updater";

function withUpdaterManifest(config) {
  return withAndroidManifest(config, (configWithManifest) => {
    const manifest = configWithManifest.modResults.manifest;

    manifest["uses-permission"] = manifest["uses-permission"] ?? [];
    const permissions = manifest["uses-permission"];
    if (!permissions.some((entry) => entry.$?.["android:name"] === INSTALL_PERMISSION)) {
      permissions.push({ $: { "android:name": INSTALL_PERMISSION } });
    }

    const application = manifest.application?.[0];
    if (application) {
      application.provider = application.provider ?? [];
      const hasProvider = application.provider.some(
        (entry) => entry.$?.["android:authorities"] === AUTHORITY,
      );
      if (!hasProvider) {
        application.provider.push({
          $: {
            "android:name": "androidx.core.content.FileProvider",
            "android:authorities": AUTHORITY,
            "android:exported": "false",
            "android:grantUriPermissions": "true",
          },
          "meta-data": [
            {
              $: {
                "android:name": "android.support.FILE_PROVIDER_PATHS",
                "android:resource": "@xml/updater_paths",
              },
            },
          ],
        });
      }
    }

    return configWithManifest;
  });
}

/** FileProvider'ın paylaşacağı kök: uygulamanın önbellek klasörü (APK buraya indirilir). */
function withUpdaterPaths(config) {
  return withDangerousMod(config, [
    "android",
    async (configWithMod) => {
      const targetDir = path.join(
        configWithMod.modRequest.platformProjectRoot,
        "app/src/main/res/xml",
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, "updater_paths.xml"),
        `<?xml version="1.0" encoding="utf-8"?>\n<paths>\n  <cache-path name="cache" path="." />\n</paths>\n`,
        "utf8",
      );
      return configWithMod;
    },
  ]);
}

module.exports = function withApkUpdater(config) {
  return withUpdaterPaths(withUpdaterManifest(config));
};
