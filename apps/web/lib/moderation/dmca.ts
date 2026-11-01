import "server-only";

import { count, db, desc, eq, schema, sql } from "@serialanime/db";
import { validateDmcaForm, type DmcaFormInput, type DmcaStatus } from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";

const HOURLY_LIMIT = 5;

export type SubmitDmcaResult = { ok: true; id: number } | { ok: false; error: "invalid_form" | "rate_limited"; field?: string };

/** IP bazlı sınırlama yok (kimliksiz istekte IP'yi kalıcı saklamak istemiyoruz); yalnızca e-posta bazlı. */
export async function submitDmcaRequest(input: DmcaFormInput): Promise<SubmitDmcaResult> {
  const validated = validateDmcaForm(input);
  if (!validated.ok) return { ok: false, error: "invalid_form", field: validated.error };

  const [hourly] = await db
    .select({ n: count() })
    .from(schema.dmcaRequest)
    .where(sql`${schema.dmcaRequest.complainantEmail} = ${validated.value.complainantEmail} and ${schema.dmcaRequest.createdAt} > now() - interval '1 hour'`);
  if ((hourly?.n ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "rate_limited" };

  const [row] = await db
    .insert(schema.dmcaRequest)
    .values({
      complainantName: validated.value.complainantName,
      complainantEmail: validated.value.complainantEmail,
      copyrightedWork: validated.value.copyrightedWork,
      infringingLocation: validated.value.infringingLocation,
      signature: validated.value.signature,
    })
    .returning({ id: schema.dmcaRequest.id });
  if (!row) throw new Error("DMCA talebi kaydedilemedi.");
  return { ok: true, id: row.id };
}

export interface DmcaRequestView {
  id: number;
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  status: DmcaStatus;
  createdAt: string;
}

const DMCA_STATUS_SET = new Set(["pending", "accepted", "rejected", "counter_noticed"]);
function toDmcaStatus(value: string): DmcaStatus {
  return DMCA_STATUS_SET.has(value) ? (value as DmcaStatus) : "pending";
}

export async function listDmcaRequests(status: DmcaStatus, limit = 50): Promise<DmcaRequestView[]> {
  const rows = await db.select().from(schema.dmcaRequest).where(eq(schema.dmcaRequest.status, status)).orderBy(desc(schema.dmcaRequest.createdAt)).limit(limit);
  return rows.map((row) => ({ ...row, status: toDmcaStatus(row.status), createdAt: row.createdAt.toISOString() }));
}

export type ResolveDmcaResult = { ok: true } | { ok: false; error: "not_found" };

/**
 * "accepted": ilişkili içeriği bu turda OTOMATİK kaldırmaz — DMCA talebi genellikle belirli bir
 * URL'ye işaret eder, ürün içi hedef kimliğine otomatik eşleme (Faz 9'daki video kaynağı kararına
 * bağlı) henüz yok. Moderatör kararını burada kaydeder; içeriği ayrıca (rapor kuyruğu ya da doğrudan)
 * kaldırır.
 */
export async function resolveDmcaRequest(id: number, moderatorId: string, status: Exclude<DmcaStatus, "pending">): Promise<ResolveDmcaResult> {
  const updated = await db
    .update(schema.dmcaRequest)
    .set({ status, handledBy: moderatorId, handledAt: sql`now()` })
    .where(eq(schema.dmcaRequest.id, id))
    .returning({ id: schema.dmcaRequest.id });
  if (updated.length === 0) return { ok: false, error: "not_found" };

  await writeAuditLog({ actorId: moderatorId, action: "dmca.resolve", targetType: "dmca_request", targetId: String(id), metadata: { status } });
  return { ok: true };
}

