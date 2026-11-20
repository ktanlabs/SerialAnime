"use client";

import { RouteError } from "@/components/ui/route-error";

/** Blog yazısı: yazı gövdesi okunamazsa blog listesine dönüş sunulur. */
export default function BlogPostError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      eyebrow="Blog"
      title="Yazı şu an açılamıyor"
      description="Yazı yüklenirken bir sorun oluştu. Yeniden deneyebilir ya da diğer yazılara göz atabilirsin."
      backHref="/blog"
      backLabel="Bloga dön"
      logTag="blog-post-error"
    />
  );
}
