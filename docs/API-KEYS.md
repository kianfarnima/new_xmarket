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
| `ALX_JARVIS_KEY` | میان‌بر قدیمی برای نقش `fallback` (دستیار هوشمند، ترجمه و تحلیل خبر) | https://jarvisai.to | اگر `ALX_AI_FALLBACK_API_KEY` و `ALX_AI_FALLBACK_MODEL` خالی باشند، این کلید نقش fallback را با `gpt-6-astra` و Responses API پر می‌کند. |
| `BANSOS_API_KEY` | ارائه‌دهندهٔ سازگار با OpenAI برای نقش `chat` (چت، نمودار، نقشه ذهنی، تحلیل بازار و خبر) | https://bansos.gratis/v1 | آدرس `https://bansos.gratis/v1` و مدل پیش‌فرض `gpt-6.2-sol` خودکار پر می‌شوند. برای مدل دیگر از فهرست این سرویس، `ALX_AI_CHAT_MODEL` را بگذارید. کلید فقط به همین میزبان فرستاده می‌شود. |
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

## ۶. پیکربندی چندسرویسی هوش مصنوعی

هوش مصنوعی سه نقش دارد. برای هر نقش، آدرس، کلید و مدل را جدا در Secrets بگذارید. کلیدها فقط در سرور خوانده می‌شوند و به مرورگر نمی‌روند.

| نقش | متغیرها | نوع API (پیش‌فرض) | ترکیب پیشنهادی |
| --- | --- | --- | --- |
| `chat` | `ALX_AI_CHAT_BASE_URL`، `ALX_AI_CHAT_API_KEY`، `ALX_AI_CHAT_MODEL`، `ALX_AI_CHAT_API` | `chat` | FreeAIAPikey با مدل `openai/gpt-6-sol` |
| `fast` | `ALX_AI_FAST_BASE_URL`، `ALX_AI_FAST_API_KEY`، `ALX_AI_FAST_MODEL`، `ALX_AI_FAST_API` | `chat` | Novita یا Asari با مدل `deepseek/deepseek-v4.1-flash-1214` |
| `fallback` | `ALX_AI_FALLBACK_BASE_URL`، `ALX_AI_FALLBACK_API_KEY`، `ALX_AI_FALLBACK_MODEL`، `ALX_AI_FALLBACK_API` | `responses` | Jarvis با مدل `gpt-6-astra` (فقط Responses API با stream) |

- `ALX_AI_<ROLE>_API` دو مقدار دارد: `chat` برای Chat Completions و `responses` برای Responses API. اگر خالی باشد، نقش `chat` و `fast` روی `chat` و نقش `fallback` روی `responses` می‌ماند.
- نقش `fallback` با `ALX_JARVIS_KEY` هم کار می‌کند: آدرس Jarvis و مدل `gpt-6-astra` خودکار پر می‌شوند.
- نقش `chat` با `BANSOS_API_KEY` هم کار می‌کند: آدرس `https://bansos.gratis/v1` و مدل `gpt-6.2-sol` خودکار پر می‌شوند (API از نوع `chat`). اگر `ALX_AI_CHAT_API_KEY` تنظیم شده باشد، آن اولویت دارد. برای مدل دیگر، `ALX_AI_CHAT_MODEL` را بگذارید.
- زنجیره: `chat` اول امتحان می‌شود و بعد `fallback`. `fast` (ترجمه و توضیح یک شاخص) اول امتحان می‌شود و بعد `fallback`. نمودار، نقشه ذهنی، خبر و تحلیل بازار از نقش `chat` می‌روند.
- خطای 429 یا 5xx یک بار روی همان سرویس تکرار می‌شود. خطای 402 یا 403 مستقیم به سرویس بعدی زنجیره می‌رود. اگر پاسخی به کاربر stream شد و بعد خطا رخ داد، زنجیره عوض نمی‌شود.
- اگر هیچ نقشی تنظیم نشده باشد، برنامه مثل قبل از کلاینت پیش‌فرض و مدل `gpt-4.1-mini` استفاده می‌کند.
- `GET /api/ai/status` نقش‌ها و مدل‌ها را بدون کلید نشان می‌دهد.
- `GET /api/ai/test` هر سرویس تنظیم‌شده را جدا تست می‌کند و نتیجه هر کدام را در `results` می‌دهد. با `?role=chat` یا `?role=fast` یا `?role=fallback` فقط یک نقش تست می‌شود.

## ۷. جای نام متغیرها در کد

- `.env.example` — فهرست نام‌ها برای اجرای محلی
- `config.yaml` — بخش `adapters` (MetalCharts، Navasan)
- `src/adapters.ts` — خواندن کلیدها
- `sites/gateway.ts` — اتصال داده در Worker
