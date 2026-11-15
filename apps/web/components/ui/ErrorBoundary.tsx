"use client";

import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Hata durumunda gösterilecek başlık. */
  title?: string;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * Tek bir bölüm çökerse sayfanın geri kalanı çalışmaya devam etsin diye kullanılan sınır.
 * Sunucu tarafında render edilen içeriği sarmalar; hata yalnızca o bloğu etkiler.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <p className="font-semibold">{this.props.title ?? "Bu bölüm yüklenemedi"}</p>
            <p className="mt-0.5 text-muted-foreground">
              Diğer ayarların çalışmaya devam ediyor. Sayfayı yenileyip tekrar dene.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
