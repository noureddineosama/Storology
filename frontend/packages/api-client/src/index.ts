export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errorCode?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly problem?: ProblemDetails;

  constructor(status: number, message: string, errorCode = 'api.error', problem?: ProblemDetails) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.problem = problem;
  }
}

export interface CurrentMerchantDto {
  merchantId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  store?: {
    storeId: string;
    name: string;
    slug: string;
    flatShippingFeePiasters: number;
    currency: string;
  } | null;
  roles?: string[];
}

export interface PlatformStoreSummaryDto {
  storeId: string;
  name: string;
  slug: string;
  category: string;
  ownerName: string;
  contactEmail: string;
  contactPhone: string;
  governorate: string;
  productCount: number;
  orderCount: number;
  gmvPiasters: number;
  commissionPiasters: number;
  createdAtUtc: string;
}

export interface PlatformRecentOrderDto {
  orderId: string;
  orderNumber: string;
  storeName: string;
  storeSlug: string;
  customerName: string;
  customerPhone: string;
  totalPiasters: number;
  status: string;
  createdAtUtc: string;
}

export interface PlatformOverviewDto {
  totalStores: number;
  totalMerchants: number;
  totalProducts: number;
  totalOrders: number;
  totalGmvPiasters: number;
  totalCommissionPiasters: number;
  commissionRatePercent: number;
  categoryBreakdown: Array<{ category: string; count: number }>;
  stores: PlatformStoreSummaryDto[];
  recentOrders: PlatformRecentOrderDto[];
}

export interface PlatformUserDto {
  userId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  isBlocked: boolean;
  roles: string[];
  storeName?: string | null;
  storeSlug?: string | null;
}

export interface StoreDto {
  storeId: string;
  name: string;
  slug: string;
  category: string;
  tagline?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  ownerName: string;
  contactEmail: string;
  contactPhone: string;
  whatsApp?: string | null;
  governorate: string;
  pickupAddress?: string | null;
  flatShippingFeePiasters: number;
  currency: string;
  deliveryEta: string;
  returnPolicy?: string | null;
  privacyPolicy?: string | null;
}

export interface ProductVariantDto {
  variantId: string;
  sku: string;
  size?: string | null;
  color?: string | null;
  displayLabel: string;
  pricePiasters: number;
  stockOnHand: number;
  stockReserved: number;
  availableStock: number;
  weightGrams: number;
}

export interface ProductDetailDto {
  productId: string;
  storeId: string;
  name: string;
  slug: string;
  category: string;
  description?: string | null;
  primaryImageUrl?: string | null;
  galleryUrls: string[];
  isPublished: boolean;
  isFeatured: boolean;
  variants: ProductVariantDto[];
}

