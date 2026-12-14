# Workout Tracker · Antrenman Takip

A simple, mobile-first **Progressive Web App** for tracking workouts (with progressive overload across a mesocycle) and body weight (with weekly calorie auto-adjust). Install it on your iPhone home screen and it works like a native app, offline. All data stays on your device. AI features are optional and use **your own** API key.

**Live app:** [https://basartemiz.github.io/workout-tracker/](https://basartemiz.github.io/workout-tracker/) (open it in Safari on your iPhone, then *Share → Add to Home Screen*)

[Türkçe açıklama aşağıda ↓](#türkçe)

<p>
  <img src="docs/screenshots/training.png" width="230" alt="Training screen" />
  <img src="docs/screenshots/workout.png" width="230" alt="Logging a workout" />
  <img src="docs/screenshots/weight.png" width="230" alt="Body weight screen" />
</p>

## Features

- **Training programs (mesocycles)** – training days with exercises, 2–8 weeks (4–5 is typical). A ready-made push/pull/legs example is included.
- **Fast set logging** – kg, reps and optional RIR per set, big touch targets, add/remove sets. One tap on ✓ logs the target. Your last performance is shown for every exercise.
- **Progressive overload**
  - *Volume:* each exercise has a week-1 set count and a last-week set count. The sets rise step by step in between, e.g. 2 → 3 → 3 → 4.
  - *Intensity:* the target RIR (reps in reserve) goes from 3 in week 1 to 0 in the last week.
  - *Load:* this uses "double progression". Add reps until every set reaches the top of the rep range, then add 2.5 kg (1 kg under 20 kg) and start again at the bottom of the range.
  - *With an AI key:* "Adjust targets with AI" reads your recent sessions and sets today's sets, weight and reps.
- **End-of-program review with voice** – say what should change ("swap bench for incline, more back volume").
  - Speech is transcribed by the browser (Web Speech API). If that's blocked, for example in iPhone home-screen apps, the app records audio and sends it to your provider's `/audio/transcriptions` endpoint (OpenAI-compatible providers only; Anthropic has none). A text box is always there too.
  - The AI then builds the next program. You review it, accept it, and can still edit it before starting.
- **Body weight** – one weigh-in per day, a chart, and a smoothed trend (the average of the last 7 days). Shows the change per week and since the start.
- **Goal and calories** – choose cut, maintain or bulk and a daily calorie target. Once a week the target is adjusted automatically:
  - cut: losing less than 0.2 kg/week → −150 kcal (losing more than 1 kg/week → +150)
  - bulk: gaining less than 0.1 kg/week → +150 kcal (gaining more than 0.5 kg/week → −150)
  - maintain: moving more than 0.25 kg/week either way → corrected by 150 kcal
- **"Nasıl gidiyor?" (How is it going?)** – the last 7 days compared with the 7 days before:
  - workouts, sets, volume, the exercises you got stronger or weaker in, and the weight trend vs. your goal
  - simple rule-based tips, plus an optional AI check-in
- **Turkish (default) and English**; automatic dark mode.
- **Local data and backups** – everything is stored in IndexedDB on the device. You can export to a JSON file and restore it, either by picking the file (e.g. from the iPhone Files app) or by pasting its JSON text. The backup never contains your API key.
- **Program source (optional)** – the app can follow a backup file on the web, so programs written on a computer reach the phone by themselves (see below).

**Without an API key everything still works.** Each AI feature falls back to its simple rule: the progression above, the rule-based tips, and copying the current program as a starting point for the next one.

## Prior art

Before building this I checked existing open-source options:

- [Liftosaur](https://github.com/astashov/liftosaur), [OpenGym](https://github.com/DuarteSantos8/openGym) and [MyFit](https://github.com/WhyAsh5114/MyFit) are good projects, but they are AGPL-3.0, which doesn't fit an MIT project. They also need a server or Docker, or use their own scripting language.
- [Repstack](https://github.com/wulfland/Repstack) is MIT but early-stage.

None of them had AI program generation, the voice review, calorie auto-adjust or a Turkish UI. So this app was built from scratch with Vite, React and TypeScript.

## Run it locally

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for the progression, weight and backup code
npm run build      # production build in dist/ (includes manifest + service worker)
npm run preview    # serve the production build at http://localhost:4173
```

## Add your own AI key (optional)

1. Open the app → **Ayarlar / Settings** → **AI provider**.
2. Choose the provider type:
   - **Anthropic (Claude)** calls Anthropic's Messages API directly. The default model is `claude-opus-5-5`, and you can change it. Get a key at [platform.claude.com](https://platform.claude.com/).
   - **OpenAI-compatible**: tap a preset, or fill in any OpenAI-compatible API:

     | Provider   | Base URL                       | Example model       |
     |------------|--------------------------------|---------------------|
     | OpenAI     | `https://api.openai.com/v1`    | `gpt-5-mini`        |
     | xAI        | `https://api.x.ai/v1`          | `grok-4`            |
     | OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-5-mini` |

   Model names change often, so check your provider's docs.
3. Paste your API key and tap **Test connection**.

How the key is handled:

- It is stored **only in this browser's localStorage** on your device.
- It is sent only to the provider you chose.
- It is never written to the repo, to the build, or to exported backups.

Requirements and limits:

- The provider must accept requests from a browser (CORS). OpenAI and OpenRouter do. For Anthropic, the app sends the required `anthropic-dangerous-direct-browser-access` header.
- Recorded-audio transcription needs an OpenAI-compatible `/audio/transcriptions` endpoint (OpenAI: `whisper-1` or `gpt-4o-mini-transcribe`). Anthropic has no speech-to-text, so with Anthropic (or a provider without that endpoint), the browser's speech recognition or the text box is used.
- Anyone with access to your unlocked phone could read the key from the browser storage. Use a key with a low spending limit.

## Deploy (to open it on your iPhone)

The app is fully static and needs HTTPS for the service worker and the microphone. Both options below are free.

### GitHub Pages

1. Push this repo to GitHub.
2. In the repo, go to **Settings → Pages → Source** and choose **GitHub Actions**.
3. Every push to `main` now runs `.github/workflows/deploy.yml`. The app is then available at `https://<user>.github.io/<repo>/`.

The build uses relative paths and hash routing (`#/weight`), so it works in a sub-folder without extra config. This repo itself is deployed this way at [https://basartemiz.github.io/workout-tracker/](https://basartemiz.github.io/workout-tracker/).

### Vercel

Import the repo at [vercel.com/new](https://vercel.com/new) and keep the detected **Vite** settings (build `npm run build`, output `dist`). Or deploy from the terminal:

```bash
npx vercel --prod
```

### Install on iPhone

1. Open the deployed URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Launch the app from the home screen. It runs full-screen and works offline.

### Program source (sync link)

Open the app once with `?sync=<address of a backup file>`, for example the raw address of a secret GitHub gist:

```
https://<you>.github.io/workout-tracker/?sync=https%3A%2F%2Fgist.githubusercontent.com%2F<user>%2F<gist id>%2Fraw%2Fprogram.json
```

- The file is a normal backup (Settings → Download backup) with an added `"updatedAt": "<ISO time>"`. Update the gist with a newer `updatedAt` to publish a change.
- At every launch, and once a day while the app stays open, the app downloads the file. If its `updatedAt` is newer than the last one applied, it applies it and shows "Program güncellendi":
  - on a device with no data yet, the whole backup is imported;
  - otherwise programs are updated by name or added, and workouts from the file are added only for days the device has no workout for. Workouts logged on the device are never changed or deleted.
- GitHub serves a gist's newest version up to about 5 minutes after it is updated.
- **Add to Home Screen keeps the link.** An iPhone home-screen app does not share storage with Safari, and it opens at the manifest's `start_url`. So the manifest has no `start_url`: WebKit then uses the address of the page it was added from ([`ApplicationManifestParser.cpp`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/applicationmanifest/ApplicationManifestParser.cpp), `parseStartURL`). The app also leaves `?sync=` in the address bar. The home-screen app therefore starts with the link, saves the source in its own storage and imports the data at first launch.
- Settings shows the source and can remove it.

## How it's built

| File | What it does |
|------|--------------|
| `src/db.ts` | Data types and the IndexedDB tables (Dexie) |
| `src/progression.ts` | Sets per week, target RIR, double progression, estimated 1RM |
| `src/weight.ts` | 7-day trend, weekly change, calorie rules and the weekly check |
| `src/training.ts` | Opening a workout with targets, history lookup, example program |
| `src/analysis.ts` | Weekly stats, rule-based tips, program progress |
| `src/ai.ts` | Minimal client for Anthropic's Messages API and OpenAI-compatible chat and transcription APIs |
| `src/backup.ts` | JSON backup export and import (file or pasted text) |
| `src/sync.ts` | Program source: the `?sync=` link, checking the file and merging it in |
| `src/coach.ts` | All AI prompts, with their replies validated |
| `src/settings.tsx`, `src/i18n.ts` | Settings (localStorage) and Turkish/English texts |
| `src/pages/*` | Training, program editor, workout, review, weight, analysis, settings |

Libraries: React, React Router, Dexie (+ `dexie-react-hooks`, `dexie-export-import`), Immer, Recharts, and `vite-plugin-pwa` (Workbox).

## Privacy

- No backend, no analytics, no tracking.
- Your data never leaves the device, except for the AI requests you trigger yourself. Those go to the provider you configured and contain your training and weight summaries.
- With a program source set, the app only downloads that file. It never uploads anything to it.

## License

[MIT](LICENSE)

---

## Türkçe

iPhone ana ekranına eklenebilen, sade bir **antrenman ve kilo takip uygulaması** (PWA). Program boyunca kademeli yüklenme yapar ve kaloriyi her hafta otomatik ayarlar. Tüm veriler telefonunda kalır. AI özellikleri isteğe bağlıdır ve **kendi** API anahtarınla çalışır.

**Canlı uygulama:** [https://basartemiz.github.io/workout-tracker/](https://basartemiz.github.io/workout-tracker/)

### Özellikler

- **Antrenman programları (mezosiklus):** günler ve egzersizlerden oluşur, 2–8 hafta sürebilir (genelde 4–5). Hazır bir push/pull/legs örneği var.
- **Hızlı set girişi:** her set için kg, tekrar ve isteğe bağlı RIR. Butonlar büyük, set eklenip çıkarılabilir. ✓'ye tek dokunuş hedefi kaydeder. Her egzersizde bir önceki performansın görünür.
- **Kademeli yüklenme**
  - *Hacim:* her egzersizin bir 1. hafta set sayısı ve bir son hafta set sayısı var. Aradaki haftalarda set sayısı adım adım artar (ör. 2 → 3 → 3 → 4).
  - *Yoğunluk:* hedef RIR 1. haftada 3'tür ve son haftada 0'a iner.
  - *Ağırlık:* "çift progresyon" kullanılır. Önce tüm setlerde tekrar aralığının üst sınırına ulaşırsın. Sonra ağırlık 2,5 kg artar (20 kg altındaysa 1 kg) ve tekrarlar aralığın alt sınırından yeniden başlar.
  - *AI anahtarı varsa:* "AI ile hedefleri ayarla" son antrenmanlarına bakar ve bugünün set, ağırlık ve tekrar hedeflerini belirler.
- **Program sonu sesli değerlendirme:** neyi değiştirmek istediğini söylersin ("bench yerine incline, daha fazla sırt").
  - Konuşmayı tarayıcı yazıya çevirir. Bu engelliyse (iPhone ana ekran uygulamalarında olabiliyor) uygulama sesi kaydeder ve AI sağlayıcının ses → yazı servisine gönderir (Anthropic'te bu servis yok). Yazı kutusu her zaman kullanılabilir.
  - Ardından AI yeni programı hazırlar. Programı inceleyip kabul edersin, başlatmadan önce yine düzenleyebilirsin.
- **Kilo takibi:** günde bir tartı kaydı, grafik ve yumuşatılmış trend (son 7 günün ortalaması). Haftalık değişimi ve başlangıçtan beri değişimi gösterir.
- **Hedef ve kalori:** yağ yakma, koruma veya kas kazanma seçip günlük kalori hedefi girersin. Hedef haftada bir otomatik ayarlanır:
  - yağ yakmada haftada 0,2 kg'dan az veriyorsan −150 kcal (1 kg'dan hızlı veriyorsan +150)
  - kas kazanmada haftada 0,1 kg'dan az alıyorsan +150 kcal (0,5 kg'dan hızlı alıyorsan −150)
  - korumada kilo haftada 0,25 kg'dan fazla oynarsa 150 kcal düzeltme yapılır
- **"Nasıl gidiyor?":** son 7 günü önceki 7 günle karşılaştırır.
  - antrenman, set ve hacim sayıları, güçlendiğin ya da zayıfladığın egzersizler, hedefine göre kilo trendi
  - basit kurallarla öneriler, isteğe bağlı AI değerlendirmesi
- **Türkçe (varsayılan) ve İngilizce;** telefonun karanlık moduna otomatik uyum.
- **Yerel veri ve yedek:** tüm veriler cihazdaki IndexedDB'de durur. JSON dosyasına yedek alabilirsin. Geri yüklemek için dosyayı seç (ör. iPhone'daki Dosyalar uygulamasından) ya da JSON metnini yapıştır. Yedekte API anahtarı bulunmaz.
- **Program kaynağı (isteğe bağlı):** uygulamayı bir kez `?sync=<yedek dosyasının adresi>` ile açarsan (ör. gizli bir GitHub gist'in raw adresi), programlar her açılışta oradan güncellenir ve "Program güncellendi" yazar. Bu cihazda kaydettiğin antrenmanlar hiçbir zaman değiştirilmez ya da silinmez. Bu bağlantıdan **Ana Ekrana Ekle** yapılırsa kaynak korunur. Ayrıntılar İngilizce bölümde.

**API anahtarı olmadan da her şey çalışır.** Her AI özelliği kendi basit kuralına döner: yukarıdaki progresyon kuralları, kural tabanlı öneriler ve yeni program için mevcut programın kopyası.

### Kurulum

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne üretim derlemesi
```

### Kendi AI anahtarını ekle

1. Uygulamada **Ayarlar → AI sağlayıcı** bölümünü aç.
2. Sağlayıcı türünü seç:
   - **Anthropic (Claude):** doğrudan Anthropic'in Messages API'sini kullanır. Varsayılan model `claude-opus-5-5`, istersen değiştirebilirsin. Anahtarı [platform.claude.com](https://platform.claude.com/)'dan alabilirsin.
   - **OpenAI uyumlu:** hazır seçeneklerden birine dokun (OpenAI, xAI, OpenRouter) ya da herhangi bir OpenAI uyumlu API'nin adresini ve model adını yaz.
3. Anahtarını yapıştır ve **Bağlantıyı test et**'e dokun.

Anahtarın güvenliği:

- Anahtar **sadece telefonundaki tarayıcı depolamasında** saklanır.
- Yalnızca senin seçtiğin sağlayıcıya gönderilir.
- Kod deposuna, derlemeye ya da yedek dosyasına asla girmez.
- Harcama limiti düşük bir anahtar kullanman önerilir.

### iPhone'da açmak için yayınla

**GitHub Pages:**

1. Depoyu GitHub'a gönder.
2. Depoda **Settings → Pages → Source** altında **GitHub Actions**'ı seç.
3. `main` dalına her gönderimde uygulama `https://<kullanıcı>.github.io/<depo>/` adresinde yayınlanır.

**Vercel:** depoyu [vercel.com/new](https://vercel.com/new) üzerinden içe aktar. Vite ayarları otomatik algılanır.

**iPhone'a kurulum:**

1. Adresi **Safari**'de aç.
2. **Paylaş → Ana Ekrana Ekle**'ye dokun.
3. Uygulamayı ana ekrandan aç. Tam ekran ve çevrimdışı çalışır.

### Lisans

[MIT](LICENSE)
