# Aşk Para Girişim

Ekonomi + aşk temalı, 6 sahnelik tek sayfa (SPA) bir web oyunu. Vite + React 18 +
TypeScript + Zustand ile yazıldı; 3B ada haritası Three.js / react-three-fiber ile
çizilir. Bu depoda frontend'in tamamı ve demo state'i vardır; **kayıt / hesap / cüzdan
kalıcılığı backend'i henüz yapılmadı** (backend gelene kadar hiçbir veri tarayıcıda
tutulmaz — `localStorage` ya da API çağrısı yoktur).

Canlı demo: https://mertalidag14.github.io/Ask-Para-Girisim/

## Kurulum

```bash
npm install
npm run dev      # http://localhost:5173
```

## Script'ler

| Komut             | Ne yapar                                              |
| ----------------- | ----------------------------------------------------- |
| `npm run dev`     | Geliştirme sunucusu (Vite, port 5173)                  |
| `npm run build`   | `tsc -b` tip kontrolü + `vite build` → `dist/`         |
| `npm run preview` | `dist/` çıktısını yerelde ayağa kaldırır              |
| `npm test`        | Testleri bir kez çalıştırır (vitest)                  |
| `npm run test:watch` | Testleri watch modunda çalıştırır                  |

## Mimari

```
src/
  main.tsx            # React girişi
  App.tsx             # Sahne yönlendirmesi, global overlay'ler
  data/gameData.ts    # Tüm statik oyun verisi (sektör, şirket, kripto, sahne, harita)
  store/gameStore.ts  # Zustand store — tüm oyun state'i burada
  state/sceneStore.ts # Sahne (ekran) state'i
  engine/tickEngine.ts# Pasif gelir / tick mantığı
  components/
    ArchipelagoMap/   # 2B harita + lazy yüklenen 3B ada (IslandMap3D)
    RegistrationModal.tsx  # Kayıt formu (demo; backend yok)
    ...
  styles/             # Modül module olmayan, düz CSS dosyaları
```

3B harita `React.lazy` ile ayrı chunk olarak yüklenir; `three`, `@react-three/*` ve
`three-stdlib` `vendor-three` / `vendor-r3f` adlı ayrı chunk'lara bölünür
(aşağıdaki **Build** bölümüne bak).

## Build

```bash
npm run build
```

`dist/` klasörünü üretir. Statik bir host'a (Vercel, Netlify, Cloudflare Pages, S3…)
olduğu gibi yüklenebilir. SPA olduğu için ** tüm yolları `index.html`'e düşüren
bir rewrite gerekir** — Vercel için `vercel.json` depoda hazır, preview:

```bash
npm run preview
```

## Testler

```bash
npm test
```

Vitest + jsdom + Testing Library kullanılır. Config `vitest.config.ts`, global
setup `src/setupTests.ts` dosyasında. Testler `src` altında `*.test.ts(x)` adıyla
yan yana durur. Şu an veri katmanı (`gameData`) ve store'ları kapsayan testler var.

## CI

`.github/workflows/ci.yml` her `main` push'unda ve her PR'da `npm ci`, `npm run build`
ve `npm test` çalıştırır.

## Bilinen eksikler / yol haritası

- **Backend yok.** Kayıt, hesap, cüzdan, liderlik tablosu ve "arkadaşını getir"
  ödüllerinin kalıcılığı sunucu tarafında yazılmalı.
- Site `https://mertalidag14.github.io/Ask-Para-Girisim/` adresine göre ayarlandı
  (`vite.config.ts` → `base`, `index.html` → `canonical` / `og:url` / `og:image`).
  Kendi domain'ine taşırsan bu dört alanı ve `base`'i güncellemek gerekiyor.
- 3B sahne tek `Canvas`'ta ~250 mesh çiziyor; düşük cihazlarda hâlâ ağır olabilir.
