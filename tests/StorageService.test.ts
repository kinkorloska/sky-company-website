import { beforeEach, describe, expect, it } from 'vitest';
import type { QuoteRequest } from '../src/models/types';
import { StorageService } from '../src/services/StorageService';

describe('StorageService', () => {
  const storage = new StorageService('test_sky_company_requests');

  beforeEach(() => {
    storage.clearRequests();
  });

  it('зберігає та зчитує історію заявок у localStorage зі збереженням доставки й ПДВ', () => {
    const sample: QuoteRequest = {
      id: 'SKY-100001',
      createdAt: '18.12.2026, 10:00:00',
      customerName: 'Петренко Ігор',
      companyName: 'ТОВ «Автомагістраль»',
      edrpou: '40388327',
      phone: '+380662855453',
      email: 'info@avto.ua',
      productId: 'bnd-60-90',
      productName: 'БНД 60/90',
      tons: 24,
      packaging: 'bulk',
      deliveryDistanceKm: 120,
      includeVat: true,
      comment: 'Термінове відвантаження',
      estimatedTotalUAH: 762557,
    };

    expect(storage.getRequests()).toHaveLength(0);
    storage.saveRequest(sample);

    const saved = storage.getRequests();
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe('SKY-100001');
    expect(saved[0].deliveryDistanceKm).toBe(120);
    expect(saved[0].includeVat).toBe(true);
    expect(saved[0].estimatedTotalUAH).toBe(762557);
  });

  it('очищує збережену історію заявок', () => {
    storage.saveRequest({
      id: 'SKY-100002',
      createdAt: '18.12.2026, 10:15:00',
      customerName: 'Мельник Олег',
      companyName: 'ФОП Мельник',
      edrpou: '',
      phone: '0662855453',
      email: '',
      productId: 'bn-70-30',
      productName: 'БН 70/30',
      tons: 5,
      packaging: 'drums',
      deliveryDistanceKm: 0,
      includeVat: false,
      comment: '',
    });

    expect(storage.getRequests()).toHaveLength(1);
    storage.clearRequests();
    expect(storage.getRequests()).toHaveLength(0);
  });
});
