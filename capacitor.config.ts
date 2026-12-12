import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.discoverywalk.app',
  appName: '发现',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
