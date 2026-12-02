import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
const anteprima = !!process.env.VITE_ANTEPRIMA

export default defineConfig({
  // L'anteprima da approvare si apre da qualsiasi cartella, senza app installabile.
  base: anteprima ? './' : '/',
  plugins: [
    react(),
    tailwindcss(),
    !anteprima && VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Gestionale Albergo-Ristorante',
        short_name: 'Gestionale',
        description: 'Gestione prenotazioni, incassi e magazzino',
        theme_color: '#1f3a5f',
        background_color: '#fbf7f1',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
})
