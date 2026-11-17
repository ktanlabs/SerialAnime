import { Tabs } from "expo-router";
import React from "react";
import { AppTabBar } from "../../src/tab-bar";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <AppTabBar />}
      screenOptions={{ headerShown: false, animation: "shift" }}
    >
      <Tabs.Screen name="index" options={{ title: "Ana sayfa" }} />
      <Tabs.Screen name="kesfet" options={{ title: "Keşfet" }} />
      <Tabs.Screen name="kitaplik" options={{ title: "Kitaplık" }} />
      <Tabs.Screen name="topluluk" options={{ title: "Topluluk" }} />
      <Tabs.Screen name="profil" options={{ title: "Profil" }} />
    </Tabs>
  );
}
