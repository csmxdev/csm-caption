# CSM Caption: সহজ সেটআপ (terminal লাগবে না)

## ১. কোড তোলা
github.com > New repository (নাম: csm-caption) > "uploading an existing file"।
zip Extract করে ভেতরের **সব** ফাইল-ফোল্ডার (`.github` সহ) টেনে ছেড়ে দিন > Commit changes।

## ২. Secret (repo > Settings > Secrets and variables > Actions)
| Name | কোথায় পাবেন |
|---|---|
| CF_ACCOUNT_ID | Cloudflare > Workers & Pages (ডান পাশে) |
| CF_API_TOKEN | Cloudflare > My Profile > API Tokens > "Edit Cloudflare Workers" টেমপ্লেট, সাথে Account > Workers AI > Read যোগ করুন |
| CLOUDINARY_CLOUD / KEY / SECRET | Cloudinary > Settings > API Keys |
| GH_PAT | GitHub > Settings > Developer settings > Fine-grained tokens: শুধু এই repo, Actions = Read and write |
| APP_KEY | নিজের বানানো লম্বা পাসওয়ার্ড |

## ৩. এক বোতাম
Actions > setup > Run workflow। সবুজ টিক এলে নিচের Artifacts থেকে APK নামান।

## ৪. অ্যাপ
প্রথমবার শুধু App key (APP_KEY) দিন। Worker URL আগে থেকেই বসানো থাকবে।
