import type { DiscoveredLanHost } from '../types/game';

interface LanHostPluginInterface {
  getLanIps(): Promise<{ lanIps?: string[] }>;
  startServer(opts: { port: number }): Promise<{ running: boolean; port: number; lanIps?: string[] }>;
  stopServer(): Promise<{ running: boolean }>;
  openHotspotSettings(): Promise<{ opened: boolean }>;
  openWifiSettings(): Promise<{ opened: boolean }>;
  discoverHosts(): Promise<{ hosts?: DiscoveredLanHost[] }>;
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

export async function openMobileHotspotSettings(): Promise<boolean> {
  const plugin = getLanHostPlugin();
  if (!plugin?.openHotspotSettings) return false;
  try {
    const res = await plugin.openHotspotSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function openMobileWifiSettings(): Promise<boolean> {
  const plugin = getLanHostPlugin();
  if (!plugin?.openWifiSettings) return false;
  try {
    const res = await plugin.openWifiSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function discoverMobileLanHosts(): Promise<DiscoveredLanHost[]> {
  const plugin = getLanHostPlugin();
  if (!plugin?.discoverHosts) return [];
  try {
    const res = await plugin.discoverHosts();
    return Array.isArray(res?.hosts) ? res.hosts : [];
  } catch {
    return [];
  }
}
