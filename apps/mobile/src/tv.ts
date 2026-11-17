import { Platform, useWindowDimensions } from "react-native";

/**
 * Android TV algılama.
 *
 * Aynı APK hem telefonda hem Android TV'de çalışır: TV'de `uiMode = "tv"` olur. Kabuk buna göre
 * büyük hedefli, yatay ağırlıklı ve D-pad odaklı bir düzene geçer; telefonda dokunma düzeni korunur.
 */
interface PlatformConstantsWithUiMode {
  uiMode?: string;
}

export const IS_TV =
  Platform.OS === "android" &&
  (Platform.constants as unknown as PlatformConstantsWithUiMode | undefined)?.uiMode === "tv";

/** TV'de ekran her zaman geniş: içerik en fazla bu genişlikte ortalanır. */
export const TV_CONTENT_MAX = 1280;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const isTV = IS_TV;
  /** Telefonda 3, geniş ekranda 5-6 poster sığar. */
  const posterColumns = isTV ? 7 : width >= 700 ? 5 : width >= 520 ? 4 : 3;
  const railCardWidth = isTV ? 190 : width >= 700 ? 150 : 124;
  return { width, height, landscape, isTV, posterColumns, railCardWidth };
}
