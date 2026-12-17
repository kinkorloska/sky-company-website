import { describe, expect, it } from 'vitest';
import { BitumenCalculator } from '../src/services/BitumenCalculator';

describe('BitumenCalculator', () => {
  const calculator = new BitumenCalculator();

  it('правильно визначає відсоток гуртової знижки за обсягом партії', () => {
    expect(calculator.getVolumeDiscountPercent(10)).toBe(0);
    expect(calculator.getVolumeDiscountPercent(20)).toBe(3);
    expect(calculator.getVolumeDiscountPercent(50)).toBe(5);
    expect(calculator.getVolumeDiscountPercent(100)).toBe(8);
  });

  it('коректно розраховує потребу бітуму за площею для всіх чотирьох типів робіт', () => {
    // 2500 м² * 0.05 м = 125 м³ * 2.35 т/м³ = 293.75 т * 0.055 = 16.16 т
    expect(calculator.estimateTonsByArea(2500, 50, 'asphalt_mix')).toBeCloseTo(16.16, 2);
    expect(calculator.estimateTonsByArea(1000, 2, 'surface_priming')).toBeCloseTo(0.85, 2);
    expect(calculator.estimateTonsByArea(500, 4, 'foundation_waterproofing')).toBeCloseTo(2.04, 2);
    expect(calculator.estimateTonsByArea(400, 5, 'roof_pouring')).toBeCloseTo(2.21, 2);
  });

  it('розраховує кількість рейсів бітумовозів та вартість доставки', () => {
    expect(calculator.calculateDelivery(20, 0)).toEqual({ trips: 0, cost: 0 });

    const singleTrip = calculator.calculateDelivery(24, 100);
    expect(singleTrip.trips).toBe(1);
    expect(singleTrip.cost).toBe(2200 + 100 * 78);

    const twoTrips = calculator.calculateDelivery(25, 100);
    expect(twoTrips.trips).toBe(2);
    expect(twoTrips.cost).toBe(2 * (2200 + 100 * 78));
  });

  it('виконує повний розрахунок вартості з урахуванням знижки, фасування, доставки та ПДВ', () => {
    const result = calculator.calculate({
      productId: 'bnd-60-90',
      mode: 'tonnage',
      tons: 24,
      packaging: 'bulk',
      deliveryDistanceKm: 120,
      includeVat: true,
    });

    // 24 * 26800 = 643200; знижка 3% = 19296; доставка 1 рейс 120 км = 11560
    expect(result.baseMaterialCost).toBe(643200);
    expect(result.discountPercent).toBe(3);
    expect(result.discountAmount).toBe(19296);
    expect(result.packagingSurcharge).toBe(0);
    expect(result.deliveryTrips).toBe(1);
    expect(result.deliveryCost).toBe(11560);
    expect(result.subtotalWithoutVat).toBe(635464);
    expect(result.vatAmount).toBe(Math.round(635464 * 0.2));
    expect(result.totalUAH).toBe(762557);
  });

  it('враховує доплату за фасування у бочки та вимкнення ПДВ', () => {
    const result = calculator.calculate({
      productId: 'bn-70-30',
      mode: 'tonnage',
      tons: 10,
      packaging: 'drums',
      deliveryDistanceKm: 0,
      includeVat: false,
    });

    expect(result.packagingSurcharge).toBe(10 * 1850);
    expect(result.vatAmount).toBe(0);
    expect(result.totalUAH).toBe(10 * 28900 + 18500);
  });

  it('повертає ідентичну суму у режимі площі та при перенесенні тоннажу у заявку', () => {
    const byArea = calculator.calculate({
      productId: 'bnd-60-90',
      mode: 'area',
      areaSqm: 2500,
      thicknessMm: 50,
      workType: 'asphalt_mix',
      packaging: 'bulk',
      deliveryDistanceKm: 120,
      includeVat: false,
    });

    const transferred = calculator.calculate({
      productId: byArea.product.id,
      mode: 'tonnage',
      tons: byArea.estimatedTons,
      packaging: 'bulk',
      deliveryDistanceKm: 120,
      includeVat: false,
    });

    expect(transferred.totalUAH).toBe(byArea.totalUAH);
    expect(transferred.deliveryCost).toBe(byArea.deliveryCost);
    expect(transferred.vatAmount).toBe(0);
  });

  it('генерує винятки для некоректних вхідних параметрів', () => {
    expect(() =>
      calculator.calculate({
        productId: 'non-existent',
        mode: 'tonnage',
        tons: 10,
        packaging: 'bulk',
        deliveryDistanceKm: 0,
        includeVat: true,
      })
    ).toThrow();

    expect(() =>
      calculator.calculate({
        productId: 'bmpa-70-100',
        mode: 'tonnage',
        tons: 10,
        packaging: 'bigbags',
        deliveryDistanceKm: 0,
        includeVat: true,
      })
    ).toThrow();

    expect(() => calculator.estimateTonsByArea(-100, 50, 'asphalt_mix')).toThrow();
    expect(() => calculator.calculateDelivery(10, 5000)).toThrow();
  });
});
