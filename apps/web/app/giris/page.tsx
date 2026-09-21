import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Giriş yap",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ dogrulandi?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const { dogrulandi } = await searchParams;
  return <LoginForm justVerified={dogrulandi === "1"} />;
}
