# İstanbul Metin2: Suriçi

Klasik **Metin2** oynanış mekaniklerini tarihi **İstanbul (Suriçi, Yedikule, Bakırköy, Rumeli Hisarı Vadisi, Belgrad Ormanı ve Yerebatan Sarnıcı)** atmosferiyle birleştiren, tarayıcı tabanlı 3D aksiyon RPG oyunu.

Tamamen prosedürel **Three.js + Canvas2D + Web Audio API** teknolojileriyle geliştirilmiştir; çalışma zamanında harici görsel, ses veya 3D model dosyası gerektirmez.

---

## Özellikler (Faz Bazlı)

### Faz 1 — Çekirdek Oynanış ve Suriçi Meydanı
- **Suriçi & Yedikule Haritası:** Güvenli meydan (25m yarıçap), çevre av alanları ve güneyde Marmara sahil şeridi (`220m × 220m`).
- **Kabadayı (Savaşçı):** Yakın dövüş odaklı temel sınıf, **4'lü kombo zinciri** (1.0x → 1.0x → 1.15x → 1.45x + 4. vuruşta geri savurma) ve **1–4 yetenekleri** (*Boğaz Rüzgârı*, *Çarşı Dönüşü*, *Üç Yönlü Kesme*, *Hamle*).
- **Fay Metini Dalgaları:** Hasar eşiklerinde muhafız dalgaları çağıran Metin taşları.
- **Kapalıçarşı Demircisi (+0 → +9):** Artan hasar ve parlama kademeleri (*Gümüş +7*, *Safir +8*, *Altın-Kızıl +9*), kırılmayı önleyip bir kademe düşüren **Kutsama Kağıdı** ve silah bonuslarını yenileyen **Efsun** (*Ortalama Zarar*, *Kritik*, *Max HP*, *Saldırı Hızı*, *Beceri Hasarı*).
- **Köşe Bakkalı & Tüketilebilirler:** Demli Çay (`Q`), Türk Kahvesi (`F`), Martı Simidi (`R`) ve yükseltme/etkinlik eşyaları.
- **24 Yuvalı Envanter, HUD & Minimap:** Ekipman yönetimi, canlı isim plakaları, hasar sayıları, yerden loot toplama (`Z`) ve mini harita radarı.
- **Web Audio API Prosedürel Ses Motoru:** Harici ses dosyası kullanmadan kılıç savurma, çan sesi, vuruş/kritik efektleri ve diğer oyun seslerini gerçek zamanlı üreten sentezleyici (`src/core/audio.ts`).

### Faz 2 — 4 Sınıf, Durum Efektleri ve Yerebatan Sarnıcı
- **4 Oynanabilir Sınıf:**
  | Sınıf | Arketip | Silah | Rol | Yetenekler (1–4) |
  | :--- | :--- | :--- | :--- | :--- |
  | **Kabadayı** | Savaşçı | Dolunay Yatağanı | Yakın dövüş & dayanıklı ön cephe | Boğaz Rüzgârı, Çarşı Dönüşü, Üç Yönlü Kesme, Hamle |
  | **Gölge Kurye** | Ninja | Gölge Hançeri (Çift) | Yüksek hız, görünmezlik & zehir | Sis Perdesi, Suikast, Bıçak Çevirme, Zehirli Bulut |
  | **Sarnıç Büyülüsü** | Sura | Sarnıç Kılıcı | Hibrit büyü, can çalma & yansıtma | Sarnıç Alevi, Sur Kalkanı, Parmak Darbesi, Sarnıç Hortumu |
  | **Müneccim** | Şaman | Bakır Çan / Asa | Menzilli büyü, kalkan & yanma DoT | Nazar Kalkanı, Bereket, Boğaz Kükremesi, Şimşek ve Tütsü |
