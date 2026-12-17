interface LanHostPluginInterface {
  getLanIps(): Promise<{ lanIps?: string[] }>;
  startServer(opts: { port: number }): Promise<{ running: boolean; port: number; lanIps?: string[] }>;
  stopServer(): Promise<{ running: boolean }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    LanHost?: LanHostPluginInterface;
  };
}

function getLanHostPlugin(): LanHostPluginInterface | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.LanHost ?? null;
}

export function isMobileNativeHostAvailable(): boolean {
  return Boolean(getLanHostPlugin());
}

export async function getMobileLanIps(): Promise<string[]> {
  const plugin = getLanHostPlugin();
  if (!plugin) return [];
  try {
    const res = await plugin.getLanIps();
    return res.lanIps || [];
  } catch {
    return [];
  }
}

export async function startMobileLanHost(
  port = 3000,
): Promise<{ baseUrl: string; lanIps: string[] } | null> {
  const plugin = getLanHostPlugin();
  if (!plugin) return null;
  const res = await plugin.startServer({ port });
  return {
    baseUrl: `http://127.0.0.1:${res.port || port}`,
    lanIps: res.lanIps || [],
  };
}
