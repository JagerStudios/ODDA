<p align="center">
  <img src="docs/odda-yatay.svg" alt="ODDA" width="440" />
</p>

<p align="center"><b>Odanı tarayıcıda sıfırdan kur, mobilyaları santim santim yerleştir.</b></p>

![ODDA ile kurulmuş bir oda](docs/ekran.jpg)

## Nasıl çalışır

1. **Giriş:** Nickname ve dört haneli PIN yaz. Yeni nickname boş bir oda açar, kayıtlı olan kaldığın yerden devam eder.
2. **Konum:** Şehrini seç. Saat, mevsim ve canlı hava durumu pencerenin arkasındaki manzarayı ve odanın ışığını belirler. İstersen saati, havayı ve arka plan rengini kendin seçersin.
3. **Oda:** En, boy ve tavan yüksekliğini cm olarak gir, taban ile duvar rengini seç.
4. **Pencere ve kapı:** Hangi duvarda, köşeden kaç cm uzakta olduklarını ayarla.
5. **Mobilya:** Yatak, dolap, masa, ışık, perde, spor aleti ve diğerlerini tıklayarak ya da sürükleyerek ekle. Her eşyanın ölçüsü, açısı ve rengi değişir. Lambalar odayı gerçekten aydınlatır.

### Klavye

| Tuş | İş |
| --- | --- |
| Ok tuşları | Seçili eşyayı 5 cm taşı (Shift ile 1 cm) |
| R | 90° döndür (Shift ile 15°) |
| Ctrl + D | Çoğalt |
| Delete | Kaldır |
| Ctrl + Z / Ctrl + Y | Geri al / yinele |

## Kayıt

Odalar kullandığın tarayıcıda saklanır. Sayfayı yenilemek odayı silmez, tarayıcı verilerini temizlemek siler. Başka bir cihaza geçmek için menüden **Oda dosyasını indir**, orada **Oda dosyası yükle**.

PIN aynı tarayıcıyı kullananların odalarını ayırır, güçlü bir koruma değildir. Başka yerde kullandığın bir şifreyi yazma.

## Geliştirme

Node.js 22 gerekir.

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
| `src/geometry.js` | Yaslama, çakışma, yerleştirme |
| `src/scene.js` | 3D görünüm, ışık, sürükleme |
| `src/window-view.js` | Pencere manzarası, yağmur ve kar |
| `src/sky.js` | Şehir, saat, güneş, hava |
| `src/accounts.js` | Kullanıcı ve kayıt katmanı |
| `src/ui.js` | Adımlar ve eşya kartı |

`main` dalına giren her değişiklik GitHub Actions ile GitHub Pages'e yayınlanır. İlk seferde depo ayarlarında **Settings > Pages > Source** seçeneği **GitHub Actions** olmalı.

Hava ve şehir verisi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). 3D: [three.js](https://threejs.org/).

<p align="center"><img src="docs/odda-kare.svg" alt="ODDA kare logo" width="72" /></p>
