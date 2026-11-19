import { Tabs } from "expo-router";
import React from "react";
import { AppTabBar } from "../../src/tab-bar";

/**
 * Sekme grubu (v2 kabuk). Çubukta Ana Sayfa · Keşfet · Topluluk · Mesajlar · Profil var.
 * `ayarlar` ve `kitaplik` adresleri korunur ama çubukta yer almaz: ikisi de başlıktaki menüden
 * açılır (`href: null`).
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
      <Tabs.Screen name="kesfet" options={{ title: "Keşfet" }} />
      <Tabs.Screen name="ayarlar" options={{ title: "Ayarlar", href: null }} />
      <Tabs.Screen name="kitaplik" options={{ title: "Kitaplık", href: null }} />
    </Tabs>
  );
}
