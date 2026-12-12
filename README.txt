Elyaro Energy — hazır nəticələr versiyası (Vercel üçün)

- Server və ML yoxdur: A binasının v3 dataseti (Dataset_2025_ENERGY_AI_HACKATHON_v3.xlsx + avadanlıq faylı)
  əvvəlcədən analiz olunub, bütün cavablar static-api/ qovluğundadır.
- Sayt açılanda Data bölməsində fayllar yüklənmiş görünür və nəticə dərhal göstərilir (12 dövr, 40 347 kVt·saat, 5 043 AZN).
- Bütün bölmələr, 3D model, Excel/CSV/PDF yükləmələri işləyir.
- Başqa fayl seçilsə, sayt onu analiz etmir və bunu bildirir. Real Telegram/email və AI (LLM) bu versiyada bağlıdır.

Vercel-də qaldırmaq:
  cd elyaro-vercel
  npx vercel --prod
(ətraflı addımlar söhbətdə)

Lokal baxmaq: python -m http.server 8080  ->  http://127.0.0.1:8080
