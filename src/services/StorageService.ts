import type { QuoteRequest } from '../models/types';

export class StorageService {
  private readonly storageKey: string;
  private memoryFallback: QuoteRequest[] = [];

  constructor(storageKey: string = 'sky_company_quote_requests_v1') {
    this.storageKey = storageKey;
  }

  public getRequests(): QuoteRequest[] {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QuoteRequest[]) : [];
    } catch {
      return [...this.memoryFallback];
    }
  }

  public saveRequest(request: QuoteRequest): QuoteRequest[] {
    const existing = this.getRequests();
    const updated = [request, ...existing].slice(0, 20);
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(updated));
    } catch {
      this.memoryFallback = updated;
    }
    return updated;
  }

  public clearRequests(): void {
    try {
      window.localStorage.removeItem(this.storageKey);
    } catch {
      // Ігноруємо помилку середовища без localStorage
    }
    this.memoryFallback = [];
  }
}
