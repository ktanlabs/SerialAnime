import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Coins, Gift, ShoppingBag, Sparkles, Wallet } from "lucide-react";
import { FEATURES, MARKET_ITEM_KIND_LABELS, MARKET_RARITY_LABELS, formatXp, hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminPageHeader, StatCard } from "@/components/admin/AdminUI";
import { EconomyGrantForm } from "@/components/admin/EconomyGrantForm";
import { getEconomyOverview } from "@/lib/admin/economy";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { RARITY_TEXT_CLASS } from "@/lib/admin/labels";

export const metadata: Metadata = { title: "Ekonomi & market" };
export const dynamic = "force-dynamic";

export default async function AdminEconomyPage() {
  if (!FEATURES.xpMarket) redirect("/moderasyon");

  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "xp.configure")) {
    return <AdminEmpty icon={Coins} title="Bu bölüm için yetkin yok" description="Ekonomi ve market yönetimi için ekonomi izni gerekir." />;
  }

  const { totals, items, recent } = await getEconomyOverview();
  const topSelling = items.filter((item) => item.purchases > 0).slice(0, 5);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Coins}
        eyebrow="Sistem"
        title="Ekonomi & market"
        description="Sakura dolaşımı, market satışları ve kozmetik hediye araçları. Her hediye ve yükleme denetim günlüğüne yazılır."
        actions={
          <Link href="/market" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold shadow-sm transition hover:bg-accent">
            Marketi aç
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Satın alma" value={totals ? totals.purchases : null} hint="Tüm zamanlar" icon={ShoppingBag} tone="sky" />
        <StatCard label="Harcanan Sakura" value={totals ? formatXp(totals.creditsSpent) : null} hint="Market cirosu" icon={Coins} tone="warning" />
        <StatCard label="Dolaşımdaki" value={totals ? formatXp(totals.circulatingCredits) : null} hint="Kullanıcı bakiyeleri toplamı" icon={Wallet} tone="success" />
        <StatCard label="Kuşanılan" value={totals ? formatXp(totals.equipped) : null} hint={`${totals?.uniqueBuyers ?? 0} alıcı`} icon={Sparkles} tone="violet" />
      </div>

      <AdminCard title="Kozmetik hediye et / Sakura yükle" description="Destek ve etkinlik ödülleri için kullanılır; her işlem gerekçesiyle denetim günlüğüne yazılır." icon={Gift}>
        <EconomyGrantForm />
      </AdminCard>

      <AdminCard
        title="Katalog sağlığı"
        description="Fiyat, satış ve aktif kullanım. Satışı olmayan parçalar gözden geçirilmeli."
        icon={ShoppingBag}
        padded={false}
        action={<AdminBadge tone="primary">{items.length} parça</AdminBadge>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="border-b border-border text-[0.65rem] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-bold sm:px-5">Parça</th>
                <th scope="col" className="px-3 py-2.5 font-bold">Tür</th>
                <th scope="col" className="px-3 py-2.5 text-right font-bold">Fiyat</th>
                <th scope="col" className="px-3 py-2.5 text-right font-bold">Satış</th>
                <th scope="col" className="px-4 py-2.5 text-right font-bold sm:px-5">Kuşanma</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-secondary/30">
                  <td className="px-4 py-2.5 sm:px-5">
                    <p className="font-semibold leading-tight">{item.title}</p>
                    <p className={`mt-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${RARITY_TEXT_CLASS[item.rarity]}`}>
                      {MARKET_RARITY_LABELS[item.rarity]}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{MARKET_ITEM_KIND_LABELS[item.kind]}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatXp(item.price)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatXp(item.purchases)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground sm:px-5">{formatXp(item.equipped)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard title="En çok satanlar" description="İlk beş parça" icon={Sparkles} padded={false}>
          {topSelling.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Henüz satış yok.</p>
          ) : (
            <ol className="divide-y divide-border/70">
              {topSelling.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="w-5 shrink-0 text-sm font-bold tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.title}</span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{formatXp(item.purchases)} satış</span>
                </li>
              ))}
            </ol>
          )}
        </AdminCard>

        <AdminCard title="Son işlemler" description="Son sekiz satın alma / hediye" icon={Coins} padded={false}>
          {recent.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Henüz işlem yok.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {recent.map((row, index) => {
                const item = items.find((entry) => entry.id === row.itemId);
                return (
                  <li key={`${row.itemId}-${row.createdAt}-${index}`} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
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
        </AdminCard>
      </div>
    </div>
  );
}
