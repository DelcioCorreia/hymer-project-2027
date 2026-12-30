import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'pt.hymer.project2027',
  appName: 'Hymer Project 2027',
  webDir: 'dist',
  android: {
    backgroundColor: '#000000',
    allowMixedContent: true
  },
  plugins: {
    CapacitorUpdater: {
      // Modo self-hosted 100% controlado pelo nosso código via GitHub Releases (gratuito)
      autoUpdate: false,
      resetWhenUpdate: true
    }
  }
};

export default config;
