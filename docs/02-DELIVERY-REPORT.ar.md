# ستورولوجي (Storology) — تقرير تسليم الدورة الأولى (المرحلة النهائية)

**التاريخ:** 2026-12-27  
**النطاق:** الدورة التجارية الأولى الكاملة من البداية للنهاية (تاجر ← متجر ← منتجات ومخزون ← دفع ← تأكيد الخادم ← شحنة وتتبع ← تسليم ← لوحة التاجر ومحفظة عمولة 1%).

> **تصريح صريح بحالة الدفع والاختبارات (القاعدة رقم 2):**
> - تم بناء وتطوير بوابة **Paymob Test Mode** (`PaymobPaymentGateway`: Intention API + Unified Checkout + HMAC-SHA512 على الحقول العشرين الموثّقة + Transaction Inquiry) خلف واجهة `IPaymentGateway` دون أي تعديل على طبقتي `Domain` أو `Application`، وتم اختبار التحقق من توقيع `HMAC-SHA512` بوحدة اختبار آلية.
> - **لم يتم تنفيذ عملية دفع حية بمفاتيح Paymob Test Mode بعد** (بانتظار تشغيل Docker وتوفير مفاتيح Paymob التجريبية)، لذلك تُصنَّف حالة الدفع حاليًا كـ **«مختبرة بمحرك المحاكاة الموقّع واختبارات HMAC الوحدوية فقط»**، ولا تُعد الدورة مكتملة تشغيليًا حتى تنجح اختبارات التكامل (Docker/Testcontainers) وتُنفذ عملية دفع حية عبر Paymob Test Mode.

---

## 1. ما تم بناؤه في الدورة الأولى (`storology-core`)

### الواجهة الخلفية (`backend/` — `.NET 11` / C# 15)
- **معمارية نظيفة معزولة (Modular Monolith):**
  - `Storology.Common` (`Result<T>`, `Error`, `PagedResult`, `IClock`).
  - `Storology.Domain` (16 كيانًا وقيمة، 3 ماكينات حالة مستقلة `OrderStatus` / `PaymentStatus` / `ShipmentStatus`، قواعد D-06، معالجة الدفع المتأخر والمزدوج بوسم `NeedsRefund` دون تعطل الـ Callback، حماية OTP بـ 5 محاولات كحد أقصى).
  - `Storology.Application` (CQRS عبر Wolverine 7، التحقق بـ FluentValidation، منافذ ضيقة، حجز مخزون ذري لمدة 15 دقيقة، `Idempotency-Key`، سجل عمولة 1% متسلسل لكل متجر).
  - `Storology.Infrastructure` (EF Core + PostgreSQL مع ترحيل `InitialCreate`، Wolverine 7 Outbox/Inbox في مخطط `wolverine` منفصل، `HybridCache` + Redis، تشفير أسرار Paymob عبر Data Protection، `FakePaymentGateway` الموقّع بـ HMAC-SHA512 للتطوير، `PaymobPaymentGateway` لوضع الاختبار، `MockShippingProvider` بأرقام `MSH-yyyyMMdd-####`، خدمات خلفية لتحرير الحجوزات المنتهية ومطابقة المدفوعات المعلقة، وبذور بيانات لمتجرين معزولين: `/s/bayt-elqotn` و `/s/demo-store`).
  - `Storology.Api` (وحدات تحكم نحيفة ASP.NET Core Controllers وفق القرار `D-13`، مصادقة كوكيز آمنة + CSRF، محدد معدل الطلبات Rate Limiting، RFC 9457 `ProblemDetails`، SignalR Hubs `/hubs/merchant` و `/hubs/tracking`، Serilog + OpenTelemetry، وفحص صحة `/health`).

### الواجهة الأمامية (`frontend/` — `pnpm` Workspace)
- **`@storology/ui`:** استخراج كامل لهوية التصميم (`#0B1210`، `#0A100F`، `#0B6B53`، `#57E3B5`، خطي Readex Pro و IBM Plex Sans Arabic، RTL، دعم كامل للموبايل `390×844`) وبناء المكونات المعاد استخدامها.
- **`@storology/api-client`:** عميل TypeScript صارم بدون `any`.
- **`apps/dashboard` (React + Vite SPA):** جميع شاشات التاجر الـ 9 (`Login` مع كود 6 أرقام، `StoreSetup`، `Products` مع رفع الصور، `ProductEdit`، `Payments`، `Dashboard` مع تنبيه `NeedsRefund` وتحديثات SignalR، `Order`، `Shipping` محاكي التطوير المحمي والمقيّد بمتجر التاجر، `Wallet`).
- **`apps/storefront` (Astro SSR + React Islands):** جميع شاشات العميل الـ 7 (`Main`، `/s/{slug}`، صفحة المنتج والمتغيرات، السلة المعزولة لكل متجر، إتمام الطلب، الدفع وإعادة المحاولة، التتبع المحمي برقم الهاتف مع SignalR).
- **`frontend/e2e`:** سيناريو Playwright كامل للدورة على الديسكتوب والموبايل (`390×844`).

