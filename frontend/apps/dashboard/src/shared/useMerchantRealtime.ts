import { useEffect } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, getTabSessionToken } from './api';

export function useMerchantRealtime(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const tabToken = getTabSessionToken();
    const hubUrl = tabToken
      ? `${API_BASE_URL}/hubs/merchant?tab_token=${encodeURIComponent(tabToken)}`
      : `${API_BASE_URL}/hubs/merchant`;

    const connection = new HubConnectionBuilder()
      .withUrl(hubUrl, { withCredentials: true })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    const invalidateAll = () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['dev-shipments'] });
    };

    connection.on('OrderPlaced', invalidateAll);
    connection.on('PaymentStatusChanged', invalidateAll);
    connection.on('ShipmentStatusChanged', invalidateAll);
    connection.onreconnected(invalidateAll);

    void connection.start().catch(() => {
      // Non-fatal in offline/test setups; reconnect will retry
    });

    return () => {
      void connection.stop();
    };
  }, [enabled, queryClient]);
}
