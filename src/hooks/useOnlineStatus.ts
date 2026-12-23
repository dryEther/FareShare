import { useEffect, useState, useCallback } from 'react';
import { StorageService } from '../utils/storage';
import { CloudSyncService } from '../utils/cloudSync';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const syncPendingQueue = useCallback(async () => {
    const list = StorageService.getPendingMutations();
    if (list.length === 0) {
      setPendingCount(0);
      return;
    }

    setIsSyncing(true);
    try {
      const { remaining } = await CloudSyncService.flushPendingMutations();
      setPendingCount(remaining);
      if (remaining === 0) {
        window.dispatchEvent(new CustomEvent('fareshare:sync-complete'));
      }
    } catch (err) {
      console.warn('Sync pending queue failed, will retry:', err);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const updatePending = () => {
      const list = StorageService.getPendingMutations();
      setPendingCount(list.length);
    };

    updatePending();

    const handleOnline = async () => {
      setIsOnline(true);
      await syncPendingQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
      updatePending();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(updatePending, 2500);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [syncPendingQueue]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    syncPendingQueue,
  };
}
