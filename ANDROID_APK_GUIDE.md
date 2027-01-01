# Build AIVANTA Android APK (Free via GitHub Actions)

## Important Note
AIVANTA sends AI questions to a secure server route (`/api/chat`) so your Gemini API key is never exposed inside the app. For AI chat replies to work inside the Android APK, publish AIVANTA first to get your live `https://` URL and pass it when running the workflow.

## English Steps
1. **Publish AIVANTA** in AI Studio to get your public `https://` app URL.
2. Click the **GitHub** button in AI Studio to push this project to your GitHub repository.
3. Open your repo on GitHub → click the **Actions** tab → select **Build AIVANTA Android APK**.
4. Click **Run workflow**, paste your published AIVANTA `https://` URL into `live_url`, and click **Run workflow**.
5. Wait ~3–4 minutes for the build to finish, then open the completed run and download **AIVANTA-Android-APK** (contains `app-debug.apk`).
6. Transfer `app-debug.apk` to your Android phone and tap it to install!

## বাংলায় ধাপগুলো
1. প্রথমে AI Studio থেকে **Publish** করে আপনার AIVANTA অ্যাপের লাইভ `https://` লিংকটি নিন।
2. AI Studio-এর **GitHub** বাটনে ক্লিক করে প্রজেক্টটি আপনার GitHub অ্যাকাউন্টে পুশ করুন।
3. GitHub-এ আপনার রিপোজিটরি খুলে **Actions** ট্যাবে যান এবং **Build AIVANTA Android APK** সিলেক্ট করুন।
4. **Run workflow** বাটনে ক্লিক করুন, `live_url` ঘরে আপনার পাবলিশ করা `https://` লিংকটি পেস্ট করে আবার **Run workflow** চাপুন।
5. ৩–৪ মিনিট পর বিল্ড শেষ হলে নিচ থেকে **AIVANTA-Android-APK** ফাইলটি ডাউনলোড করুন (ভেতরে `app-debug.apk` থাকবে)।
6. `.apk` ফাইলটি আপনার Android ফোনে নিয়ে ট্যাপ করে ইনস্টল করুন!

*(For Google Play Store uploads, Google requires a signed `.aab` bundle via PWABuilder or Android Studio plus a one-time $25 Google Play Console account.)*
