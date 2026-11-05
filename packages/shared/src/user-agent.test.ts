import { describe, expect, it } from "vitest";
import { describeUserAgent, userAgentLabel } from "./user-agent";

const CHROME_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const SAFARI_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const EDGE_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0";
const FIREFOX_LINUX = "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0";
const CHROME_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1";
const SAFARI_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

describe("describeUserAgent", () => {
  it("yaygın tarayıcı/sistem birleşimlerini tanır", () => {
    expect(describeUserAgent(CHROME_ANDROID)).toEqual({ browser: "Chrome", os: "Android", device: "mobile" });
    expect(describeUserAgent(SAFARI_IPHONE)).toEqual({ browser: "Safari", os: "iOS", device: "mobile" });
    expect(describeUserAgent(EDGE_WINDOWS)).toEqual({ browser: "Edge", os: "Windows", device: "desktop" });
    expect(describeUserAgent(FIREFOX_LINUX)).toEqual({ browser: "Firefox", os: "Linux", device: "desktop" });
    expect(describeUserAgent(CHROME_IOS)).toEqual({ browser: "Chrome", os: "iOS", device: "mobile" });
    expect(describeUserAgent(SAFARI_MAC)).toEqual({ browser: "Safari", os: "macOS", device: "desktop" });
  });

  it("tableti ayırır, boş/bilinmeyeni güvenle işler", () => {
    expect(describeUserAgent("Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Safari/604.1").device).toBe("tablet");
    expect(describeUserAgent("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Chrome/126.0 Safari/537.36").device).toBe("tablet");
    expect(describeUserAgent(null)).toEqual({ browser: "Bilinmeyen tarayıcı", os: "Bilinmeyen sistem", device: "unknown" });
    expect(describeUserAgent("   ").device).toBe("unknown");
  });

  it("kısa etiket üretir", () => {
    expect(userAgentLabel(CHROME_ANDROID)).toBe("Chrome · Android");
  });
});
