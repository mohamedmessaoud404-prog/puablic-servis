import { NetworkError } from '../errors';

export async function maybeDelay(): Promise<void> {
  const latencyMode = import.meta.env.VITE_MOCK_LATENCY ?? 'on';
  if (latencyMode === 'off') return;
  const ms = 150 + Math.floor(Math.random() * 220);
  await new Promise((resolve) => setTimeout(resolve, ms));

  const errRate = Number(import.meta.env.VITE_MOCK_ERROR_RATE ?? 0);
  if (errRate > 0 && Math.random() < errRate) {
    throw new NetworkError();
  }
}