- **Durum Efektleri Motoru (`src/core/statusEffects.ts`):** Güçlendirmeler (*Boğaz Rüzgârı*, *Sis Perdesi*, *Sarnıç Alevi*, *Sur Kalkanı*, *Nazar Kalkanı*, *Bereket*, balıkçılık buff'ları) ve zayıflatmalar (savunma yok sayan **Zehir DoT**, **Yanma DoT**, **Yavaşlatma**, **Sersemletme**).
- **Yerebatan Sarnıcı (9 Katlı Zindan):**
  1. *Sığ Su Kemeri* — Eşik Fay Metini
  2. *Yosunlu Sütunlar* — 18 Boğulmuş Asker
  3. *Ağlayan Sütun* — 12 mob + Sarnıç Subayı
  4. *Yankı Odası* — 6 dk süreli; Yankı Metini sonrası 6 Serap Metini içinden turkuaz parıltılı gerçeği bulma
  5. *Beş Bizans Mührü* — 12 dk süreli; Bakır Kilit Taşı ile 5 Antik Su Mührü açma
  6. *Kemerli Demir Ocağı* — 8 mob + Karanlık Kaptan sonrası **Sarnıç Usta Demircisi** (1 ücretsiz, +%10 şanslı yükseltme)
  7. *Çatlak Dehliz* — Eski Sarnıç Sandığı (%35 şans, 4. sandıkta garanti *Gerçek Ters Su Haritası*)
  8. *Gorgon Geçidi* — Taşlaşmış Muhafızlardan Medusa Anahtarı (%9 şans, 22. kesimde garanti)
  9. *Ters Medusa Mahzeni* — Final boss **Ters Medusa** (Taş Bakışı konik telgraf saldırısı & Sarnıç Girdabı) ve sınıfa özel Medusa ödül silahı sandığı

### Faz 3 — Grafik Motoru ve Mimari
- **Kamera & Render:** `FOV 44`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `SRGBColorSpace` renk uzayı.
- **Atmosfer & Post-Processing:** Altın saat (sunset) / gece (night) gökyüzü kubbesi, `FogExp2` derinlik sisi, seçici `UnrealBloomPass` (eşik `0.90` — binalar patlamadan fener, meşale, Metin ve +7/+8/+9 silahlar parlar).
- **Arazi & Dokular:** 4 kanallı doku karıştırmalı (splatting) arazi gölgelendiricisi (`100×100` yükseklik ağı), prosedürel PBR normal/roughness/AO dokuları.
- **İstanbul Mimarisi & GeoJSON Yükleyici:** Prosedürel Osmanlı ve Bizans yapıları ile `osmLoader.ts` tabanlı harita veri yükleme altyapısı.
- **Silah İzleri & Yükseltme Parçacıkları:** Kılıç/silah izi (ribbon trail), +7 gümüş / +8 safir / +9 altın-kızıl yükselen partiküller ve **Grafik Kalitesi** seçici (`Düşük` / `Orta` / `Yüksek`).

### Faz 4 — Metin2 Klasik İlerleme Sistemleri
- **Osmanlı Küheylanı (Zırhlı At):** Seyis üzerinden Lv.5'te ücretsiz veya 2.000 Yang'a açılır (`H` ile bin/in). +%45 hareket hızı, +%15 DEF, 1.25x saldırı hızı ve iki at becerisi: `5` *At Üstü Vuruş* (8m atılma + 1.5s stun), `6` *Güç Dalgası* (5m çevre savurma).
- **Beceri Evrimi (`K`):** `Lv.1–17` → `M1–M10` (Beceri Kitabı / BK: %45 başarı, *Münzevi Tavsiyesi* ile %100) → `G1–G10` → `P` (Ruh Taşı: %40 başarı, her deneme `-1000` Derece; çarpan `2.65x`).
- **Derece Sistemi:** `-20.000` (*Zalim*) ↔ `+20.000` (*Kahraman*, +%10 eşya düşme bonusu).
- **3 Yuvalı Zihin Taşı Soketleme:** Silah taşları (*Öldürücü Darbe*, *Kavrama*, *Canavardan Koruyan*) ve zırh taşları (*Savunma*, *Hız*, *Yaşam*); %55 ekleme şansı, kırık taş parçalarını temizlemek için **Taş Sanatı Kitabı**.
- **Suriçi Arkeoloğu (4 Aşama, Kalıcı Bonuslar):**
  1. *Sur Muhafızlarının Sırrı* (5 Mühür) → +%10 Hareket Hızı
  2. *Bizans Yazıtları* (8 Yazıt) → +%8 Saldırı Hızı
  3. *Yerebatan Kalıntıları* (10 Kalıntı) → +60 Savunma
  4. *Boğaz'ın Kadim Kristali* (10 Kristal) → +50 ATK & +50 MAG
  (%70 başarı, *Arkeolog İksiri* ile %100).
- **Boğaz Balıkçılığı (`F5`):** Sahil iskelesinde `Space` ile olta atma/çekme; *İstavrit*, *Lüfer* ve *İstiridye* (açıldığında %50 boş, %25 **Beyaz İnci**, %15 **Mavi İnci**, %10 **Kırmızı İnci** — +7/+8/+9 yükseltmelerde +%15 şans desteği).
- **Sistem Sohbet Günlüğü & Klasik Ölüm Ekranı:** Tonlanmış sistem/loot/balıkçılık/pazar/görev kayıtları; ölümde *Burada Yeniden Başla (%35 HP)* veya *Şehirde Yeniden Başla (%100 HP)*.
- **LocalStorage Kayıt Sistemi:** `v5` anahtarı (`istanbul_metin2_surici_save_v5`) ve eski `v4` kayıtlarından (`istanbul_metin2_surici_save_v4`) otomatik veri göçü.

### Faz 5 — Çoklu Bölge, 30 Lv Silahlar, Pazar ve Görevler
- **Çoklu Harita (`ZoneManager`) & Vapur Kaptanı:**
  - *Suriçi Meydanı* (`Lv.1–18`, ücretsiz)
  - *Bakırköy–Yedikule (2. Köy)* (`Lv.18–35`, 500 Yang, `240m × 240m`)
  - *Rumeli Hisarı Vadisi* (`Lv.30–55`, 2.000 Yang, adalar & taş köprüler)
  - *Belgrad Ormanı (Kızıl Orman)* (`Lv.55–85`, 5.000 Yang, antik su kemeri)
  - *Yerebatan Sarnıcı* (9 kat zindan)
- **30 Lv Özel Silahlar (`src/core/specialWeapons.ts`):** *Boğaz Dolunayı*, *Kırmızı Demir Yatağan*, *Siyah Yaprak Hançeri*, *Antik Bakır Çan*. Box-Muller Gaussian dağılımlı **ters orantılı Ortalama Zarar (`-30..+60`) / Beceri Hasarı (`-25..+30`)** mekaniği.
- **Kapalıçarşı Pazar Sistemi (`src/core/marketSystem.ts`):** Suriçi meydanında oyuncu tezgâhı kurma, gerçekçi piyasa fiyatlandırması, pazarlık balonları olan AI alıcılar (`1x` / `5x` hızlandırma) ve meydanda sabit **5 AI tezgâhı** (*BK & Taş Pazarı*, *Dolunaycı Dayı*, *İnci & Efsun*, *Suriçi Demir Ticaret*, *Balıkçı Hali*).
- **Parşömen Görev Sistemi (`N`):** 6 ana hikâye görevi (*Suriçi'nin Çağrısı* → *İstanbul'un Muhafızı*) ve Lv.5/10/15/20/25/30/40/50 kademelerinde iki seçenekli **Av Görevleri** (+%25 XP, Yang, BK).

### Grafik Yükseltmesi & 3D Animasyon Stüdyosu (2026-12-29)
- **Seamless PBR Dokular:** Kenar uyumlu (seamless) döşenen Arnavut kaldırımı, Bizans duvarı, Osmanlı mermeri, kiremit, ahşap, sıva, kurşun kubbe ve su normal haritaları; genişleme haritaları için nötr gri tonlu makro gürültü ve `terrain.ts` için ayrı RGB makro varyasyon dokusu.
- **Gökyüzü, Su & Doğa Efektleri:** Sürüklenen fBm bulutlar, güneş halesi (Mie scattering), gece hilal ve yıldızlar, ışık huzmeleri; dalgalanan Fresnel kıyı ve sarnıç su gölgelendiricileri; Belgrad Ormanı'nda düşen sonbahar yaprakları (`InstancedMesh`), Suriçi'nde süzülen altın toz zerrecikleri.
- **14 Örnekli HDR Çift Çekirdekli Ribbon Trail:** Dış alfa parıltısı + parlak iç çekirdekten oluşan kılıç izleri, vuruş yıldız parlamaları, yer şok dalgaları ve yıldırım/girdap efektleri.
- **Eklemli 4 Sınıf & Binek Rig'leri:** Omuz/baş/gövde ve çift parçalı pelerin animasyonları, çift hançer izi, demirci örs/çekiç ve olta prop'ları; eklemli bacaklı ve yeleli zırhlı at; `computeMedusaPose()` ile animasyonlu Ters Medusa.
- **3D Animasyon Stüdyosu (`F7`):** Ekran ortasını kapatmayan sağa yaslı yarı saydam panel; sınıf seçici, silah parlama seviyesi (`+0`, `+7`, `+8`, `+9`), tüm temel/kombo/yetenek/at/diğer animasyonlar, oynat/duraklat/döngü, hız (`0.25x`, `0.5x`, `1x`, `1.5x`) ve kamera ön ayarları (*Yakın*, *Ön*, *Yan*, *Arka*, *Omuz*). Sınıf seçim ekranından **3D Animasyonları İzle** butonuyla tek tıkla açılabilir.

### 2000'ler Tarihi İstanbul Haritası (2026-12-30)
- **Gerçek Koordinatlı Suriçi Veri Seti (`ISTANBUL_2000S_MAP_DATA`):** `41.0106°N, 28.9680°E` merkezli, `0.22` ölçekli (yaklaşık 1 oyun metresi ≈ 4.55 gerçek metre) WGS84 GeoJSON yeniden kurgulaması (`src/world/data/istanbul2000sGeoJson.ts`):
  - **114 yapı** (`bedesten: 2`, `han: 10`, `bazaar: 15`, `gate: 4`, `mosque: 4`, `firetower: 1`, `column: 1`, `domed: 5`, `house: 61`, `wall: 6`, `tower: 5`)
  - **13 yol** (Divanyolu `avenue`, T1 `tram`, 7 `cobble`, 4 `dirt`)
  - **15 isimlendirilmiş simge nokta** (*Kapalıçarşı*, *Cevahir & Sandal Bedestenleri*, *Nuruosmaniye & Beyazıt Camii*, *Beyazıt Yangın Kulesi*, *Çemberlitaş Sütunu*, *Divanyolu / T1* durakları vb.)
  - **27 sokak yaşamı prop'u** (mavi-beyaz emaye sokak tabelaları, kırmızı camlı simit arabaları, sarı 2000'ler taksileri, PTT telefon kulübeleri, İETT T1 durakları, çay ocağı köşeleri, yeşil döküm çöp kutuları ve animasyonlu 2 vagonlu **T1** tramvayı).