---

## 2. ما تم نقله وإعادة استخدامه من المشروع القديم (`reference/vibe`)
- **تم نقل المفهوم وإعادة بنائه بنظافة:** تمثيل المبالغ بالقروش (`long` في `EGP`)، إعادة حساب الأسعار في السيرفر فقط، فصل حالات الطلب والدفع والشحن، تسجيل الـ Webhooks الواردة، ومحدد معدل الطلبات.
- **تم إعادة كتابته بالكامل:** Paymob (Intention API + HMAC-SHA512 + Inquiry)، حجز المخزون الذري، محفظة العمولة (`store_wallets` بقفل صف `FOR UPDATE` + `wallet_entries`)، الشحن والتتبع، وإعدادات الدفع المشفّرة.
- **بقي `reference/` دون أي تعديل** كما هو مطلوب.

---

## 3. نتائج البناء والاختبارات (فصل صريح بين المُختبر وغير المُختبر)

| البند | الحالة | التفاصيل |
|---|---|---|
| بناء `.NET 11` الكامل (`Storology.slnx`) | **ناجح (0 تحذيرات، 0 أخطاء)** | مع تفعيل `TreatWarningsAsErrors=true` ومحللات .NET. |
| `Storology.Domain.Tests` | **ناجح (10/10)** | اختبار ماكينات الحالة، D-06، الدفع المتأخر والمزدوج `NeedsRefund`، قفل OTP بعد 5 محاولات، الـ Slug، وعمولة 1%. |
| `Storology.Application.Tests` | **ناجح (2/2)** | اختبار توقيع Paymob `HMAC-SHA512` للحقول العشرين ورفض التلاعب، وعدم حجز مفتاح التكرار قبل التحقق من التوقيع. |
| `Storology.Architecture.Tests` | **ناجح (3/3)** | التحقق الآلي من قواعد الاعتماد في الطبقات الأربع لـ Clean Architecture. |
| `Storology.Integration.Tests` (8 اختبارات PostgreSQL 18 حية) | **ناجح (8/8)** | تم تشغيلها بنجاح على قاعدة بيانات PostgreSQL 18 المحلية (`localhost:5433` بدون Docker): التوقيع المزوّر، `pending` لا يمنع النتيجة النهائية، فشل الدفع وإعادة المحاولة حتى التسليم، الدفع المزدوج `NeedsRefund`، التنافس على آخر قطعة، تسلسل رصيد المحفظة تحت الطلبات المتزامنة، عزل محاكي الشحن وقفل OTP بعد 5 محاولات، وتراجع Outbox. |
| بناء وتشغيل الواجهة الأمامية (`pnpm build` + خوادم محلية حية) | **ناجح ويعمل حيًّا** | API (`:5000`) + متجر Astro SSR (`:4321` — `200 OK` للمتجرين و `404` للرابط غير الموجود) + لوحة التاجر (`:5173`). |
| Playwright E2E | **مكتوب — جاهز للتشغيل** | جاهز للتشغيل مقابل الخوادم المحلية الجارية. |
| عرض Paymob Test Mode الحي (`docs/DEMO.md`) | **مُنفذ برمجيًا — بانتظار مفاتيح الاختبار والـ Tunnel** | يتطلب مفاتيح Paymob Test Mode ونفق HTTPS محلي (انظر `docs/DEMO.md`). |

---

## 4. ما هو خارج نطاق الدورة الأولى (مُؤجّل للدورات التالية في `docs/ROADMAP.md`)
الدفع عند الاستالم (COD)، المحافظ الإلكترونية، الكوبونات، الضرائب، تعدد العملات والأسواق، تعدد البائعين، التسويق بالعمولة، الدروبشيبينج، الثيمات والذكاء الاصطناعي، تطبيق الموبايل الأصلي، لوحة الإدارة العليا، وشحن رصيد المحفظة.

---

## 5. القيود المعروفة والخطوة التالية
1. **تشغيل Docker Desktop:** لتشغيل `dotnet test --project backend/tests/Storology.Integration.Tests` و `docker compose up -d` واختبار Playwright E2E.
2. **تجربة Paymob Test Mode الحية:** إدخال مفاتيح Paymob Test Mode في `/payments` مع نفق HTTPS وتنفيذ سيناريو الـ **760 ج.م** في `docs/DEMO.md`.
3. **الدورة الثانية:** تفعيل Paymob Live والمحافظ الإلكترونية وربط شركات شحن مصرية حقيقية (Bosta / Aramex) خلف `IShippingProvider`.
