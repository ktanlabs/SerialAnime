import { Tabs } from "expo-router";
import React from "react";
import { AppTabBar } from "../../src/tab-bar";

/**
 * Sekme grubu. Alt çubuğun hedefleri sitenin `BottomNav`'ıyla aynıdır; `kesfet` ve `kitaplik`
 * ekranları çubukta görünmez ama adresleri korunur (menü ve ana sayfa kısayolları oraya gider).
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <AppTabBar />}
      screenOptions={{ headerShown: false, animation: "shift" }}
    >
      <Tabs.Screen name="index" options={{ title: "Ana Sayfa" }} />
      <Tabs.Screen name="topluluk" options={{ title: "Topluluk" }} />
      <Tabs.Screen name="mesajlar" options={{ title: "Mesajlar" }} />
      <Tabs.Screen name="profil" options={{ title: "Profil" }} />
      <Tabs.Screen name="ayarlar" options={{ title: "Ayarlar" }} />
      <Tabs.Screen name="kesfet" options={{ title: "Keşfet" }} />
      <Tabs.Screen name="kitaplik" options={{ title: "Kitaplık" }} />
    </Tabs>
  );
}
