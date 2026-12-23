import { useEffect, useRef } from 'react';
import { PaymentReminder } from '../types';
import { StorageService } from '../utils/storage';
import { CloudSyncService } from '../utils/cloudSync';

interface UseRealtimeSyncProps {
  userId?: string;
  enabled?: boolean;
  onRemoteSyncNeeded?: (reason: string, event: any) => void;
  onPaymentNudge?: (nudge: PaymentReminder) => void;
}

export function useRealtimeSync({
  userId,
  enabled = true,
  onRemoteSyncNeeded,
  onPaymentNudge,
}: UseRealtimeSyncProps) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const onRemoteSyncRef = useRef(onRemoteSyncNeeded);
  const onPaymentNudgeRef = useRef(onPaymentNudge);

  onRemoteSyncRef.current = onRemoteSyncNeeded;
  onPaymentNudgeRef.current = onPaymentNudge;

  useEffect(() => {
    if (
      !enabled ||
      !userId ||
      userId === 'usr_me' ||
      typeof window === 'undefined' ||
      !window.EventSource
    ) {
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let syncDebounceTimer: number | null = null;

    const triggerDebouncedSync = (reason: string, data: any) => {
      if (syncDebounceTimer !== null) {
        window.clearTimeout(syncDebounceTimer);
      }
      syncDebounceTimer = window.setTimeout(() => {
        syncDebounceTimer = null;
        onRemoteSyncRef.current?.(reason, data);
      }, 160);
    };

    const connect = async () => {
      if (cancelled) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      // Obtain a short-lived single-use SSE ticket so EventSource works even in strict iframes
      const ticket = await CloudSyncService.getSseTicket();
      if (cancelled) return;

      const url = ticket
        ? `/api/sync/subscribe?ticket=${encodeURIComponent(ticket)}`
        : `/api/sync/subscribe`;

      const es = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (!data || !data.type) return;

          if (data.type === 'db_sync') {
            triggerDebouncedSync(data.reason || 'remote_change', data);
          } else if (data.type === 'payment_nudge') {
            const nudge: PaymentReminder = {
              id: data.id || `nudge_${Date.now()}`,
              senderName: data.senderName,
              recipientId: data.targetUserId,
              recipientName: data.recipientName,
              amount: data.amount,
              currency: data.currency,
              groupTitle: data.groupTitle,
              customMessage: data.customMessage,
              timestamp: data.timestamp || new Date().toISOString(),
              read: false,
            };
            const current = StorageService.getNotifications();
            if (!current.some((n) => n.id === nudge.id)) {
              StorageService.saveNotifications([nudge, ...current]);
              onPaymentNudgeRef.current?.(nudge);
            }

            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`FareShare: ${data.senderName}`, {
                body: `${data.customMessage}`,
                icon: '/icon.svg',
              });
            }
          }
        } catch {
          // ignore malformed SSE payloads
        }
      };

      es.onerror = () => {
        es.close();
        if (eventSourceRef.current === es) {
          eventSourceRef.current = null;
        }
        if (!cancelled) {
          if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 5000);
        }
      };
    };

    connect();

    const handleOnline = () => {
      if (!eventSourceRef.current && !cancelled) {
        connect();
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (syncDebounceTimer !== null) window.clearTimeout(syncDebounceTimer);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [userId, enabled]);

  const sendPaymentNudge = async (params: {
    senderName: string;
    recipientId: string;
    recipientName: string;
    amount: number;
    currency: string;
    groupTitle: string;
    customMessage?: string;
  }) => {
    return CloudSyncService.sendPaymentNudge(params);
  };

  return { sendPaymentNudge };
}
