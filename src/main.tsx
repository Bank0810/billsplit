import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import {
  SW_EVENT_APPLY_UPDATE,
  SW_EVENT_NEED_REFRESH,
  SW_EVENT_OFFLINE_READY,
} from './hooks/useSWStatus';
import './index.css';

if (typeof window !== 'undefined') {
  const updateSW = registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent(SW_EVENT_OFFLINE_READY));
    },
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent(SW_EVENT_NEED_REFRESH));
    },
  });

  window.addEventListener(SW_EVENT_APPLY_UPDATE, () => {
    void updateSW(true);
  });
}

createRoot(document.getElementById('root')!).render(<App />);
