/**
 * NOT (ADR 0018): Mesajlaşma şu an `packages/shared/src/e2ee-v1.ts` (WebCrypto, cihaz başına X25519 + anahtar sarmalamalı zarf) ile çalışır;
 * bu dosyadaki Signal (X3DH + Double Ratchet) sözleşmesi ileride denetlenmiş bir kütüphaneyle değiştirme hedefi olarak KORUNUYOR ve şu an
 * kullanılmıyor (`registry.ts` boş). Zarftaki `v` alanı sürüm geçişi içindir.
 *
 * Uçtan uca şifreleme sözleşmesi (Modül 7). Bu dosya kripto MATEMATİĞİ İÇERMEZ — yalnızca
 * denetlenmiş bir kütüphanenin (Signal protokolü: X3DH + Double Ratchet) çağrılacağı arayüzü
 * tanımlar. Kendi şifrelememizi yazmıyoruz (bkz. ADR 0003, "Kesinlikle yapılmayacaklar").
 *
 * Bu dosya `lib/player/types.ts` ile aynı desenle yazıldı: sözleşme hazır, uygulama (Faz 5'in
 * kalanında bir kütüphane seçilip bağlanana kadar) BOŞTUR. DM arayüzü bu yüzden "yakında" durumu
 * gösterir — şifrelenmemiş mesajlaşmayı ASLA geçici çözüm olarak açmayız.
 */

export interface IdentityKeyPair {
  publicKey: string; // base64
  privateKey: string; // base64 — yalnızca cihazda tutulur, sunucuya ASLA gönderilmez
}

export interface PrekeyBundle {
  identityKey: string;
  signedPrekey: { id: number; publicKey: string; signature: string };
  oneTimePrekey: { id: number; publicKey: string } | null;
}

export interface EncryptedEnvelope {
  /** Signal protokolündeki mesaj türü (ön anahtar mesajı / normal ratchet mesajı). Kütüphane belirler. */
  type: number;
  body: string; // base64 ciphertext
}

/**
 * Bir sohbet oturumunun şifreleme uçları. Uygulaması Faz 5'in kalanında seçilecek bir kütüphaneden
 * (ör. tarayıcı için derlenmiş, denetlenmiş bir libsignal dağıtımı) gelecek.
 */
export interface E2eeSession {
  encrypt(plaintext: string): Promise<EncryptedEnvelope>;
  decrypt(envelope: EncryptedEnvelope): Promise<string>;
}

export interface E2eeAdapter {
  id: string;
  /** Bu cihazda yeni bir kimlik anahtar çifti üretir (yalnızca ilk kurulumda çağrılır). */
  generateIdentity(): Promise<IdentityKeyPair>;
  /** Karşı tarafın ön anahtar paketiyle yeni bir oturum kurar (X3DH). */
  startSession(localIdentity: IdentityKeyPair, remoteBundle: PrekeyBundle): Promise<E2eeSession>;
}

export function isE2eeConfigured(adapter: E2eeAdapter | null): adapter is E2eeAdapter {
  return adapter !== null;
}
