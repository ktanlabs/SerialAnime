import { describe, expect, it } from "vitest";
import { countInRange, pwnedCount, sha1Hex, splitPwnedHash } from "./hibp";

describe("sha1Hex / splitPwnedHash", () => {
  it('"password" için bilinen SHA-1 özetini üretir', async () => {
    expect(await sha1Hex("password")).toBe("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
  });

  it("özeti 5 haneli önek ve son ek olarak böler", () => {
    expect(splitPwnedHash("5baa61e4c9b93f3f0682250b6cf8331b7ee68fd8")).toEqual({
      prefix: "5BAA6",
      suffix: "1E4C9B93F3F0682250B6CF8331B7EE68FD8",
    });
  });
});

describe("countInRange", () => {
  const range = ["0018A45C4D1DEF81644B54AB7F969B88D65:1", "1E4C9B93F3F0682250B6CF8331B7EE68FD8:10437277", "00D4F6E8FA6EECAD2A3AA415EEC418D38EC:0"].join("\r\n");

  it("son eki bulur ve sayıyı döndürür", () => {
    expect(countInRange(range, "1e4c9b93f3f0682250b6cf8331b7ee68fd8")).toBe(10437277);
  });

  it("bulunamayan ve dolgu (0) satırlarında 0 döner", () => {
    expect(countInRange(range, "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF")).toBe(0);
    expect(countInRange(range, "00D4F6E8FA6EECAD2A3AA415EEC418D38EC")).toBe(0);
  });
});

describe("pwnedCount", () => {
  it("yalnızca 5 haneli öneki ağa gönderir", async () => {
    let requestedUrl = "";
    const count = await pwnedCount("password", {
      fetchFn: async (url) => {
        requestedUrl = url;
        return { ok: true, text: async () => "1E4C9B93F3F0682250B6CF8331B7EE68FD8:42\r\nABCDE:1" };
      },
    });
    expect(requestedUrl).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(requestedUrl.includes("1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(false);
    expect(count).toBe(42);
  });

  it("ağ hatasında null döner", async () => {
    const count = await pwnedCount("password", {
      fetchFn: async () => {
        throw new Error("ağ yok");
      },
    });
    expect(count).toBeNull();
  });

  it("sunucu hatasında null döner", async () => {
    const count = await pwnedCount("password", {
      fetchFn: async () => ({ ok: false, text: async () => "" }),
    });
    expect(count).toBeNull();
  });
});
