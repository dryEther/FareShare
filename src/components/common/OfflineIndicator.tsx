import React from 'react';
import { WifiOff, RefreshCw, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, pendingCount, isSyncing, syncPendingQueue } = useOnlineStatus();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 z-40 flex items-center justify-between sm:justify-start gap-3 rounded-2xl bg-slate-900/95 border border-slate-700/80 p-3 text-xs shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        {!isOnline ? (
          <div className="flex items-center justify-center w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <WifiOff className="w-4 h-4 animate-pulse" />
          </div>
        ) : (
          <div className="flex items-center justify-center w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        )}

        <div>
          <p className="font-semibold text-white">
            {!isOnline ? 'Offline Mode Active' : 'Back Online'}
          </p>
          <p className="text-slate-400 text-[11px]">
            {pendingCount > 0
              ? `${pendingCount} change${pendingCount > 1 ? 's' : ''} saved locally & queued`
              : 'Local data cache is active for zero latency'}
          </p>
        </div>
      </div>

      {pendingCount > 0 && isOnline && (
        <button
          type="button"
          onClick={syncPendingQueue}
          disabled={isSyncing}
          aria-label={isSyncing ? 'Syncing pending changes' : 'Sync pending changes now'}
          title={isSyncing ? 'Syncing...' : 'Sync Now'}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition active:scale-95 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
        </button>
      )}
    </div>
  );
};
