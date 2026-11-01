import { previousMonthKey } from "@serialanime/shared";
import { redirect } from "next/navigation";

/** Wrapped her zaman TAMAMLANMIŞ (bir önceki) ayı gösterir. */
export default function WrappedIndexPage() {
  redirect(`/wrapped/${previousMonthKey()}`);
}
