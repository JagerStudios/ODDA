<p align="center">
  <img src="docs/odda-yatay.svg" alt="ODDA" width="440" />
</p>

<p align="center"><b>Odanı tarayıcıda sıfırdan kur, mobilyaları santim santim yerleştir.</b></p>

<p align="center">
  <a href="https://jagerstudios.github.io/ODDA/">Siteyi aç</a> ·
  <a href="https://github.com/JagerStudios/ODDA/releases">Sürümler</a> ·
  <a href="CHANGELOG.md">Değişiklikler</a> ·
  <a href="CONTRIBUTING.md">Katkı</a>
</p>

![ODDA ile kurulmuş bir oda](docs/ekran.jpg)

## Nasıl çalışır

1. **Giriş:** Nickname ve dört haneli PIN yaz. Yeni nickname boş bir oda açar, kayıtlı olan kaldığın yerden devam eder.
2. **Konum:** Şehrini seç. Saat, mevsim ve canlı hava durumu pencerenin arkasındaki manzarayı ve odanın ışığını belirler. İstersen saati, havayı ve arka plan rengini kendin seçersin.
3. **Oda:** En, boy ve tavan yüksekliğini cm olarak gir, taban ile duvar rengini seç.
4. **Pencere ve kapı:** Hangi duvarda, köşeden kaç cm uzakta olduklarını ayarla.
5. **Mobilya:** Yatak, dolap, mutfak, ışık, halı, kapı, evcil hayvan ve diğerlerini tıklayarak ya da sürükleyerek ekle. Her eşyanın ölçüsü, açısı ve rengi değişir. Lambalar odayı gerçekten aydınlatır.
6. **Uzat, kısalt:** Seçili eşyanın çevresindeki turuncu okları çek. Oklar yerdeki eşyada zemine, asılı eşyada duvara yatar.
7. **Poster ve tablo:** Kendi görselini poster yap ya da on iki ünlü tablodan birini as, çerçevesini seç. Yüklenen görsel tarayıcıda en çok 80 piksellik resme çevrilir, asıl dosya saklanmaz.
8. **Paylaş:** Kamera düğmesi odanın fotoğrafını çeker. Fotoğrafı ya da arka planı boş story'yi Instagram ve WhatsApp'a gönder, galeriye kaydet.

### Klavye

| Tuş | İş |
| --- | --- |
| Ok tuşları | Seçili eşyayı 5 cm taşı (Shift ile 1 cm) |
| R | 90° döndür (Shift ile 15°) |
| Ctrl + D | Çoğalt |
| Delete | Kaldır |
| Ctrl + Z / Ctrl + Y | Geri al / yinele |

## Kayıt

[Sitede](https://jagerstudios.github.io/ODDA/) odalar Supabase'de saklanır, aynı nickname ve PIN ile her cihazdan açılır. Nickname, oda ve seçilen şehir sunucuda durur, site yöneticisi bunları görebilir. Yüklediğin görselin yalnızca piksel hâli gider.

PIN beş kez yanlış girilince hesap bir süre bekletilir. Dört hane yine de güçlü bir koruma değildir, başka yerde kullandığın bir PIN yazma.

Aşağıdaki gibi kendin çalıştırırsan ve Supabase adresi vermezsen odalar yalnızca o tarayıcıda kalır.

## Kendi bilgisayarında çalıştır

```bash
docker run --rm -p 8080:8080 ghcr.io/jagerstudios/odda
```

Sonra `http://localhost:8080` adresini aç. Başka bir cihazdan ya da alan adından açacaksan HTTPS gerekir, tarayıcılar girişte kullanılan şifrelemeyi düz HTTP'de kapatır.

Docker kullanmadan yayınlamak için [son sürümdeki](https://github.com/JagerStudios/ODDA/releases/latest) zip dosyasını herhangi bir statik sunucuya aç.

## Geliştirme

Node.js 22.12 ya da üstü gerekir.

```bash
npm install
npm run dev     # yerel sunucu
npm test        # yerleşim, kayıt ve gökyüzü testleri
npm run build   # dist/ klasörüne derler
```

| Dosya | İçerik |
| --- | --- |
| `src/catalog.js` | Eşya listesi, ölçüler, renkler |
| `src/models.js` | Eşyaların 3D çizimi |
| `src/models-extra.js` | Evcil hayvan, tablo, kapı ve yeni mobilyaların çizimi |
| `src/pixel.js`, `src/art.js` | Görseli piksele çevirme, ünlü tablolar |
| `src/geometry.js` | Yaslama, çakışma, yerleştirme, uzatma |
| `src/handles.js` | Uzatma okları |
| `src/share.js` | Fotoğraf, story ve paylaşma |
| `src/scene.js` | 3D görünüm, ışık, sürükleme |
| `src/window-view.js` | Pencere manzarası, yağmur ve kar |
| `src/sky.js` | Şehir, saat, güneş, hava |
| `src/accounts.js` | Tarayıcıda kalan kullanıcı kayıtları |
| `src/cloud.js` | Supabase'deki kullanıcı kayıtları |
| `src/admin.js` | Yönetici sekmesi |
| `supabase/migrations` | Veritabanı şeması ve erişim kuralları |
| `src/ui.js` | Adımlar ve eşya kartı |

`main` dalına giren her değişiklik GitHub Actions ile GitHub Pages'e yayınlanır. İlk seferde depo ayarlarında **Settings > Pages > Source** seçeneği **GitHub Actions** olmalı.

### Supabase

1. `supabase/migrations` içindeki SQL dosyasını Supabase projesinin **SQL Editor** sayfasında çalıştır.
2. Yönetici hesabını aynı sayfada kur. PIN dört rakam, parola en az 12 karakter olmalı. Yönetici nickname'i SQL dosyasının son satırındadır.

   ```sql
   select odda.setup_admin('nickname', 'PIN', 'parola');
   ```
3. Siteyi `VITE_SUPABASE_URL` ve `VITE_SUPABASE_KEY` (publishable anahtar) değişkenleriyle derle. `service_role` ya da `secret` anahtarını asla kullanma.

Tarayıcı tablolara erişemez, yalnızca `odda_` ile başlayan işlevleri çağırır. Yönetici sekmesi PIN'den ayrı bir parolayla iki saatliğine açılır ve bu denetim veritabanında yapılır.

## Lisans

ODDA [MIT lisansı](LICENSE) ile yayınlanır, © 2026 JagerStudios.

Hava ve şehir verisi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). 3D: [three.js](https://threejs.org/) (MIT). Yazı tipi: [Familjen Grotesk](https://github.com/Familjen-Sthlm/Familjen-Grotesk) (SIL OFL 1.1).

Tablolar telif süresi dolmuş eserlerin piksel hâlleridir. Beşinin görseli The Metropolitan Museum of Art [Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) (CC0) arşivinden.

<p align="center"><img src="docs/odda-kare.svg" alt="ODDA kare logo" width="72" /></p>
