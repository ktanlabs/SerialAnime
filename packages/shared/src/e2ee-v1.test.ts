import { describe, expect, it } from "vitest";
import { decryptMessage, encryptMessage, generateDeviceKeys, parseEnvelope, safetyNumber } from "./e2ee-v1";

async function makeDevice(deviceId: string) {
  const keys = await generateDeviceKeys();
  return { deviceId, publicKey: keys.publicKey, privateKey: keys.privateKey };
}

describe("e2ee-v1", () => {
  it("alıcının ve gönderenin tüm cihazları mesajı çözer; zarf düz metin içermez", async () => {
    const a1 = await makeDevice("a1");
    const a2 = await makeDevice("a2");
    const b1 = await makeDevice("b1");
    const directory: Record<string, string> = { a1: a1.publicKey, a2: a2.publicKey, b1: b1.publicKey };
    const lookup = async (id: string) => directory[id] ?? null;
    const envelope = await encryptMessage({ plaintext: "gizli mesaj", conversationId: "c1", sender: a1, targets: [a1, a2, b1] });
    expect(envelope).not.toContain("gizli");
    for (const device of [a1, a2, b1]) {
      const result = await decryptMessage({ envelope, conversationId: "c1", me: device, senderPublicKey: lookup });
      expect(result.ok && result.plaintext).toBe("gizli mesaj");
    }
  });

  it("hedef olmayan cihaz, başka konuşma ve kurcalanmış zarf reddedilir", async () => {
    const a = await makeDevice("a");
    const b = await makeDevice("b");
    const c = await makeDevice("c");
    const lookup = async (id: string) => ({ a: a.publicKey, b: b.publicKey, c: c.publicKey })[id as "a" | "b" | "c"] ?? null;
    const envelope = await encryptMessage({ plaintext: "x", conversationId: "c1", sender: a, targets: [b] });
    expect(await decryptMessage({ envelope, conversationId: "c1", me: c, senderPublicKey: lookup })).toEqual({ ok: false, reason: "no_wrap" });
    expect((await decryptMessage({ envelope, conversationId: "c2", me: b, senderPublicKey: lookup })).ok).toBe(false);
    const parsed = JSON.parse(envelope) as { ct: string };
    parsed.ct = parsed.ct.slice(0, -4) + "AAAA";
    expect((await decryptMessage({ envelope: JSON.stringify(parsed), conversationId: "c1", me: b, senderPublicKey: lookup })).ok).toBe(false);
  });

  it("gönderen taklidi çözülemez", async () => {
    const a = await makeDevice("a");
    const evil = await makeDevice("evil");
    const b = await makeDevice("b");
    const lookup = async (id: string) => ({ a: a.publicKey, evil: evil.publicKey, b: b.publicKey })[id as "a" | "evil" | "b"] ?? null;
    const forged = JSON.parse(await encryptMessage({ plaintext: "ben A'yım", conversationId: "c1", sender: evil, targets: [b] })) as { s: string };
    forged.s = "a";
    expect((await decryptMessage({ envelope: JSON.stringify(forged), conversationId: "c1", me: b, senderPublicKey: lookup })).ok).toBe(false);
  });

  it("zarf biçimi doğrulanır", async () => {
    const a = await makeDevice("a");
    const envelope = await encryptMessage({ plaintext: "x", conversationId: "c1", sender: a, targets: [a] });
    expect(parseEnvelope(envelope).ok).toBe(true);
    expect(parseEnvelope("{}").ok).toBe(false);
    expect(parseEnvelope("bozuk").ok).toBe(false);
  });

  it("güvenlik kodu simetriktir ve anahtara duyarlıdır", async () => {
    const a = await makeDevice("a");
    const b = await makeDevice("b");
    const c = await makeDevice("c");
    expect(await safetyNumber([a.publicKey], [b.publicKey])).toBe(await safetyNumber([b.publicKey], [a.publicKey]));
    expect(await safetyNumber([a.publicKey], [b.publicKey])).not.toBe(await safetyNumber([a.publicKey], [c.publicKey]));
  });
});
