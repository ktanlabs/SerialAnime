import type { Metadata } from "next";
import { SignUpFlow } from "@/components/auth/SignUpFlow";

export const metadata: Metadata = {
  title: "Kayıt ol",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  return <SignUpFlow />;
}
