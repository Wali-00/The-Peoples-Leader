/**
 * Talks to the Spring Boot backend (backend/ folder).
 * The address comes from VITE_API_URL in frontend/.env, or localhost:8080.
 */
export class ApiClient {
  static readonly baseUrl: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';
  private static readonly TIMEOUT_MS = 4000;

  /** Sends one request and returns the JSON answer. Throws if the server says no. */
  static async request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${ApiClient.baseUrl}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(ApiClient.TIMEOUT_MS),
    });
    if (!res.ok) {
      const problem = await res.json().catch(() => null);
      throw new Error(problem?.detail ?? `Server error ${res.status}`);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }

  /** True if the backend answers GET /api/status. */
  static async isOnline(): Promise<boolean> {
    try {
      const r = await ApiClient.request<{ status: string }>('GET', '/api/status');
      return r.status === 'ok';
    } catch {
      return false;
    }
  }
}