- **Suriçi 3D Mimari & Boğaz Silüeti:** `THREE.Shape` + `ExtrudeGeometry` poligon yükseltmeleri, katener hatlı ve duraklarda duraksayan **T1 Zeytinburnu–Kabataş** tramvayı, porfir çemberli **Çemberlitaş Sütunu**, sekizgen **Beyazıt Yangın Kulesi**, güney ufukta **Kız Kulesi**, **Galata Kulesi**, ışıklandırılmış **Boğaziçi Köprüsü** ve seyreden beyaz-sarı **Şehir Hatları vapuru**.
- **Dış Bölgelerde 2000'ler İstanbul Atmosferi:**
  - *Bakırköy–Yedikule:* **Kennedy Caddesi** sahil şeridi, **Altınkapı / Yedikule Gazhanesi** vurguları, park hâlinde sarı taksi, simit arabası, mavi-beyaz tabelalar ve açıkta vapur.
  - *Rumeli Hisarı Vadisi:* Kuzey ufukta **Boğaziçi / Fatih Sultan Mehmet Asma Köprüsü**, **Boğaz Çay Bahçesi** (kareli alçak masalar, tabureler, semaver, ip ışıklar), sahil tabelaları ve vapur.
  - *Belgrad Ormanı:* **Mağlova / Valide Sultan Kemeri** plaketi (`MİMAR SİNAN · 1563`), taş oyma **Orman Çeşmesi**, ahşap `BELGRAD ORMANI` parkur tabelası ve piknik masaları.