export interface MerchantProductListItemDto {
  productId: string;
  name: string;
  slug: string;
  category: string;
  primaryImageUrl?: string | null;
  primarySku: string;
  minPricePiasters: number;
  totalAvailableStock: number;
  variantCount: number;
  isPublished: boolean;
  isFeatured: boolean;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface MerchantProductsOverviewDto {
  totalProducts: number;
  publishedCount: number;
  totalStockUnits: number;
  outOfStockCount: number;
  items: MerchantProductListItemDto[];
  pagination?: PaginationMeta;
}

export interface PaymentSettingsDto {
  paymobCardEnabled: boolean;
  publicKey?: string | null;
  hasSecretKey: boolean;
  hasHmacSecret: boolean;
  cardIntegrationId?: string | null;
  useFakeGateway: boolean;
  fakeGatewayAllowed: boolean;
  webhookUrl: string;
}

export interface MerchantOrderSummaryDto {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  orderStatus: string;
  paymentStatus: string;
  needsRefund: boolean;
  needsRefundReason?: string | null;
  shipmentStatus?: string | null;
  trackingNumber?: string | null;
  subtotalPiasters: number;
  shippingFeePiasters: number;
  totalPiasters: number;
  currency: string;
  itemsCount: number;
  createdAtUtc: string;
}

export interface MerchantDashboardDto {
  totalPaidSalesPiasters: number;
  totalOrdersCount: number;
  completedOrdersCount: number;
  needsRefundCount: number;
  totalCommissionPiasters: number;
  walletBalancePiasters: number;
  currency: string;
  recentOrders: MerchantOrderSummaryDto[];
}

export interface OrderTimelineItemDto {
  title: string;
  detail: string;
  occurredAtUtc: string;
}

export interface MerchantOrderDetailDto {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  needsRefund: boolean;
  needsRefundReason?: string | null;
  subtotalPiasters: number;
  shippingFeePiasters: number;
  totalPiasters: number;
  currency: string;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string | null;
  customerEmail?: string | null;
  governorate: string;
  area: string;
  street: string;
  building?: string | null;
  floor?: string | null;
  apartment?: string | null;
  deliveryNotes?: string | null;
  paymentProvider?: string | null;
  externalTransactionId?: string | null;
  hmacVerified: boolean;
  shipmentId?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  shipmentStatus?: string | null;
  createdAtUtc: string;
  paidAtUtc?: string | null;
  completedAtUtc?: string | null;
  items: Array<{
    orderItemId: string;
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    sku: string;
    unitPricePiasters: number;
    quantity: number;
    lineTotalPiasters: number;
    currentStockOnHand: number;
  }>;
  timeline: OrderTimelineItemDto[];
}

export interface StoreShipmentDto {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  governorate: string;
  carrier: string;
  trackingNumber: string;
  status: string;
  orderStatus: string;
  createdAtUtc: string;
  etaFromUtc: string;
  etaToUtc: string;
  events: Array<{
    status: string;
    titleAr: string;
    descriptionAr: string;
    occurredAtUtc: string;
  }>;
}

export interface MerchantWalletDto {
  currentBalancePiasters: number;
  totalCommissionsPiasters: number;
  commissionRatePercent: number;
  currency: string;
  entries: Array<{
    entryId: string;
    orderId?: string | null;
    entryType: string;
    amountPiasters: number;
    balanceAfterPiasters: number;
    descriptionAr: string;
    createdAtUtc: string;
  }>;
}

export interface StorefrontStoreDto {
  storeId: string;
  name: string;
  slug: string;
  category: string;
  tagline?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  contactPhone: string;
  whatsApp?: string | null;
  governorate: string;
  flatShippingFeePiasters: number;
  currency: string;
  deliveryEta: string;
  returnPolicy?: string | null;
  privacyPolicy?: string | null;
}

export interface StorefrontProductCardDto {
  productId: string;
  name: string;
  slug: string;
  category: string;
  primaryImageUrl?: string | null;
  minPricePiasters: number;
  totalAvailableStock: number;
  isFeatured: boolean;
  defaultVariantId: string;
  variantSummary: string;
}

export interface StorefrontCatalogDto {
  store: StorefrontStoreDto;
  products: StorefrontProductCardDto[];
}

export interface StorefrontProductPageDto {
  store: StorefrontStoreDto;
  product: ProductDetailDto;
}

export interface PlaceCheckoutOrderResult {
  orderId: string;
  orderNumber: string;
  subtotalPiasters: number;
  shippingFeePiasters: number;
  totalPiasters: number;
  currency: string;
  orderStatus: string;
  paymentStatus: string;
}

export interface InitiatePaymentResult {
  paymentAttemptId: string;
  provider: string;
  checkoutUrl: string;
  isFakeGateway: boolean;
}

export interface StorefrontOrderStatusDto {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  needsRefund: boolean;
  subtotalPiasters: number;
  shippingFeePiasters: number;
  totalPiasters: number;
  currency: string;
  trackingNumber?: string | null;
  shipmentStatus?: string | null;
  trackingToken?: string | null;
  timeline: OrderTimelineItemDto[];
}

export interface PublicTrackingDto {
  storeName: string;
  storeSlug: string;
  storeContactPhone: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  trackingNumber: string;
  carrier: string;
  shipmentStatus: string;
  totalWeightGrams: number;
  recipientName: string;
  governorate: string;
  subtotalPiasters: number;
  shippingFeePiasters: number;
  totalPiasters: number;
  currency: string;
  etaFromUtc: string;
  etaToUtc: string;
  events: Array<{
    status: string;
    titleAr: string;
    descriptionAr: string;
    occurredAtUtc: string;
  }>;
  items: Array<{
    productName: string;
    variantLabel: string;
    quantity: number;
    lineTotalPiasters: number;
  }>;
}

export interface ApiClientOptions {
  getTabToken?: () => string | null;
  setTabToken?: (token: string | null) => void;
}

export function createApiClient(baseUrl: string, options?: ApiClientOptions) {
  const root = baseUrl.replace(/\/$/, '');

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const tabToken = options?.getTabToken?.();
    const res = await fetch(`${root}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(tabToken ? { 'X-Storology-Tab-Token': tabToken } : {}),
        ...(init?.headers ?? {})
      }
    });

    const issuedTabToken = res.headers.get('X-Storology-Tab-Token');
    if (issuedTabToken) {
      options?.setTabToken?.(issuedTabToken);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const text = await res.text();
    const data = text ? JSON.parse(text) as unknown : undefined;

    if (!res.ok) {
      const problem = data as ProblemDetails | undefined;
      throw new ApiError(
        res.status,
        problem?.detail ?? problem?.title ?? `HTTP ${res.status}`,
        problem?.errorCode ?? 'api.error',
        problem
      );
    }

    return data as T;
  }

  return {
    baseUrl: root,
    request,

    // Auth
    register: (body: { fullName: string; email: string; password: string }) =>
      request<{ merchantId: string; email: string; requiresEmailVerification: boolean; verificationCode?: string | null }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(body)
      }),
    verifyEmail: (body: { email: string; code: string }) =>
      request<{ merchantId: string; email: string; fullName: string; storeId?: string | null }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify(body)
      }),
    resendCode: (email: string) =>
      request<{ verificationCode?: string | null }>('/api/auth/resend-code', { method: 'POST', body: JSON.stringify({ email }) }),
    login: (body: { email: string; password: string }) =>
      request<{ merchantId: string; email: string; fullName: string; storeId?: string | null; storeSlug?: string | null }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body)
      }),
    logout: async () => {
      try {
        await request<void>('/api/auth/logout', { method: 'POST' });
      } finally {
        options?.setTabToken?.(null);
      }
    },
    me: () => request<CurrentMerchantDto>('/api/auth/me'),
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      request<void>('/api/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),

    // Merchant Store, Catalog, Payments, Orders, Wallet
    getStore: () => request<StoreDto | null>('/api/merchant/store'),
    upsertStore: (body: Omit<StoreDto, 'storeId' | 'currency'>) =>
      request<StoreDto>('/api/merchant/store', { method: 'PUT', body: JSON.stringify(body) }),
    checkSlug: (slug: string, storeName?: string) =>
      request<{ available: boolean; normalizedSlug: string; reason?: string | null; suggestedSlug: string }>(
        `/api/merchant/store/check-slug?slug=${encodeURIComponent(slug)}${storeName ? `&storeName=${encodeURIComponent(storeName)}` : ''}`
      ),

    listProducts: (params?: { search?: string; status?: string; sort?: string; page?: number; pageSize?: number }) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set('search', params.search);
      if (params?.status) qs.set('status', params.status);
      if (params?.sort) qs.set('sort', params.sort);
      if (params?.page) qs.set('page', String(params.page));
      if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
      const q = qs.toString();
      return request<MerchantProductsOverviewDto>(`/api/merchant/products${q ? `?${q}` : ''}`);
    },
    getProduct: (productId: string) => request<ProductDetailDto>(`/api/merchant/products/${productId}`),
    createProduct: (body: {
      name: string;
      slug?: string | null;
      category: string;
      description?: string | null;
      primaryImageUrl?: string | null;
      galleryUrls?: string[];
      isPublished: boolean;
      isFeatured: boolean;
      variants: Array<{
        variantId?: string | null;
        sku: string;
        size?: string | null;
        color?: string | null;
        pricePiasters: number;
        stockOnHand: number;
        weightGrams: number;
      }>;
    }) => request<ProductDetailDto>('/api/merchant/products', { method: 'POST', body: JSON.stringify(body) }),
    updateProduct: (productId: string, body: unknown) =>
      request<ProductDetailDto>(`/api/merchant/products/${productId}`, { method: 'PUT', body: JSON.stringify(body) }),
    deleteProduct: (productId: string) =>
      request<void>(`/api/merchant/products/${productId}`, { method: 'DELETE' }),
    uploadImage: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return request<{ url: string }>('/api/merchant/uploads/images', { method: 'POST', body: form });
    },

    getPaymentSettings: () => request<PaymentSettingsDto>('/api/merchant/payments/settings'),
    updatePaymentSettings: (body: {
      paymobCardEnabled: boolean;
      publicKey?: string | null;
      secretKey?: string | null;
      hmacSecret?: string | null;
      cardIntegrationId?: string | null;
      useFakeGateway: boolean;
    }) => request<PaymentSettingsDto>('/api/merchant/payments/settings', { method: 'PUT', body: JSON.stringify(body) }),

    getDashboard: () => request<MerchantDashboardDto>('/api/merchant/dashboard'),
    listOrders: (params?: { status?: string; page?: number; pageSize?: number }) => {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      if (params?.page) qs.set('page', String(params.page));
      if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
      const q = qs.toString();
      return request<PagedResult<MerchantOrderSummaryDto>>(`/api/merchant/orders${q ? `?${q}` : ''}`);
    },
    getOrderDetail: (orderId: string) => request<MerchantOrderDetailDto>(`/api/merchant/orders/${orderId}`),
    prepareOrder: (orderId: string) => request<void>(`/api/merchant/orders/${orderId}/prepare`, { method: 'POST' }),
    getWallet: (params?: { page?: number; pageSize?: number }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set('page', String(params.page));
      if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
      const q = qs.toString();
      return request<MerchantWalletDto>(`/api/merchant/wallet${q ? `?${q}` : ''}`);
    },

    // Platform Admin & Owner
    getPlatformOverview: () => request<PlatformOverviewDto>('/api/platform/overview'),
    getPlatformUsers: () => request<PlatformUserDto[]>('/api/platform/users'),
    setUserAdminRole: (userId: string, isAdmin: boolean) =>
      request<{ userId: string; roles: string[] }>(`/api/platform/users/${userId}/admin-role`, {
        method: 'POST',
        body: JSON.stringify({ isAdmin })
      }),
    setUserBlocked: (userId: string, isBlocked: boolean) =>
      request<{ userId: string; isBlocked: boolean }>(`/api/platform/users/${userId}/block`, {
        method: 'POST',
        body: JSON.stringify({ isBlocked })
      }),

    // Dev Simulator (authenticated merchant, store-scoped)
    listDevShipments: () => request<StoreShipmentDto[]>('/api/dev/shipping/shipments'),
    advanceDevShipment: (shipmentId: string) =>
      request<{ status: string }>(`/api/dev/shipping/${shipmentId}/advance`, { method: 'POST' }),
    completeFakePayment: (paymentAttemptId: string, outcome: 'succeed' | 'fail' | 'pending') =>
      request<{ accepted: boolean; duplicate: boolean }>('/api/dev/fake-payment/complete', {
        method: 'POST',
        body: JSON.stringify({ paymentAttemptId, outcome })
      }),

    // Storefront
    getStorefrontCatalog: (slug: string) => request<StorefrontCatalogDto>(`/api/storefront/${encodeURIComponent(slug)}`),
    getStorefrontProduct: (slug: string, productSlug: string) =>
      request<StorefrontProductPageDto>(`/api/storefront/${encodeURIComponent(slug)}/products/${encodeURIComponent(productSlug)}`),
    checkout: (slug: string, idempotencyKey: string, body: unknown) =>
      request<PlaceCheckoutOrderResult>(`/api/storefront/${encodeURIComponent(slug)}/checkout`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(body)
      }),
    initiatePayment: (slug: string, orderId: string, idempotencyKey: string) =>
      request<InitiatePaymentResult>(`/api/storefront/${encodeURIComponent(slug)}/orders/${orderId}/pay`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey }
      }),
    getOrderStatus: (slug: string, orderId: string) =>
      request<StorefrontOrderStatusDto>(`/api/storefront/${encodeURIComponent(slug)}/orders/${orderId}/status`),
    lookupTracking: (slug: string, code: string, phone: string) =>
      request<{ trackingToken: string; orderNumber: string; trackingNumber: string }>(
        `/api/storefront/${encodeURIComponent(slug)}/track/lookup`,
        { method: 'POST', body: JSON.stringify({ code, phone }) }
      ),
    getPublicTracking: (slug: string, trackingToken: string) =>
      request<PublicTrackingDto>(`/api/storefront/${encodeURIComponent(slug)}/track/${encodeURIComponent(trackingToken)}`)
  };
}
