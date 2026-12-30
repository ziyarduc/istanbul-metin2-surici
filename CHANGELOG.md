# Değişiklik Günlüğü (CHANGELOG)

**İstanbul Metin2: Suriçi** projesinde tamamlanan tüm geliştirme fazları aşağıda özetlenmiştir.

---

## [2026-12-30] — 2000'ler Tarihi İstanbul Haritası
### Eklenenler
- **Tarihi İstanbul Veri Seti (`src/world/data/istanbul2000sGeoJson.ts` & `src/world/osmLoader.ts`):**
  - Gerçek WGS84 koordinatlarına dayalı (`41.0106°N, 28.9680°E`, ölçek `0.22`) ve **`source: 'curated-historic'`** olarak açıkça etiketlenmiş kürasyonlu coğrafi yeniden kurgulama.
  - **114 yapı** (`bedesten: 2`, `han: 10`, `bazaar: 15`, `gate: 4`, `mosque: 4`, `firetower: 1`, `column: 1`, `domed: 5`, `house: 61`, `wall: 6`, `tower: 5`), **13 yol** (Divanyolu `avenue`, T1 `tram`, 7 `cobble`, 4 `dirt`), **15 isimlendirilmiş simge nokta** ve **27 sokak yaşamı prop'u** (mavi-beyaz sokak tabelaları, simit arabaları, sarı taksiler, PTT telefon kulübeleri, İETT T1 durakları, çay ocağı köşeleri, yeşil döküm çöp kutuları ve animasyonlu 2 vagonlu T1 tramvayı).
  - Geliştiriciler `parseOsmGeoJson(...)` yardımcısıyla herhangi bir canlı OpenStreetMap GeoJSON verisini doğrudan sahneye yükleyebilir.
- **Suriçi 3D Mimari, Tramvay & Boğaz Silüeti (`src/world/istanbulArchitecture.ts`, `src/world/textures.ts`, `src/world/terrain.ts`):**
  - `THREE.Shape` + `ExtrudeGeometry` ile gerçek poligon tabanlı 11 yapı stili (*Cevahir & Sandal Bedestenleri*, *Kapalıçarşı*, *hanlar*, *Nuruosmaniye / Beyazıt Camii*, *Çemberlitaş Sütunu*, *Beyazıt Yangın Kulesi*, geçilebilir kapılar, surlar, kuleler, cumbalı evler).
  - Çift raylı, katener hatlı ve duraklarda duraksayan animasyonlu kırmızı-krem **T1 Zeytinburnu–Kabataş** tramvaylı **Divanyolu Caddesi** (asfalt kaplama `avenue`/`tram` splat kanalına eklendi).
  - Yeni prosedürel Canvas2D dokuları: asfalt PBR, emaye sokak tabelaları, taksi şerit/tepe tabelası, T1 tramvay giydirmesi, porfir sütun, dükkân tenteleri (`KUYUMCU`, `SAHAFLAR`, `HALI • BAKIR`), PTT kulübesi, İETT durağı ve vapur bordası.
  - Güney Marmara/Boğaz silüeti: **Kız Kulesi**, **Galata Kulesi**, ışıklandırılmış **Boğaziçi Köprüsü** ve açıkta seyreden beyaz-sarı **Şehir Hatları vapuru**.
- **Dış Bölgeler — 2000'ler İstanbul Atmosferi:**
  - *Bakırköy–Yedikule (`bakirkoyYedikuleZone.ts`):* **Kennedy Caddesi** sahil şeridi, **Altınkapı / Yedikule Gazhanesi** vurguları, park hâlinde sarı taksi, simit arabası, mavi-beyaz sokak tabelaları ve **Şehir Hatları vapuru**.
  - *Rumeli Hisarı Vadisi (`rumeliVadisiZone.ts`):* Kuzey ufukta **Boğaziçi / Fatih Sultan Mehmet Asma Köprüsü**, **Boğaz Çay Bahçesi** (kareli örtülü alçak masalar, tabureler, semaver, ampullü ip ışıklar), klasik sahil tabelaları ve vapur.
  - *Belgrad Ormanı (`belgradOrmaniZone.ts`):* **Mağlova / Valide Sultan Kemeri** plaketi (`MİMAR SİNAN · 1563`), taş oyma **Orman Çeşmesi**, ahşap `BELGRAD ORMANI` parkur tabelası ve piknik masaları.