- **HiDPI Suriçi MiniMap Radarı (`src/ui/MiniMap.tsx`):** `ISTANBUL_2000S_MAP_DATA` üzerinden çizilen gerçek 114 yapı poligonu, yol ağı, kesikli kızıl-altın **T1 tramvay hattı**, simge işaretleri ve `getDistrictAt(x, z)` ile canlı semt başlığı (*Kapalıçarşı Meydanı*, *Divanyolu Caddesi*, *Suriçi İskele / Sahil* vb.).
- **Veri Kaynağı Şeffaflık Notu:** Canlı Overpass API sorguları geliştirme ortamında denendi ancak erişilemedi (`overpass-api.de`: bağlantı reddedildi, `overpass.kumi.systems`: HTTP 504 zaman aşımı). Bu nedenle yerleşik veri seti **`source: 'curated-historic'`** olarak açıkça etiketlenmiştir ve çalışma zamanında sıfır harici ağ isteği yapar. Geliştiriciler `parseOsmGeoJson(...)` üzerinden kendi canlı OpenStreetMap GeoJSON verilerini yükleyebilir.

---

## Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js** 18+ (önerilen 22)
- **npm** (veya Bun)

### Komutlar
```bash
# Bağımlılıkları yükle
npm install

# Geliştirme sunucusunu başlat (http://127.0.0.1:5173)
npm run dev

# TypeScript tip kontrolü
npx tsc --noEmit

# Birim testlerini çalıştır (Vitest)
npm run test

# Üretim derlemesi oluştur (dist/)
npm run build

# Üretim derlemesini yerel Node sunucusuyla sun (varsayılan port 8080)
npm start
```

