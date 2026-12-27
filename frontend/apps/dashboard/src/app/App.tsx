import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MerchantLayout } from './MerchantLayout';
import { LoginPage } from '../features/auth/ui/LoginPage';
import { StoreSetupPage } from '../features/store/ui/StoreSetupPage';
import { ProductsPage } from '../features/catalog/ui/ProductsPage';
import { ProductEditPage } from '../features/catalog/ui/ProductEditPage';
import { PaymentsPage } from '../features/payments/ui/PaymentsPage';
import { DashboardPage } from '../features/orders/ui/DashboardPage';
import { OrderDetailPage } from '../features/orders/ui/OrderDetailPage';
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
          <Route element={<MerchantLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/setup" element={<StoreSetupPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:productId" element={<ProductEditPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/orders/:orderId" element={<OrderDetailPage />} />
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
