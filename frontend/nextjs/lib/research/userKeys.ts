/**
 * Per-user BYOK (Bring Your Own Key) storage.
 * Keys are stored ONLY inside the visitor's own browser localStorage —
 * never written to or shared on the deployed server.
 */

export interface UserApiKeys {
  provider: 'gemini' | 'openai';
  google_api_key: string;
  openai_api_key: string;
  tavily_api_key: string;
}

const STORAGE_KEY = 'factbyte-user-keys';

export const EMPTY_USER_KEYS: UserApiKeys = {
  provider: 'gemini',
  google_api_key: '',
  openai_api_key: '',
  tavily_api_key: '',
};

export function getUserKeys(): UserApiKeys {
  if (typeof window === 'undefined') return EMPTY_USER_KEYS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_USER_KEYS;
    const parsed = JSON.parse(raw) as Partial<UserApiKeys>;
    return {
      provider: parsed.provider === 'openai' ? 'openai' : 'gemini',
      google_api_key: typeof parsed.google_api_key === 'string' ? parsed.google_api_key.trim() : '',
      openai_api_key: typeof parsed.openai_api_key === 'string' ? parsed.openai_api_key.trim() : '',
      tavily_api_key: typeof parsed.tavily_api_key === 'string' ? parsed.tavily_api_key.trim() : '',
    };
  } catch {
    return EMPTY_USER_KEYS;
  }
}

export function saveUserKeys(next: Partial<UserApiKeys>): UserApiKeys {
  const current = getUserKeys();
  const merged: UserApiKeys = {
    provider: next.provider === 'openai' ? 'openai' : next.provider === 'gemini' ? 'gemini' : current.provider,
    google_api_key:
      next.google_api_key !== undefined ? next.google_api_key.trim() : current.google_api_key,
    openai_api_key:
      next.openai_api_key !== undefined ? next.openai_api_key.trim() : current.openai_api_key,
    tavily_api_key:
      next.tavily_api_key !== undefined ? next.tavily_api_key.trim() : current.tavily_api_key,
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota / private mode errors
    }
  }
  return merged;
}

export function clearUserKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function hasLocalUserKey(keys: UserApiKeys = getUserKeys()): boolean {
  return Boolean(keys.google_api_key || keys.openai_api_key);
}

/** Build per-request headers sent over WebSocket only for this user's own session. */
export function buildKeyHeaders(): Record<string, string> {
  const keys = getUserKeys();
  const headers: Record<string, string> = {};
  if (keys.google_api_key) headers.google_api_key = keys.google_api_key;
  if (keys.openai_api_key) headers.openai_api_key = keys.openai_api_key;
  if (keys.tavily_api_key) headers.tavily_api_key = keys.tavily_api_key;
  if (keys.google_api_key || keys.openai_api_key) {
    headers.llm_provider = keys.provider;
  }
  return headers;
}
