import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages proje sitesinin alt yolu; build'teki mutlak asset yollar
  // ('/assets/...') bu prefix ile üretilir. Repoyu başka bir yere taşırsan burayı da değiştir.
  base: '/Ask-Para-Girisim/',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    // three.module.js tek dev bir dosya olarak dağıtılıyor (ağaçsız silme işe
    // yaramıyor), yani three çekirdeği ~750 KB ile taban çizgi. Önemli olan ilk
    // açılışta o yükün inmemesi: 3D harita lazy() ile geldiği için index chunk
    // ~85 KB'ta kalıyor. Uyarı bu yüzden bilinçli olarak raise edildi.
    chunkSizeWarningLimit: 800,
    // 3D harita zaten lazy() ile yükleniyor (ArchipelagoMap.tsx). Burada sadece
    // ağır bağımlılıkları kendi chunk'larına ayırıyoruz: three çekirdeği ve
    // react-three/stdlib, uygulama kodundan ayrı cache'lenir.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('three-stdlib') || id.includes('@react-three'))
            return 'vendor-r3f';
          if (id.includes('three')) return 'vendor-three';
        },
      },
    },
  },
});
