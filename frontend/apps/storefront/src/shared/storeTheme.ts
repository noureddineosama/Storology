export type StoreThemeId = 'fashion' | 'pharmacy' | 'accessories';

export interface StoreThemeConfig {
  id: StoreThemeId;
  nameAr: string;
  defaultCover: string;
  badgeText: string;
  heroCtaFallback: string;
  catalogHeading: string;
  catalogSubheading: string;
  trustTiles: ReadonlyArray<{
    label: string;
    value: string;
    sub: string;
  }>;
}

export function resolveStoreThemeId(category?: string | null): StoreThemeId {
  const normalized = (category ?? '').trim();
  if (normalized === 'صيدلية' || normalized.includes('صيدل') || normalized.includes('طب') || normalized.includes('صح')) {
    return 'pharmacy';
  }
  if (normalized === 'إكسسوارات' || normalized.includes('إكسسوار') || normalized.includes('مجوهرات') || normalized.includes('ساعات')) {
    return 'accessories';
  }
  return 'fashion';
}

export function getStoreThemeConfig(category?: string | null, deliveryEta?: string | null): StoreThemeConfig {
  const id = resolveStoreThemeId(category);
  const eta = deliveryEta || '2 إلى 4 أيام عمل';

  if (id === 'pharmacy') {
    return {
      id: 'pharmacy',
      nameAr: 'صيدلية وعناية صحية',
      defaultCover: '/store-cover-pharmacy.svg',
      badgeText: 'صيدلية معتمدة · منتجات أصلية 100%',
      heroCtaFallback: 'تصفّح المنتجات الطبية ←',
      catalogHeading: 'الأدوية ومنتجات العناية',
      catalogSubheading: 'منتجات أصلية ومختبرة بتخزين آمن وتوصيل سريع حتى باب منزلك.',
      trustTiles: [
        { label: 'الأصالة', value: '100%', sub: 'منتجات أصلية ومعتمدة' },
        { label: 'التخزين', value: 'آمن', sub: 'معايير حفظ طبية دقيقة' },
        { label: 'التوصيل', value: 'سريع', sub: eta }
      ]
    };
  }

  if (id === 'accessories') {
    return {
      id: 'accessories',
      nameAr: 'بوتيك إكسسوارات وهدايا',
      defaultCover: '/store-cover-accessories.svg',
      badgeText: 'تشكيلة مختارة · تغليف فاخر',
      heroCtaFallback: 'استكشف التشكيلة ←',
      catalogHeading: 'تشكيلتنا المختارة',
      catalogSubheading: 'قطع أنيقة وتفاصيل مميزة تضيف لمسة فاخرة لكل إطلالة.',
      trustTiles: [
        { label: 'التغليف', value: 'فاخر', sub: 'جاهز للإهداء مباشرة' },
        { label: 'الضمان', value: 'مضمون', sub: 'خامات منتقاة بعناية' },
        { label: 'التوصيل', value: 'مؤمّن', sub: eta },
        { label: 'التتبع', value: 'مباشر', sub: 'تحديث لحظي للطلب' }
      ]
    };
  }

  return {
    id: 'fashion',
    nameAr: 'ملابس وأزياء',
    defaultCover: '/store-cover-default.jpg',
    badgeText: category || 'ملابس وأزياء',
    heroCtaFallback: 'تصفّح المنتجات ←',
    catalogHeading: 'منتجاتنا',
    catalogSubheading: 'اختار المقاس واللون وأضف للسلة بضغطة واحدة.',
    trustTiles: [
      { label: 'الخامة', value: 'أصلية', sub: 'جودة مضمونة 100%' },
      { label: 'التوصيل', value: '2–4', sub: eta },
      { label: 'الدفع', value: 'آمن', sub: 'دفع إلكتروني مضمون' },
      { label: 'التتبع', value: 'مباشر', sub: 'تحديث فوري حتى الاستلام' }
    ]
  };
}
