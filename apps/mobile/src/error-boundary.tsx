import React from "react";
import { StyleSheet, View } from "react-native";
import { font, space } from "./theme";
import { Txt } from "./ui";

/**
 * Ekran hata sınırı.
 *
 * Oynatıcı gibi native yüzeyi olan ekranlarda bir çizim hatası tüm uygulamayı kapatmasın diye
 * kök seviyede sarılır: hata yakalanır, kullanıcıya anlaşılır bir mesaj ve "geri dön" seçeneği
 * gösterilir. (Serbest bırakılmış bir JS hatası release derlemesinde uygulamayı sonlandırırdı.)
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset?: () => void; label?: string },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Geliştirmede konsolda görünür; üretimde sessiz kalır (kullanıcıya arayüz gösterilir).
    console.warn("Ekran hatası:", error?.message);
  }

  reset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.root}>
        <Txt weight="semibold" size={17}>
          Bu ekran açılamadı
        </Txt>
        <Txt size={13} tone="muted" align="center" style={{ lineHeight: 20, maxWidth: 320 }}>
          {this.props.label ?? "Beklenmeyen bir hata oluştu. Geri dönüp yeniden deneyebilirsin."}
        </Txt>
        <View style={styles.button} onTouchEnd={this.reset}>
          <Txt size={14} weight="semibold">
            Yeniden dene
          </Txt>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    padding: space.xl,
    backgroundColor: "#000000",
  },
  button: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#3a3d43",
    alignItems: "center",
    justifyContent: "center",
  },
});
