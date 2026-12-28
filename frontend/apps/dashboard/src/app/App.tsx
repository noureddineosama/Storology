import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MerchantLayout } from './MerchantLayout';
import { LoginPage } from '../features/auth/ui/LoginPage';
import { OnboardingPage } from '../features/onboarding/ui/OnboardingPage';
import { PlatformLayout } from '../features/platform/ui/PlatformLayout';
import { AdminDashboardPage } from '../features/platform/ui/AdminDashboardPage';
import { OwnerDashboardPage } from '../features/platform/ui/OwnerDashboardPage';
import { ProductsPage } from '../features/catalog/ui/ProductsPage';
import { ProductEditPage } from '../features/catalog/ui/ProductEditPage';
import { DashboardPage } from '../features/orders/ui/DashboardPage';
import { ShippingSimulatorPage } from '../features/shipping/ui/ShippingSimulatorPage';
import { WalletPage } from '../features/wallet/ui/WalletPage';
import { SettingsPage } from '../features/settings/ui/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: false
    }
  }
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          {/* Platform Owner Portal */}
          <Route path="/owner" element={<PlatformLayout requiredRole="Owner" />}>
            <Route index element={<OwnerDashboardPage section="overview" />} />
            <Route path="revenue" element={<OwnerDashboardPage section="revenue" />} />
            <Route path="admins" element={<OwnerDashboardPage section="admins" />} />
          </Route>
          {/* Platform Admin Portal */}
          <Route path="/admin" element={<PlatformLayout requiredRole="Admin" />}>
            <Route index element={<AdminDashboardPage section="overview" />} />
            <Route path="stores" element={<AdminDashboardPage section="stores" />} />
            <Route path="orders" element={<AdminDashboardPage section="orders" />} />
          </Route>
          {/* Canonical Merchant-Scoped Dashboard Routes */}
          <Route path="/m/:storeSlug" element={<MerchantLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/:productId" element={<ProductEditPage />} />
            <Route path="payments" element={<Navigate to="../settings?tab=payments" replace />} />
            <Route path="orders/:orderId" element={<Navigate to="../dashboard" replace />} />
            <Route path="shipping" element={<ShippingSimulatorPage />} />
            <Route path="wallet" element={<WalletPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          {/* Legacy / Root Routes: automatically canonicalized to /m/:storeSlug/... inside MerchantLayout */}
          <Route element={<MerchantLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/setup" element={<Navigate to="/onboarding" replace />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:productId" element={<ProductEditPage />} />
            <Route path="/payments" element={<Navigate to="/settings?tab=payments" replace />} />
            <Route path="/orders/:orderId" element={<Navigate to="/dashboard" replace />} />
            <Route path="/shipping" element={<ShippingSimulatorPage />} />
            <Route path="/wallet" element={<WalletPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