- **HiDPI Suriçi MiniMap Radarı & HUD Cilası (`src/ui/MiniMap.tsx`, `src/index.css`):**
  - `ISTANBUL_2000S_MAP_DATA` tabanlı offscreen HiDPI radar: 114 gerçek yapı poligonu, yol ağı, kesikli kızıl-altın **T1 tramvay hattı**, simge işaretleri ve `getDistrictAt(x, z)` ile canlı semt başlığı.
  - 720p çözünürlükte `.quest-scroll-rail` boşlukları ve `.minimap-header` taşma koruması iyileştirildi.
- **Birim Testleri:** `src/world/__tests__/osmLoader.test.ts` (6 yeni test) eklendi.

### Veri Kaynağı Şeffaflık Notu
- Canlı Overpass API sorguları geliştirme ortamında denendi ancak erişilemedi (`overpass-api.de`: bağlantı reddedildi, `overpass.kumi.systems`: HTTP 504 zaman aşımı). Bu nedenle yerleşik veri seti dürüstçe `curated-historic` olarak işaretlenmiştir ve çalışma zamanında sıfır harici ağ isteği yapar.

### Doğrulama
- `npx tsc --noEmit`: 0 hata
- `npm run test`: **8/8 test dosyası, 50/50 test geçti**
- `npm run build`: Temiz üretim derlemesi (`dist/assets/index-4zdF967K.css` 39.05 kB, `dist/assets/index-DVOPIogY.js` 1,267.38 kB)
- Canlı Headless Chromium WebGL doğrulaması: Suriçi meydanı, Divanyolu/T1 tramvay, güney iskele silüeti, kuşbakışı görünüm, Bakırköy–Yedikule, Rumeli Hisarı Vadisi, Yerebatan Sarnıcı F1/F9 ve 3D Animasyon Stüdyosu sahnelerinde **0 konsol hatası, 0 WebGL/shader uyarısı, 0 sayfa hatası**.

---

## [2026-12-29] — Grafik Yükseltmesi ve 3D Animasyon Stüdyosu
### Eklenenler
- **3D Animasyon Stüdyosu (`F7`):** `src/ui/AnimationShowcaseModal.tsx` ile merkez görüntüyü kapatmayan, sağa yaslı yarı saydam yan panel eklendi.
  - 4 sınıf seçici, silah parlama seviyesi (`+0`, `+7`, `+8`, `+9`), 5 kamera ön ayarı (*Yakın*, *Ön*, *Yan*, *Arka*, *Omuz*), hız (`0.25x`, `0.5x`, `1x`, `1.5x`), oynat/duraklat ve döngü kontrolleri.
  - Temel (*Bekleme*, *Yürüme*, *Koşma*, *Hasar Alma*, *Ölüm*), Kombo (*Vuruş 1–4*, *Tam Kombo*), sınıfın aktif 4 yeteneği, At (*Binili Bekleme*, *Dörtnala*, *At Üstü Vuruş*, *Güç Dalgası*) ve Diğer (*Demirci Çekiç*, *Balıkçılık*, *Seviye Atlama*) tetikleyicileri.
  - `ClassSelectModal.tsx` ekranına tek tıkla **3D Animasyonları İzle** başlatma butonu eklendi.
  - `GameEngine` üzerinde oyun durumunu ve kaydını bozmayan, çıkışta eski durumu geri yükleyen showcase API (`setShowcaseMode`, `playShowcaseAnimation`, `orbitShowcaseCamera`, `zoomShowcaseCamera` vb.) uygulandı.
- **VFX & Animasyon Yükseltmeleri:**
  - `src/entities/vfx.ts`: 14 örnekli HDR çift çekirdekli `WeaponRibbonTrail` (dış parıltı + sıcak iç çekirdek), `HitFlashPool`, `RipplePool`, `LightningBoltVfx` ve `SkillVortexVfx`.
  - `src/entities/entityManager.ts`: Eklemli 4 sınıf rig'leri, çift parçalı pelerin, çift hançer izi, demirci örs/çekiç ve olta prop'ları, Metin taşlarında dönen kristal parçaları ve parçalanma efektleri.
  - `src/entities/mountSystem.ts`: İki eklemli bacaklar, boyun/baş/sorguç ve iki parçalı kuyruk, 4 fazlı dörtnala, şaha kalkma (*Güç Dalgası*), atılma (*At Üstü Vuruş*) ve nal tozu olayları.
  - `src/entities/bossAI.ts`: `computeMedusaPose()` ile Ters Medusa yılan salınımı, Taş Bakışı kurma animasyonu ve Sarnıç Girdabı pozu.
