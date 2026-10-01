import { previousMonthKey } from "@ktanime/shared";
import { redirect } from "next/navigation";

/** Wrapped her zaman TAMAMLANMIŞ (bir önceki) ayı gösterir. */
export default function WrappedIndexPage() {
  redirect(`/wrapped/${previousMonthKey()}`);
}