---

## Kontroller

| Tuş / İşlem | İşlev |
| :--- | :--- |
| `WASD` | Hareket (kamera yönüne göre) |
| `Sağ Tık + Sürükle` | Kamera döndürme (orbit) |
| `Fare Tekerleği` | Kamera yakınlaştırma / uzaklaştırma (zoom) |
| `Space` / `Sol Tık` | Saldırı / 4'lü kombo / Balıkçılıkta olta at & çek |
| `1` – `4` | Aktif sınıfın 4 yeteneği |
| `5` – `6` | Zırhlı at yetenekleri (*At Üstü Vuruş*, *Güç Dalgası*) |
| `H` | Ata bin / Attan in |
| `E` | Yakındaki NPC / Antik Su Mührü / Gorgon Sütunu / Pazar tezgâhı etkileşimi |
| `Z` | Yerdeki ganimeti (loot) topla |
| `Q` / `F` / `R` | Demli Çay / Türk Kahvesi / Martı Simidi tüket |
| `I` | Envanter |
| `K` | Beceriler ve Derece ekranı |
| `N` | Parşömen Görevler paneli |
| `F5` | Boğaz Balıkçılığı modunu aç / kapat |
| `F7` | **3D Animasyon Stüdyosu** panelini aç / kapat |
| `Esc` | Açık pencereyi veya animasyon stüdyosunu kapat |

---

## Proje Mimarisi

