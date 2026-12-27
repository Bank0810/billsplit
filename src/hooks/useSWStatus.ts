import { useEffect, useState } from 'react';

export interface SWStatusState {
  isControlled: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
  cacheCount: number;
}

export const SW_EVENT_OFFLINE_READY = 'billsplit:sw-offline-ready';
export const SW_EVENT_NEED_REFRESH = 'billsplit:sw-need-refresh';
export const SW_EVENT_APPLY_UPDATE = 'billsplit:sw-apply-update';

export function useSWStatus(): SWStatusState {
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isControlled, setIsControlled] = useState(
    typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      !!navigator.serviceWorker.controller
  );
  const [cacheCount, setCacheCount] = useState(0);

  useEffect(() => {
    const inspectCaches = async () => {
      if (typeof caches === 'undefined') return;
      try {
        const keys = await caches.keys();
        let totalEntries = 0;
        for (const k of keys) {
          const cache = await caches.open(k);
          const entries = await cache.keys();
          totalEntries += entries.length;
        }
        setCacheCount(totalEntries);
        if (totalEntries > 0) {
          setOfflineReady(true);
        }
      } catch {
        // Ignore cache access errors
      }
    };

    const onOfflineReady = () => {
      setOfflineReady(true);
      void inspectCaches();
    };

    const onNeedRefresh = () => {
      setUpdateAvailable(true);
    };

    const onControllerChange = () => {
      setIsControlled(true);
      void inspectCaches();
    };

    window.addEventListener(SW_EVENT_OFFLINE_READY, onOfflineReady);
    window.addEventListener(SW_EVENT_NEED_REFRESH, onNeedRefresh);

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      navigator.serviceWorker.ready
        .then(() => {
          setIsControlled(true);
          void inspectCaches();
        })
        .catch(() => {});
    }

    void inspectCaches();

    return () => {
      window.removeEventListener(SW_EVENT_OFFLINE_READY, onOfflineReady);
      window.removeEventListener(SW_EVENT_NEED_REFRESH, onNeedRefresh);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, []);

  return {
    isControlled,
    offlineReady,
    updateAvailable,
    cacheCount,
  };
}

export function triggerSWUpdate(): void {
  window.dispatchEvent(new CustomEvent(SW_EVENT_APPLY_UPDATE));
}
