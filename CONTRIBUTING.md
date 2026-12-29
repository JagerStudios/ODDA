# Katkı

Hata ve öneriler için [issue aç](https://github.com/JagerStudios/ODDA/issues/new/choose). Büyük bir değişikliğe başlamadan önce de issue açıp ne yapmak istediğini yaz.

## Kod göndermek

1. Depoyu fork'la, `main` dalından yeni bir dal aç.
2. `npm ci` ile kur, `npm run dev` ile çalıştır.
3. `npm test` ve `npm run build` hatasız bitsin.
4. Pull request aç. Görünen bir şey değiştiyse ekran görüntüsü ekle.

Yeni eşya eklerken ölçü ve renkler `src/catalog.js`, 3D çizim `src/models.js` dosyasına girer. Eşyayı en küçük ve en büyük ölçüsünde de dene.

Gönderdiğin katkı projenin [MIT lisansı](LICENSE) ile yayınlanır.

## Sürüm çıkarmak

1. `npm version <yeni sürüm> --no-git-tag-version` ile numarayı yükselt.
2. `CHANGELOG.md` dosyasına `## <yeni sürüm>` başlığını ve değişiklikleri ekle.
3. Değişiklik `main` dalına girince Actions sayfasından **Sürüm çıkar** iş akışını `main` dalında çalıştır.

İş akışı testleri çalıştırır, konteyner paketini yükler, etiketi ve GitHub sürümünü oluşturur.
