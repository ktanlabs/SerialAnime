import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { listActiveDevices, listDevicesByIds } from "@/lib/community/messaging";
import { jsonError, jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Herkese açık cihaz anahtarları (gizli değildir; yine de oturum ister).
 *  - `?userId=` → o kullanıcının ETKİN cihazları (şifrelemek için)
 *  - `?deviceIds=a,b` → verilen cihazlar, İPTAL EDİLENLER DAHİL (eski mesajların gönderenini doğrulamak için)
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const params = new URL(request.url).searchParams;
  const userId = params.get("userId");
  const deviceIds = params.get("deviceIds");
  let devices;
  if (userId) {
    devices = await listActiveDevices(userId);
  } else if (deviceIds) {
    const ids = deviceIds.split(",").filter((id) => UUID_RE.test(id));
    devices = await listDevicesByIds(ids);
  } else {
    return jsonError("invalid_query", 400);
  }
  return jsonOk({ devices: devices.map(({ deviceId, userId: owner, publicKey, revoked }) => ({ deviceId, userId: owner, publicKey, revoked })) });
}
