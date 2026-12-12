import { redirect } from "next/navigation";

/** Özel listeler ayrı sayfa değil: tek "Listelerim" sayfasında toplanır. */
export default function LegacyListsPage() {
  redirect("/listelerim");
}
