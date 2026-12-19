import { checkConnection } from '../repositories/health.repository.js';

export async function getHealthStatus(): Promise<{ status: string; database: string }> {
  const connected = await checkConnection();
  return {
    status: 'ok',
    database: connected ? 'connected' : 'disconnected',
  };
}
