import type { CapacitorConfig } from "@capacitor/cli";

// The native apps bundle the static export in `out/` (built WITHOUT NEXT_PUBLIC_BASE_PATH).
const config: CapacitorConfig = {
  appId: "app.sila.connect",
  appName: "Sila",
  webDir: "out",
  backgroundColor: "#F5FAFC",
  android: { allowMixedContent: false },
  ios: { contentInset: "automatic" },
  plugins: {
    SplashScreen: { launchShowDuration: 800, backgroundColor: "#083956", showSpinner: false },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
