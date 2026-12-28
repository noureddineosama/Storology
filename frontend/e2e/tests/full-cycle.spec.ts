import { expect, test } from '@playwright/test';

const DASHBOARD_URL = process.env.DASHBOARD_URL ?? 'http://localhost:5173';

test('Full First Business Cycle with FakePaymentGateway (HMAC-SHA512 signed callback)', async ({ page }) => {
  // 1. Customer browses /s/bayt-elqotn
  await page.goto('/s/bayt-elqotn');
  await expect(page.getByText('بيت القطن')).toBeVisible();

  // 2. Opens product and adds to cart
  await page.getByRole('link', { name: 'تيشيرت قطن مصري' }).first().click();
  await page.getByRole('button', { name: 'اشتري الآن' }).click();

  // 3. Cart: increase qty to 2 -> 700 + 60 = 760 EGP
  await expect(page).toHaveURL(/\/s\/bayt-elqotn\/cart/);
  await page.getByRole('button', { name: 'زيادة الكمية' }).click();
  await expect(page.getByText('760 ج.م')).toBeVisible();
  await page.getByRole('link', { name: /إتمام الشراء/ }).click();

  // 4. Checkout form
  await page.getByLabel('الاسم بالكامل *').fill('أحمد سامي');
  await page.getByLabel('رقم الموبايل المصري *').fill('01012345678');
  await page.getByLabel('الشارع *').fill('شارع 9 المعادي');
  await page.getByRole('button', { name: /تأكيد الطلب والمتابعة للدفع/ }).click();

  // 5. Payment page (Dev FakePaymentGateway sends real HMAC-SHA512 signed callback)
  await expect(page).toHaveURL(/\/s\/bayt-elqotn\/payment/);
  await page.getByRole('button', { name: /محاكاة نجاح الدفع/ }).click();

  // 6. Wait for server verification & tracking number MSH-yyyyMMdd-####
  await expect(page.getByText(/MSH-\d{8}-\d{4}/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: /تابع شحنتك الآن/ }).click();
  await expect(page.getByText('تم إنشاء الشحنة')).toBeVisible();

  // 7. Merchant logs into dashboard, advances shipment to Delivered, verifies Completed & 7.60 EGP commission
  await page.goto(`${DASHBOARD_URL}/login`);
  await page.getByRole('button', { name: 'دخول للوحة التاجر' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole('link', { name: 'محاكي الشحن (Dev)' }).click();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: /التحديث التالي/ }).first().click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByText('تم التسليم').first()).toBeVisible({ timeout: 10_000 });

  await page.getByRole('link', { name: 'الطلبات ولوحة التحكم' }).click();
  await expect(page.getByText('مكتمل').first()).toBeVisible({ timeout: 10_000 });

  await page.getByRole('link', { name: 'المحفظة والعمولات' }).click();
  await expect(page.getByText(/−7\.60 ج\.م/).first()).toBeVisible();
});