- **PBR & Atmosfer İyileştirmeleri:**
  - `src/world/textures.ts`: Kenar uyumlu (seamless) prosedürel Arnavut kaldırımı, Bizans duvarı, Osmanlı mermeri, kiremit, ahşap, sıva, kurşun kubbe, pencere parıltısı ve su normal haritaları.
  - `src/world/atmosphere.ts`: Sürüklenen fBm bulutlar, Mie güneş halesi, gece hilal ve yıldızlar, ışık huzmeleri, `PCFSoftShadowMap` gölgeleri ve seçici `UnrealBloomPass` (`threshold=0.90`).
  - `src/world/terrain.ts` & `src/world/istanbulArchitecture.ts`: Çift ölçekli anti-tiling, ıslak sahil parlaması, Fresnel/yakamoz kıyı suyu, sekizgen şadırvan ve fıskiye damlaları, sallanan fenerler ve kayıklar.
  - `src/world/yerebatanDungeon.ts` & genişleme bölgeleri: Yansımalı sarnıç suyu, tavan ızgarası ışık huzmeleri, ters Medusa tapınak halkası; Bakırköy–Yedikule, Rumeli Hisarı Vadisi ve Belgrad Ormanı (düşen sonbahar yaprakları `InstancedMesh`) görsel iyileştirmeleri.

### Düzeltilenler (Doğrulama Turu 1 → 2)
- `createMacroNoiseTexture()` genişleme bölgelerinde doğrudan `map` olarak bağlandığı için oluşan gökkuşağı arazi hatası giderildi; nötr gri tonlu makro gürültü korundu ve RGB varyasyon `createTerrainMacroRgbTexture()` olarak ayrıldı.
- Şadırvan mermer havuz kenar torus'unun Euler `'XYZ'` dönüşü `(0, Math.PI / 2, Math.PI / 8)` olarak düzeltilerek 22.5° eğiklik giderildi.
- `.hud-top-left` ve `.char-card` genişlikleri sınırlandırılarak (`max-width: 300px; z-index: 15`) NPC isimleri, zindan paneli ve boss barı ile üst üste binme önlendi; animasyon stüdyosundaki yinelenen kamera ipucu kaldırıldı.

### Doğrulama
- `npx tsc --noEmit`: 0 hata
- `npm run test`: 7/7 test dosyası, **44/44 test geçti**
- `npm run build`: Başarılı üretim derlemesi
- Headless Chromium WebGL testleri: 0 konsol hatası, 0 WebGL/shader uyarısı, 0 sayfa hatası

---

## Faz 5 — Çoklu Bölge, 30 Lv Özel Silahlar, Kapalıçarşı Pazarı ve Görevler
### Eklenenler
- **Çoklu Harita (`ZoneManager`) & Vapur Kaptanı:** Dinamik yükleme ve bellek temizliği (`dispose()`) ile 3 yeni açık dünya bölgesi:
  - *Bakırköy–Yedikule (2. Köy)* (`Lv.18–35`, 500 Yang)
  - *Rumeli Hisarı Vadisi* (`Lv.30–55`, 2.000 Yang)
  - *Belgrad Ormanı (Kızıl Orman)* (`Lv.55–85`, 5.000 Yang)
- **30 Lv Özel Silahlar (`src/core/specialWeapons.ts`):** *Boğaz Dolunayı*, *Kırmızı Demir Yatağan*, *Siyah Yaprak Hançeri*, *Antik Bakır Çan*. Box-Muller Gaussian dağılımlı ters orantılı *Ortalama Zarar* (`-30..+60`) ve *Beceri Hasarı* (`-25..+30`).
- **Kapalıçarşı Pazar Sistemi (`src/core/marketSystem.ts`):** Suriçi meydanında oyuncu tezgâhı (`PlayerStallModal`), adil piyasa fiyatı hesabı, pazarlık balonlu AI alıcılar (`1x` / `5x` hızlandırma) ve 5 kalıcı AI tezgâhı (`AiStallModal`).
- **Parşömen Görev Sistemi (`N`, `src/core/questManager.ts`):** 6 ana hikâye görevi (*Suriçi'nin Çağrısı* → *İstanbul'un Muhafızı*) ve Lv.5–50 kademelerinde iki seçenekli Av Görevleri.
- **Kayıt Sürümü v5 (`src/core/saveManager.ts`):** `istanbul_metin2_surici_save_v5` anahtarı ve `v4` → `v5` geriye dönük otomatik veri göçü.

