import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.siren.music',
  appName: 'Siren',
  // The app ships inside the APK, so it opens and plays without a connection.
  webDir: 'dist',
};

export default config;
