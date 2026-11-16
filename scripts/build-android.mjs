import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Android APK derleyicisi.
 *
 *   node scripts/build-android.mjs              → mobil + TV (debug, kurulabilir)
 *   node scripts/build-android.mjs --release    → imzasız release APK'ları da üretir
 *   node scripts/build-android.mjs --only=mobile
 *
 * Gerekli: JDK 21 ve Android SDK (platform 35 + build-tools 35).
 * JAVA_HOME / ANDROID_HOME tanımlı değilse ~/tools altındaki kurulumlar aranır.
 * Çıktı: artifacts/apk/<ad>-<tarih>.apk
 */

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const args = process.argv.slice(2);
const release = args.includes("--release");
const only = args.find((arg) => arg.startsWith("--only="))?.split("=")[1] ?? "all";

function findJavaHome() {
  if (process.env.JAVA_HOME && existsSync(join(process.env.JAVA_HOME, "bin", "java"))) return process.env.JAVA_HOME;
  const tools = join(homedir(), "tools");
  if (existsSync(tools)) {
    const candidate = readdirSync(tools).find((entry) => entry.startsWith("jdk-"));
    if (candidate) return join(tools, candidate);
  }
  return null;
}

function findAndroidHome() {
  if (process.env.ANDROID_HOME && existsSync(process.env.ANDROID_HOME)) return process.env.ANDROID_HOME;
  if (process.env.ANDROID_SDK_ROOT && existsSync(process.env.ANDROID_SDK_ROOT)) return process.env.ANDROID_SDK_ROOT;
  for (const candidate of [join(homedir(), "tools", "android-sdk"), join(homedir(), "Android", "Sdk")]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

const javaHome = findJavaHome();
const androidHome = findAndroidHome();

if (!javaHome) {
  console.error("[apk] JDK 21 bulunamadı. JAVA_HOME tanımla ya da ~/tools altına Temurin 21 kur:\n" +
    "  curl -L -o /tmp/jdk.tar.gz 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse' \\\n" +
    "  && mkdir -p ~/tools && tar xzf /tmp/jdk.tar.gz -C ~/tools");
  process.exit(1);
}
if (!androidHome) {
  console.error("[apk] Android SDK bulunamadı. ANDROID_HOME tanımla (platforms;android-35, build-tools;35.0.0).");
  process.exit(1);
}

const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  ANDROID_SDK_ROOT: androidHome,
  PATH: `${join(javaHome, "bin")}:${join(androidHome, "platform-tools")}:${process.env.PATH ?? ""}`,
};

const gradlew = process.platform === "win32" ? "gradlew.bat" : "./gradlew";

/** pnpm PATH'te yoksa package.json'daki sürümü npx ile çalıştır. */
function resolvePnpm() {
  try {
    execFileSync("pnpm", ["--version"], { stdio: "ignore", env });
    return ["pnpm"];
  } catch {
    const declared = JSON.parse(readFileSync(resolve(repo, "package.json"), "utf8")).packageManager ?? "pnpm@10";
    const version = String(declared).replace(/^pnpm@/, "");
    return ["npx", "--yes", `pnpm@${version}`];
  }
}

const pnpm = resolvePnpm();

function run(command, commandArgs, cwd) {
  console.log(`\n[apk] ${command} ${commandArgs.join(" ")}  (${cwd.replace(repo + "/", "")})`);
  execFileSync(command, commandArgs, { cwd, env, stdio: "inherit" });
}

function runPnpm(commandArgs, cwd) {
  run(pnpm[0], [...pnpm.slice(1), ...commandArgs], cwd);
}

const apps = [
  { id: "mobile", filter: "@serialanime/mobile", name: "SerialAnime" },
  { id: "tv", filter: "@serialanime/tv", name: "SerialAnimeTV" },
].filter((app) => only === "all" || only === app.id);

const stamp = new Date().toISOString().slice(0, 10);
const outDir = resolve(repo, "artifacts/apk");
mkdirSync(outDir, { recursive: true });

for (const app of apps) {
  const appDir = resolve(repo, "apps", app.id);
  if (!existsSync(join(appDir, "android"))) {
    console.error(`[apk] ${app.id}: android/ yok. Önce 'pnpm --filter ${app.filter} exec cap add android'.`);
    continue;
  }

  runPnpm(["--filter", app.filter, "build"], repo);
  runPnpm(["--filter", app.filter, "cap:sync"], repo);
  execFileSync("bash", ["-c", `echo "sdk.dir=${androidHome}" > local.properties`], { cwd: join(appDir, "android") });

  const tasks = release ? ["assembleDebug", "assembleRelease"] : ["assembleDebug"];
  run(gradlew, [...tasks, "--console=plain"], join(appDir, "android"));

  const outputs = [
    { path: join(appDir, "android/app/build/outputs/apk/debug/app-debug.apk"), tag: "debug" },
    ...(release ? [{ path: join(appDir, "android/app/build/outputs/apk/release/app-release-unsigned.apk"), tag: "release-unsigned" }] : []),
  ];

  for (const output of outputs) {
    if (!existsSync(output.path)) {
      console.warn(`[apk] beklenen çıktı yok: ${output.path}`);
      continue;
    }
    const target = join(outDir, `${app.name}-${stamp}-${output.tag}.apk`);
    copyFileSync(output.path, target);
    console.log(`[apk] ✓ ${target}`);
  }
}

console.log("\n[apk] Tamamlandı. Kurulum: adb install -r artifacts/apk/<dosya>.apk");