---

## Faz 4 — Metin2 Klasik Sistemleri
### Eklenenler
- **Osmanlı Küheylanı (Zırhlı At):** Seyis (`StableModal`), `H` ile bin/in, +%45 hız, +%15 DEF, `1.25x ASPD`, `5` (*At Üstü Vuruş*) ve `6` (*Güç Dalgası*).
- **Beceri Evrimi (`K`) & Derece (`src/core/skillProgression.ts`):** `1–17` → `M1–M10` (BK %45, *Münzevi Tavsiyesi* %100) → `G1–G10` → `P` (Ruh Taşı %40, `-1000` Derece); *Kahraman* (+%10 eşya düşme) ↔ *Zalim* skalası.
- **3 Yuvalı Zihin Taşı Soketleme (`src/core/sockets.ts`):** 6 taş türü (*Öldürücü Darbe*, *Kavrama*, *Canavardan Koruyan*, *Savunma*, *Hız*, *Yaşam*), %55 ekleme şansı ve kırık taş temizleyen *Taş Sanatı Kitabı*.
- **Suriçi Arkeoloğu (`src/core/biologist.ts`):** 4 aşamalı kalıcı bonus araştırmaları (+%10 hareket hızı, +%8 saldırı hızı, +60 DEF, +50 ATK & +50 MAG).
- **Boğaz Balıkçılığı (`F5`, `src/core/fishing.ts`):** Sahil iskelesinde balık tutma (*İstavrit*, *Lüfer*, *İstiridye*) ve İstiridye → *Beyaz / Mavi / Kırmızı İnci* (%15 +7/+8/+9 yükseltme şansı bonusu).
- **Sistem Sohbet Günlüğü & Klasik Ölüm Ekranı:** `SystemChatLog.tsx` ve `DeathModal.tsx` (*Burada Yeniden Başla %35 HP* / *Şehirde Yeniden Başla %100 HP*).

---

## Faz 3 — Grafik Motoru ve İstanbul Mimarisi
### Eklenenler
- `FOV 44` kamera, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, altın saat skybox ve `FogExp2`.
- Seçici `UnrealBloomPass` ve *Grafik Kalitesi* ayarı (`Düşük` / `Orta` / `Yüksek`).
- 4 kanallı doku karıştırmalı (splatting) arazi gölgelendiricisi ve prosedürel PBR (normal/roughness/AO) dokular.
- İstanbul mimarisi (`istanbulArchitecture.ts`) ve `osmLoader.ts` GeoJSON yükleyicisi.
- 8 → 14 kareye genişletilen kılıç/silah izi (ribbon trail) ve +7/+8/+9 yükseltme partikülleri.

---

## Faz 2 — 4 Sınıf, Durum Efektleri ve Yerebatan Sarnıcı
### Eklenenler
- 4 oynanabilir sınıf (*Kabadayı*, *Gölge Kurye*, *Sarnıç Büyülüsü*, *Müneccim*) ve `ClassSelectModal.tsx`.
- Durum efektleri motoru (`statusEffects.ts`): Buff/debuff, savunma yok sayan Zehir DoT, Yanma DoT, yavaşlatma, sersemletme, can çalma ve yansıtma.
- **Yerebatan Sarnıcı (9 Katlı Zindan, `dungeonManager.ts`, `yerebatanDungeon.ts`):** 6. katta ücretsiz +%10 şanslı *Sarnıç Usta Demircisi*, 9. katta *Ters Medusa* boss savaşı ve sınıfa özel ödül sandığı.

---

## Faz 1 — Temel Oyun ve Suriçi Meydanı
### Eklenenler
- Suriçi & Yedikule başlangıç haritası, *Kabadayı* sınıfı, 4'lü kombo zinciri ve 1–4 yetenekleri.
- *Fay Metini* dalga mekaniği.
- *Kapalıçarşı Demircisi* (+0→+9, *Kutsama Kağıdı*, *Efsun*) ve *Köşe Bakkalı* (Demli Çay, Türk Kahvesi, Martı Simidi).
- 24 yuvalı envanter, HUD, Minimap ve sıfır bağımlılıklı **Web Audio API** prosedürel ses motoru.
