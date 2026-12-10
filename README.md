# AI Studio

Tek sayfalık Türkçe NVIDIA sohbet uygulaması. Varsayılan giriş şifresi: `şifre`.

## Çalıştırma

Node.js 20+ gereklidir. `npm start` ile sunucuyu başlatın. Yerel HTTP testinde `SECURE_COOKIE=false npm start` kullanın ve http://localhost:3000 adresini açın. Üretimde HTTPS kullanın.

Giriş yaptıktan sonra **API ayarları** bölümüne NVIDIA anahtarınızı ve NVIDIA Build'de görünen model kimliğini girin. Anahtar yalnızca sunucu oturumunun belleğinde tutulur, depoya yazılmaz. Oturum 8 saat sonra veya sunucu yeniden başlatılınca sona erer.

## Hosting ortam değişkenleri

- `SITE_PASSWORD`: varsayılan `şifre`; halka açık kullanımda güçlü bir değer belirleyin.
- `NVIDIA_API_KEY`: isteğe bağlı kalıcı anahtar; hosting secret ayarına girin.
- `NVIDIA_MODEL`: isteğe bağlı model kimliği.
- `PORT`: varsayılan 3000.

GitHub Pages yalnızca statik dosya sunar; güvenli giriş ve API bağlantısı için Node.js destekli hosting gerekir. Mesajlar sayfa açık olduğu sürece tutulur. NVIDIA kendi kullanım limitlerini uygular. Uygulama ChatGPT/Codex sohbetini devralmaz veya proje dosyalarını otomatik düzenlemez.
