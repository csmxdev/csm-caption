# CSM Caption v5

- ২২টা caption template, ৬ রকম animation, ৭টা বাংলা font (OFL license, `www/fonts`)
- Filter + Auto Enhance, Adjust (৮টা slider), Transition, Text, Sticker/ছবি, Music, Voiceover
- সব কাজ ফোনেই; server শুধু Whisper caption-এর জন্য

## Code
- `www/captions.js` — template ও animation (প্রিভিউ আর export একই code)
- `www/media.js` — রং, WebGL প্রিভিউ, audio mix
- `www/app.js` — UI ও export
- `native/CsmMediaPlugin.java` — Media3 Transformer

## বসানো
1. সব ফাইল GitHub repo-তে আপলোড করুন (পুরনোগুলোর ওপর)।
2. Secrets: `CF_API_TOKEN`, `CF_ACCOUNT_ID`, `GOOGLE_SERVICES_JSON`, `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `WATERMARK_PIN`
3. Actions > setup > Run workflow, তারপর APK install করুন।
