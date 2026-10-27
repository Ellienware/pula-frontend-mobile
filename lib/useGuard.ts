import { useRef, useState } from 'react';
import { createGuard } from './walletLogic';

/** React Native wrapper around createGuard: ignores a second call while the first runs (double tap); pairs with a server idempotency key. */
export function useGuard() {
  const guard = useRef(createGuard());
  const [loading, setLoading] = useState(false);
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    return guard.current.run(async () => {
      setLoading(true);
      try {
        return await fn();
      } finally {
        setLoading(false);
      }
    });
  }
  return { loading, run };
}
