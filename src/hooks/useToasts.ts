import { useCallback, useRef, useState } from 'react';

export type ToastTone = 'indigo' | 'emerald' | 'amber' | 'rose';

export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const counterRef = useRef(1);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = 'indigo') => {
    const id = counterRef.current;
    counterRef.current += 1;
    setToasts((prev) => [...prev, { id, message, tone }]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  return { toasts, showToast, dismissToast };
}
