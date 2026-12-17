"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SanctionAppealStatus } from "@serialanime/shared";

export interface AccountStatus {
  signedIn: boolean;
  banned: boolean;
  chatBanned: boolean;
  frozen: boolean;
  deletionRequested: boolean;
  deletionRequestedAt?: string | null;
  deletionScheduledAt?: string | null;
  emailVerified: boolean;
  reason: string | null;
  expiresAt: string | null;
  chatBanReason: string | null;
  chatBanExpiresAt: string | null;
  /** Aktif banın kaydı ve itiraz durumu (ban ekranındaki itiraz formunu besler). */
  sanctionId?: number | null;
  appealStatus?: SanctionAppealStatus | null;
  appealMessage?: string | null;
  appealSubmittedAt?: string | null;
  appealReviewNote?: string | null;
}

export const DEFAULT_ACCOUNT_STATUS: AccountStatus = {
  signedIn: false,
  banned: false,
  chatBanned: false,
  frozen: false,
  deletionRequested: false,
  deletionRequestedAt: null,
  deletionScheduledAt: null,
  emailVerified: true,
  reason: null,
  expiresAt: null,
  chatBanReason: null,
  chatBanExpiresAt: null,
};

const AccountStatusContext = createContext<AccountStatus>(DEFAULT_ACCOUNT_STATUS);

export function AccountStatusProvider({
  value,
  children,
}: {
  value: AccountStatus;
  children: ReactNode;
}) {
  return <AccountStatusContext.Provider value={value}>{children}</AccountStatusContext.Provider>;
}

export function useAccountStatus(): AccountStatus {
  return useContext(AccountStatusContext);
}

/** Etkileşim kilidi: ban veya sohbet banı varsa yazma alanları kapanır. */
export function useInteractionLock(): { locked: boolean; reason: string | null } {
  const status = useAccountStatus();
  if (status.banned) return { locked: true, reason: status.reason ?? "Hesabın yasaklandı." };
  if (status.chatBanned) return { locked: true, reason: status.chatBanReason ?? "Sohbet banın var." };
  return { locked: false, reason: null };
}
