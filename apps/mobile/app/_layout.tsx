import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ErrorBoundary } from "../src/error-boundary";
import { AppProvider, useTheme } from "../src/state";
import { StreakWelcome } from "../src/streak-welcome";
import { IS_TV } from "../src/tv";
import { TvRoot } from "../src/tv-app";
import { UpdateGate } from "../src/update-gate";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    "Geist-Regular": require("../assets/fonts/Geist-Regular.ttf"),
    "Geist-Medium": require("../assets/fonts/Geist-Medium.ttf"),
    "Geist-SemiBold": require("../assets/fonts/Geist-SemiBold.ttf"),
    "Geist-Bold": require("../assets/fonts/Geist-Bold.ttf"),
  });

  useEffect(() => {
    if (loaded || failed) void SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, failed]);

  if (!loaded && !failed) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemedStack />
          <StreakWelcome />
          <UpdateGate />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedStack() {
  const { palette, themeName } = useTheme();

  /*
   * Android TV: telefon düzeni hiç kurulmaz.
   *
   * Aynı APK iki cihazda çalışır ama yüzeyler farklıdır. TV'de kumanda ile gezilen raflar,
   * büyük tipografi ve ilk açılışta QR eşleştirme gerekir; sekmeli telefon kabuğu TV'de
   * kullanılamaz. Bu yüzden TV algılandığında rota yığını yerine doğrudan TV kabuğu çizilir.
   */
  if (IS_TV) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar hidden />
        <ErrorBoundary label="TV arayüzü açılamadı. Uygulamayı kapatıp yeniden aç.">
          <TvRoot />
        </ErrorBoundary>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar style={themeName === "light" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
          animation: "fade",
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="anime/[id]" />
        <Stack.Screen name="izle/[animeId]/[episode]" options={{ animation: "fade" }} />
        <Stack.Screen
          name="giris"
          options={{ presentation: "modal", animation: "slide_from_bottom" }}
        />
        <Stack.Screen
          name="kayit"
          options={{ presentation: "modal", animation: "slide_from_bottom" }}
        />
        <Stack.Screen name="bildirimler" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="arama" options={{ animation: "fade" }} />
        <Stack.Screen name="vitrin" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="hukuk/[slug]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="gonderi/[id]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="mesajlar/[id]" options={{ animation: "slide_from_right" }} />
      </Stack>
    </View>
  );
}
