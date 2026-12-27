# کلیدهای API — فهرست و آدرس گرفتن

این فایل جای کلیدها نیست. فقط نام متغیر و آدرس گرفتن کلید را می‌گوید.
کلیدها را در Freebuff → **Settings → Project settings → Secrets** بگذارید.
نام متغیر باید دقیقاً همان باشد که در جدول آمده است.

## ۱. کلیدهایی که خودتان باید بگیرید

| متغیر محیطی | برای چه کاری | آدرس گرفتن کلید | شرایط |
| --- | --- | --- | --- |
| `ALX_METALCHARTS_KEY` | قیمت زندهٔ آلومینیوم LME (ردیف `LME_3M`) | https://metalcharts.org/api-console?new=1 | پلن رایگان حدود ۲۰۰ درخواست در ماه. کلید با `mc_live_` شروع می‌شود. |
| `ALX_NEWSAPI_KEY` | خبرهای آلومینیوم و آلومینا | https://newsapi.org/register | رایگان، ۱۰۰ درخواست در روز، فقط برای توسعه. |
| `ALX_NAVASAN_KEY` | نرخ دلار بازار آزاد و حواله | https://t.me/navasan_contact_bot | رایگان، حدود ۱۲۰ درخواست در ماه. باید در ربات تلگرام ثبت‌نام کنید. |
| `ALX_GATEWAY_TOKEN` | قفل داخلی درگاه برای داشبورد و REST | خودتان می‌سازید | یک رشتهٔ تصادفی طولانی. فروشنده ندارد. |
| `ALX_JARVIS_KEY` | دستیار هوشمند، ترجمه و تحلیل خبر و تحلیل بازار (`/api/ai/chat` و `/api/ai/test`) | https://jarvisai.to | فقط Responses API با `stream: true`. مدل اصلی `gpt-6-astra` و در صورت خطای مدل، جایگزین `gpt-6.1-sol`. |
| `TAVILY_API_KEY` | جست‌وجوی وب و استخراج متن با Tavily (خبر، شاخص‌ها، داده‌های شکاف پلتفرم) | https://app.tavily.com | کلید با `tvly-` شروع می‌شود. |
| `FIRECRAWL_API_KEY` | جست‌وجو و استخراج صفحه با Firecrawl (خبر، قیمت شرکت‌ها، متن کامل منابع) | https://www.firecrawl.dev/app | کلید با `fc-` شروع می‌شود. |

### نحوهٔ استفاده

- MetalCharts: هدر `Authorization: Bearer <کلید>`.
- NewsAPI: پارامتر `apiKey` در آدرس.
- Navasan: پارامتر `api_key` در آدرس.
- Gateway token: هدر `X-ALX-Token` در REST، یا فیلد «توکن» در تب CONN داشبورد.

## ۲. منابعی که کلید آزاد نمی‌دهند

اینها داده را می‌فروشند. بدون اشتراک پولی یا حساب بازرگانی چین، ردیف‌هایشان در ترمینال خاکستری (`status: off`) می‌مانند.

| منبع | داده | آدرس | مانع |
| --- | --- | --- | --- |
| SMM | قیمت آلومینا و آلومینیوم چین | https://www.metal.com/smm-api<br>https://user.metal.com/en/subscribe | اشتراک پولی. فرم درخواست دسترسی لازم است. |
| Mysteel | قیمت و موجودی چین | https://www.mysteel.net/products-services/data-products | قرارداد شرکتی. تماس: globalsales@mysteel.com |
| Alibaba (1688) | قیمت عمده‌فروشی چین | https://open.1688.com/console | حساب بازرگانی چینی و تأیید هویت. |
| Bloomberg | قیمت زندهٔ LME و SHFE | `localhost:8194` روی کامپیوتر خودتان | ترمینال Bloomberg روشن و وارد‌شده لازم است. کلید API ندارد. |

## ۳. منابعی که کلید نمی‌خواهند

اینها همین حالا کار می‌کنند:

- نرخ بهرهٔ مؤثر آمریکا: NY Fed و CSV رسمی FRED
- بازده ۱۰ سالهٔ آمریکا: Yahoo Finance
- فیوچرز آلومینا و آلومینیوم شانگهای: Sina Finance
- وارانت آلومینای SHFE: Eastmoney
- قیمت نقدی LME و موجودی: Westmetall
- نرخ ارز مرجع: ECB از طریق frankfurter.dev
- شاخص بالتیک: CNBC
- نرخ دلار و حوالهٔ ایران: TGJU

## ۴. بعد از گذاشتن کلید

۱. کلید را در Secrets بگذارید.
۲. به من بگویید. من آن را در Worker فعال می‌کنم.
۳. بیلد و تست می‌گیرم.
۴. پیش‌نمایش را چک می‌کنیم. بعد نسخهٔ اصلی را منتشر می‌کنم.

اگر اشتراک SMM یا Mysteel گرفتید، آدرس و کلید دسترسی را بدهید. من منبع تازه را به `sites/gateway.ts` اضافه می‌کنم و ردیف‌های `smm_ao` و `smm_al` را وصل می‌کنم.

## ۵. Tavily و Firecrawl (تحقیق وب)

این دو ابزار با هم کار می‌کنند:

- **Tavily**: جست‌وجوی وب/خبر و استخراج متن صفحه (`/search` و `/extract`).
- **Firecrawl**: جست‌وجوی وب/خبر و استخراج صفحه (`/v2/search` و `/v2/scrape`).

### مسیرهای API

- `GET /api/research/status` — وضعیت کلیدها و فهرست نیازهای داده.
- `GET /api/research/catalog` — فهرست شاخص‌های نیازمند تحقیق و کوئری‌های آماده.
- `GET /api/research/missing` — ردیف‌های `off` صفحهٔ ترمینال + وضعیت منابع.
- `GET /api/research/search?q=...&limit=8&topic=news` — جست‌وجوی ترکیبی Tavily + Firecrawl.
- `POST /api/research/extract` با بدنهٔ `{ "url": "..." }` یا `{ "query": "..." }` — متن کامل صفحه‌ها (Firecrawl، با جایگزین Tavily).
- `GET /api/research/instrument?id=smm_ao` — جست‌وجو و استخراج برای یک شاخص از کاتالوگ، همراه با اعداد کاندید با واحد و منبع.

### خبریابی خودکار

- در Worker: منبع `webintel` در `refresh` هر ۱۵ دقیقه یک موضوع خبری را با Tavily و Firecrawl جست‌وجو می‌کند و نتیجه را در بخش خبر (`/api/news` و `/api/news/events`) می‌گذارَد.
- در Node: آداپتور `webintel` در `config.yaml` با همان روش هر ۱۵ دقیقه خبر تازه می‌آورد.
- فقط اعدادی با حداقل دو منبع مستقل تأیید می‌شوند؛ اعداد کاندید خروجی تحقیق خودکار منتشر نمی‌شوند.

### اسکریپت قیمت‌های چین

`node scripts/update-china-prices.mjs` از همین دو کلید در `.env` یا Secrets استفاده می‌کند و `src/china-prices-data.ts` را می‌سازد.

## ۶. جای نام متغیرها در کد

- `.env.example` — فهرست نام‌ها برای اجرای محلی
- `config.yaml` — بخش `adapters` (MetalCharts، Navasan)
- `src/adapters.ts` — خواندن کلیدها
- `sites/gateway.ts` — اتصال داده در Worker
