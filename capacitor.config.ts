import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.meusalao',
  appName: 'Meu Salão',
  webDir: 'dist',
  android: {
    // Fundo rosinha enquanto a página carrega, igual ao app na web.
    backgroundColor: '#FFF0F7',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#FFF0F7',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#FFF0F7',
      overlaysWebView: false,
    },
  },
}

export default config