```text
istanbul-metin2-surici/
├── index.html                        # Türkçe uygulama girişi ve başlık
├── package.json                      # Komutlar ve bağımlılıklar (React 18, Three.js 0.170, Vite 6, Vitest 2)
├── server.js                         # Üretim (dist/) statik HTTP sunucusu
├── tsconfig.json                     # TypeScript yapılandırması
├── vite.config.ts                    # Vite derleme ve geliştirme sunucusu ayarları
├── vitest.config.ts                  # Vitest test yapılandırması
├── README.md                         # Proje dokümantasyonu (Türkçe)
├── CHANGELOG.md                      # Sürüm ve faz günlüğü (Türkçe)
└── src/
    ├── main.tsx                      # React kök giriş noktası
    ├── App.tsx                       # Ana uygulama, kısayollar ve modal yönetimi
    ├── index.css                     # Koyu bronz/altın klasik Metin2 arayüz stilleri
    ├── types/
    │   └── game.ts                   # Tüm oyun tipleri ve sabitler
    ├── core/                         # Saf, Three.js'ten bağımsız oyun mantığı
    │   ├── audio.ts                  # Web Audio API prosedürel ses sentezleyici
    │   ├── biologist.ts              # 4 aşamalı Suriçi Arkeoloğu sistemi
    │   ├── classes.ts                # 4 sınıf tanımları, başlangıç ve Medusa silahları
    │   ├── combat.ts                 # Hasar, kritik, sırt açısı, lifesteal, yansıtma, XP
    │   ├── dungeonManager.ts         # 9 katlı Yerebatan Sarnıcı durum makinesi
    │   ├── fishing.ts                # Boğaz balıkçılığı ve istiridye→inci olasılıkları
    │   ├── marketSystem.ts           # Kapalıçarşı fiyatlama, AI alıcılar ve 5 AI tezgâh
    │   ├── questManager.ts           # 6 ana görev ve kademeli av görevleri
    │   ├── saveManager.ts            # LocalStorage v5 kayıt & v4→v5 göçü
    │   ├── skillProgression.ts       # 1-17→M→G→P evrimi, BK/Ruh Taşı ve Derece
    │   ├── sockets.ts                # 3 yuvalı Zihin Taşı ve Taş Sanatı Kitabı
    │   ├── specialWeapons.ts         # 30 Lv silahlar (ters orantılı Gaussian statlar)
    │   ├── statusEffects.ts          # Buff/debuff, zehir/yanma DoT, sersemletme
    │   ├── upgrade.ts                # +0→+9 Demirci, Kutsama Kağıdı, Efsun, Bakkal kataloğu
    │   └── __tests__/                # Birim testleri (classes, combat, dungeon, phase4, phase5, upgrade)
    ├── entities/                     # 3D varlıklar, animasyonlar ve görsel efektler
    │   ├── bossAI.ts                 # Ters Medusa yapay zekâsı ve computeMedusaPose()
    │   ├── entityManager.ts          # GameEngine, eklemli rig'ler ve 3D Animasyon Stüdyosu API
    │   ├── mountSystem.ts            # Osmanlı Küheylanı 3D modeli ve animasyonları
    │   └── vfx.ts                    # HDR çift çekirdekli ribbon trail, hit flash, ripple, yıldırım, girdap
    ├── world/                        # 3D dünyalar, arazi, atmosfer ve dokular
    │   ├── atmosphere.ts             # Sky dome, bulutlar, ACES, gölgeler ve UnrealBloomPass
    │   ├── istanbulArchitecture.ts   # Şadırvan, Kapalıçarşı, cumbalı evler, cami silüeti, kayıklar
    │   ├── istanbulScene.ts          # Suriçi ana sahne, NPC koordinatları ve sahne yönetimi
    │   ├── osmLoader.ts              # Harita GeoJSON yükleyici ve yapılar
    │   ├── terrain.ts                # 4 kanallı doku karıştırmalı arazi ve yükseklik hesabı
    │   ├── textures.ts               # Prosedürel PBR ve seamless Canvas2D dokular
    │   ├── yerebatanDungeon.ts       # 9 katlı Yerebatan Sarnıcı 3D sahnesi
    │   ├── zoneManager.ts            # Dinamik bölge yükleme ve GPU bellek temizliği
    │   ├── data/
    │   │   └── istanbul2000sGeoJson.ts # Kürasyonlu Tarihi İstanbul WGS84 GeoJSON (114 yapı, 13 yol, 15 simge, 27 prop)
    │   ├── zones/
    │   │   ├── zoneTypes.ts          # Ortak bölge arayüzleri ve Vapur Kaptanı mesh'i
    │   │   ├── bakirkoyYedikuleZone.ts # Bakırköy–Yedikule (Kennedy Cd., Altınkapı/Gazhane, vapur)
    │   │   ├── rumeliVadisiZone.ts   # Rumeli Hisarı Vadisi (Asma köprü, Boğaz Çay Bahçesi, vapur)
    │   │   └── belgradOrmaniZone.ts  # Belgrad Ormanı (Valide Sultan Kemeri, Orman Çeşmesi)
    │   └── __tests__/
    │       ├── osmLoader.test.ts     # GeoJSON projeksiyon, çarpışma/koridor ve semt testleri
    │       └── terrain.test.ts       # Arazi yükseklik ve sınır testleri
    └── ui/                           # React HUD ve pencereler
        ├── HudOverlay.tsx            # Ana HUD, karakter kartı, hızlı butonlar, hedef barı
        ├── SkillBar.tsx              # Alt yetenek ve tüketilebilir çubuğu
        ├── MiniMap.tsx               # Sağ üst HiDPI mini harita radarı (114 poligon, T1 hattı, canlı semt)
        ├── SystemChatLog.tsx         # Sistem/loot/pazar/görev sohbet günlüğü
        ├── ClassSelectModal.tsx      # 4 sınıf seçim ve 3D Animasyon başlatma ekranı
        ├── AnimationShowcaseModal.tsx # F7 3D Animasyon Stüdyosu paneli
        ├── InventoryModal.tsx        # 24 yuvalı envanter ve Zihin Taşı soketleme
        ├── BlacksmithModal.tsx       # +0→+9 Demirci, Kutsama Kağıdı, Efsun, İnci desteği
        ├── ShopModal.tsx             # Köşe Bakkalı
        ├── SkillsModal.tsx           # Beceriler (K) ve Derece penceresi
        ├── StableModal.tsx           # Seyis / Osmanlı Küheylanı
        ├── ArchaeologistModal.tsx    # 4 aşamalı Suriçi Arkeoloğu
        ├── FishermanModal.tsx        # Boğaz Balıkçısı
        ├── FerryModal.tsx            # Vapur Kaptanı bölge geçişi
        ├── PlayerStallModal.tsx      # Oyuncu pazar tezgâhı yönetimi
        ├── AiStallModal.tsx          # AI pazar tezgâhları
        ├── QuestPanel.tsx            # Parşömen Görevler (N)
        ├── DungeonGateModal.tsx      # Yerebatan Sarnıcı girişi
        ├── DungeonHud.tsx            # Zindan kat/hedef/süre ve boss arayüzü
        └── DeathModal.tsx            # Klasik ölüm ve yeniden doğma ekranı
```

---

## Test ve Doğrulama

- **Birim testleri:** `src/core/__tests__/` (`classes`, `combat`, `dungeon`, `phase4`, `phase5`, `upgrade`) ve `src/world/__tests__/` (`osmLoader`, `terrain`) altında Vitest ile çalışır.
- **Son doğrulanan durum (2026-12-30 — 2000'ler Tarihi İstanbul Haritası):**
  - `npx tsc --noEmit`: 0 hata
  - `npm run test`: **8/8 test dosyası, 50/50 test geçti**
  - `npm run build`: Temiz üretim derlemesi (`dist/assets/index-4zdF967K.css` 39.05 kB, `dist/assets/index-DVOPIogY.js` 1,267.38 kB)
  - Canlı Headless Chromium WebGL doğrulaması: Suriçi meydanı, Divanyolu/T1 tramvay, güney iskele silüeti, kuşbakışı görünüm, Bakırköy–Yedikule, Rumeli Hisarı Vadisi, Yerebatan Sarnıcı (Kat 1 & Kat 9) ve 3D Animasyon Stüdyosu sahnelerinde **0 konsol hatası, 0 WebGL/shader uyarısı, 0 sayfa hatası**.

