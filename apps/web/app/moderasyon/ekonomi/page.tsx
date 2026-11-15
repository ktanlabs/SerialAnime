import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Coins, Gift, ShoppingBag, Sparkles, Wallet } from "lucide-react";
import { FEATURES, hasPermission, MARKET_ITEM_KIND_LABELS, MARKET_RARITY_LABELS, formatXp, type Permission } from "@serialanime/shared";
import { AdminSection } from "@/components/admin/AdminSection";
import { EconomyGrantForm } from "@/components/admin/EconomyGrantForm";
import { EmptyState } from "@/components/ui/kit";
import { getEconomyOverview } from "@/lib/admin/economy";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { RARITY_TEXT_CLASS } from "@/lib/admin/labels";

export const metadata: Metadata = { title: "Ekonomi & market" };
export const dynamic = "force-dynamic";

function Tile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Coins;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 text-accent" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-wide">{label}</p>
      </div>
      <p className="mt-2 font-display text-2xl font-bold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/**
 * Ekonomi & market yönetimi: satış/kuşanma istatistikleri, katalog sağlığı ve denetimli
 * hediye araçları. Katalog kod içinde tanımlıdır; bu ekran satış ve envanteri görünür kılar.
 */
export default async function AdminEconomyPage() {
  if (!FEATURES.xpMarket) redirect("/moderasyon");

  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  if (!can("xp.configure")) {
    return (
      <EmptyState
        icon={Coins}
        title="Bu bölüm için yetkin yok"
        description="Ekonomi ve market yönetimi `xp.configure` izni gerektirir."
      />
    );
  }

  const { totals, items, recent } = await getEconomyOverview();
  const topSelling = items.filter((item) => item.purchases > 0).slice(0, 5);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={ShoppingBag} label="Satın alma" value={totals ? formatXp(totals.purchases) : "—"} hint="Tüm zamanlar" />
        <Tile icon={Coins} label="Harcanan Sakura" value={totals ? formatXp(totals.creditsSpent) : "—"} hint="Market cirosu" />
        <Tile icon={Wallet} label="Dolaşımdaki" value={totals ? formatXp(totals.circulatingCredits) : "—"} hint="Kullanıcı bakiyeleri toplamı" />
        <Tile icon={Sparkles} label="Kuşanılan" value={totals ? formatXp(totals.equipped) : "—"} hint={`${totals?.uniqueBuyers ?? 0} alıcı`} />
      </div>

      <AdminSection
        icon={Gift}
        title="Kozmetik hediye et / Sakura yükle"
        description="Destek ve etkinlik ödülleri için kullanılır. Her işlem gerekçesiyle birlikte denetim günlüğüne yazılır."
      >
        <EconomyGrantForm />
      </AdminSection>

      <AdminSection
        icon={ShoppingBag}
        title="Katalog sağlığı"
        description="Fiyat, satış ve aktif kullanım. Satışı olmayan parçalar fiyat ya da görünürlük açısından gözden geçirilmeli."
        action={
          <Link href="/market" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
            Marketi aç
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
        padded={false}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="border-b border-line text-[0.65rem] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-bold">Parça</th>
                <th scope="col" className="px-3 py-2.5 font-bold">Tür</th>
                <th scope="col" className="px-3 py-2.5 text-right font-bold">Fiyat</th>
                <th scope="col" className="px-3 py-2.5 text-right font-bold">Satış</th>
                <th scope="col" className="px-4 py-2.5 text-right font-bold">Kuşanma</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-surface-2/50">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold leading-tight">{item.title}</p>
                    <p className={`mt-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${RARITY_TEXT_CLASS[item.rarity]}`}>
                      {MARKET_RARITY_LABELS[item.rarity]}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{MARKET_ITEM_KIND_LABELS[item.kind]}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatXp(item.price)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatXp(item.purchases)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatXp(item.equipped)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminSection>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminSection icon={Sparkles} title="En çok satanlar" description="İlk beş parça." padded={false}>
          {topSelling.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground">Henüz satış yok.</p>
          ) : (
            <ol className="divide-y divide-line">
              {topSelling.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="w-5 shrink-0 font-display text-sm font-bold tabular-nums text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.title}</span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{formatXp(item.purchases)} satış</span>
                </li>
              ))}
            </ol>
          )}
        </AdminSection>

        <AdminSection icon={Coins} title="Son işlemler" description="Son sekiz satın alma / hediye." padded={false}>
          {recent.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground">Henüz işlem yok.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((row, index) => {
                const item = items.find((entry) => entry.id === row.itemId);
                return (
                  <li key={`${row.itemId}-${row.createdAt}-${index}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">@{row.username ?? "silinmiş"}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item?.title ?? row.itemId}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                      {row.price === 0 ? "hediye" : `${formatXp(row.price)} Sakura`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminSection>
      </div>
    </div>
  );
}
