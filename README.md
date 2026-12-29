# CSM Caption v3 — সব এখন লোকালি

## কী বদলালো
আগের ভার্সনে ভিডিও পুরোটা আপলোড হতো, caption আর final render **GitHub Actions + Cloudinary**-তে হতো।
এখন:
- **অডিও বের করা হয় ফোনেই** (ffmpeg locally) — শুধু ৩০ সেকেন্ডের ছোট ছোট অডিও chunk সার্ভারে যায়।
- **সার্ভার (Cloudflare Worker) শুধু caption বানানোর জন্য** — অডিও chunk নেয়, Whisper AI চালায়, শব্দের timing (JSON) ফেরত দেয়। সরাসরি, কোনো polling/GitHub job লাগে না।
- **Font (default/custom) ও final video export — পুরোটাই ফোনে, ffmpeg দিয়ে।** ইন্টারনেট ছাড়াই export/trim/speed/crop/filter/logo/caption-burn কাজ করবে (শুধু "AI Caption" বাটনের জন্য ইন্টারনেট লাগবে)।
- Cloudinary আর লাগে না, GitHub repo-secret হিসেবে GH_TOKEN/Cloudinary কিছুই লাগে না।

## বসানো
1. zip Extract করুন।
2. GitHub repo > Add file > Upload files > ভেতরের সব ফাইল-ফোল্ডার টেনে দিন > Commit।
3. Repo Settings > Secrets and variables > Actions-এ এই তিনটা secret দিন:
   - `CF_API_TOKEN` (Cloudflare API token — Workers Scripts + Workers AI এডিট পারমিশন সহ)
   - `CF_ACCOUNT_ID` (Cloudflare account id)
   - `APP_KEY` (আপনার নিজের বানানো app password/key)
4. Actions > setup > Run workflow। (এটা Worker deploy করবে আর APK বানাবে)
5. APK নামিয়ে ফোনে install করুন, app খুলে `APP_KEY` দিয়ে unlock করুন।

## নোট (গুরুত্বপূর্ণ)
- এই পরিবর্তনটা বড় — ffmpeg এখন সরাসরি অ্যাপের ভেতরে (native Android) বান্ডেল করা। আসল `FFmpegKit` লাইব্রেরি ২০২৫ সালে বন্ধ হয়ে গেছে, তাই এখানে একটা actively-maintained Maven Central fork (`com.moizhassan.ffmpeg:ffmpeg-kit-16kb`) ব্যবহার করা হয়েছে (`.github/workflows/setup.yml`-এ)। যদি কোনো কারণে `./gradlew assembleDebug` এই dependency resolve করতে ব্যর্থ হয় (Actions log-এ লাল এরর), শুধু ঐ একটা লাইন বদলে অন্য কোনো `com.arthenica.ffmpegkit`-compatible AAR বসালেই চলবে।
- APK-এর সাইজ আগের চেয়ে বড় হবে (ffmpeg বান্ডেল হওয়ায়, আনুমানিক ১৫-৩০MB বেশি)।
- Render/export এখন ফোনের CPU দিয়ে হয়, তাই পুরনো/কম শক্তির ফোনে আগের (সার্ভারে render হওয়া) চেয়ে ধীরে হতে পারে — কিন্তু ইন্টারনেট ছাড়াই চলবে।
- এটা আমি compile/test করে দেখতে পারিনি (এখানে Android build environment নেই) — তাই প্রথমবার build/install করে একটা ছোট ভিডিওতে টেস্ট করুন। কোনো gradle error বা app crash হলে Actions log বা logcat আমাকে দিলে ঠিক করে দেব।
