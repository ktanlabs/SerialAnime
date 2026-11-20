import type { NotificationType } from "@serialanime/shared";

/** Bildirim türünün aktör adından SONRA gelen Türkçe eylem metni ("Ahmet **seni takip etti**"). */
export function notificationText(type: NotificationType): string {
  switch (type) {
    case "follow":
      return "seni takip etti";
    case "follow_request":
      return "sana takip isteği gönderdi";
    case "follow_accept":
      return "takip isteğini onayladı";
    case "like":
      return "gönderini beğendi";
    case "reply":
      return "gönderine yanıt verdi";
    case "repost":
      return "gönderini yeniden paylaştı";
    case "mention":
      return "senden bahsetti";
    case "system":
      // Aktörsüz bildirim: cümle tek başına anlamlı olmalı, aksi hâlde satır boş kalır.
      return "SerialAnime'den yeni bir duyuru var.";
    case "streak":
      // Aktörsüz bildirim: cümlenin tamamı buradan gelir.
      return "Serin bugün sıfırlanmasın — bir bölüm izle.";
  }
}
