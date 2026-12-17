import type {
  BitumenProduct,
  CalculationInput,
  CalculationResult,
  WorkType,
} from '../models/types';
import { PACKAGING_SURCHARGE_UAH_PER_TON } from '../data/products';
import { ProductCatalog } from './ProductCatalog';

export class BitumenCalculator {
  public static readonly VAT_RATE = 0.2;
  public static readonly BITUMEN_TRUCK_CAPACITY_TONS = 24;
  public static readonly DELIVERY_RATE_UAH_PER_KM_PER_TRIP = 78;
  public static readonly DELIVERY_BASE_FEE_UAH = 2200;

  private readonly catalog: ProductCatalog;

  constructor(catalog: ProductCatalog = new ProductCatalog()) {
    this.catalog = catalog;
  }

  /**
   * Розраховує необхідну масу бітуму (у тоннах) за площею покриття, товщиною шару та типом робіт.
   */
  public estimateTonsByArea(
    areaSqm: number,
    thicknessMm: number,
    workType: WorkType
  ): number {
    if (!Number.isFinite(areaSqm) || areaSqm <= 0) {
      throw new Error('Площа робіт повинна бути додатним числом.');
    }
    if (!Number.isFinite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 300) {
      throw new Error('Товщина шару має бути в межах від 1 до 300 мм.');
    }

    let tons: number;
    switch (workType) {
      case 'asphalt_mix': {
        // Середня густина асфальтобетону ~2.35 т/м³, масова частка бітуму ~5.5%
        const volumeCubicMeters = areaSqm * (thicknessMm / 1000);
        const asphaltTons = volumeCubicMeters * 2.35;
        tons = asphaltTons * 0.055;
        break;
      }
      case 'surface_priming': {
        // Середня витрата емульсії: 0.7 кг/м² на базовий шар 1 мм + корекція
        const kgPerSqm = 0.7 + (thicknessMm - 1) * 0.15;
        tons = (areaSqm * Math.max(0.5, kgPerSqm)) / 1000;
        break;
      }
      case 'foundation_waterproofing': {
        // Густина будівельного бітуму ~1.02 т/м³ (прибл. 1.02 кг/м² на 1 мм товщини)
        tons = (areaSqm * thicknessMm * 1.02) / 1000;
        break;
      }
      case 'roof_pouring': {
        // Покрівельний бітум: ~1.05 кг/м² на 1 мм з урахуванням технологічного запасу 5%
        tons = (areaSqm * thicknessMm * 1.05 * 1.05) / 1000;
        break;
      }
    }

    return Math.round(Math.max(0.5, tons) * 100) / 100;
  }

  /**
   * Повертає відсоток гуртової знижки залежно від обсягу партії.
   */
  public getVolumeDiscountPercent(tons: number): number {
    if (tons >= 100) {
      return 8;
    }
    if (tons >= 50) {
      return 5;
    }
    if (tons >= 20) {
      return 3;
    }
    return 0;
  }

  /**
   * Розраховує кількість рейсів бітумовозів та вартість доставки від м. Полтава.
   */
  public calculateDelivery(
    tons: number,
    distanceKm: number
  ): { trips: number; cost: number } {
    if (!Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 1500) {
      throw new Error('Відстань доставки має бути в межах від 0 до 1500 км.');
    }

    if (distanceKm === 0) {
      return { trips: 0, cost: 0 };
    }

    const trips = Math.ceil(tons / BitumenCalculator.BITUMEN_TRUCK_CAPACITY_TONS);
    const cost = Math.round(
      trips *
        (BitumenCalculator.DELIVERY_BASE_FEE_UAH +
          distanceKm * BitumenCalculator.DELIVERY_RATE_UAH_PER_KM_PER_TRIP)
    );

    return { trips, cost };
  }

  /**
   * Виконує повний розрахунок вартості партії бітуму з урахуванням фасування, знижок, доставки та ПДВ.
   */
  public calculate(input: CalculationInput): CalculationResult {
    const product: BitumenProduct | undefined = this.catalog.getById(input.productId);
    if (!product) {
      throw new Error(`Продукцію з ідентифікатором "${input.productId}" не знайдено.`);
    }

    if (!product.packagingOptions.includes(input.packaging)) {
      throw new Error(
        `Обраний тип фасування недоступний для марки ${product.code}.`
      );
    }

    let estimatedTons: number;
    if (input.mode === 'tonnage') {
      if (!Number.isFinite(input.tons) || (input.tons ?? 0) <= 0) {
        throw new Error('Вкажіть коректний обсяг партії у тоннах.');
      }
      estimatedTons = Math.round((input.tons as number) * 100) / 100;
    } else {
      estimatedTons = this.estimateTonsByArea(
        input.areaSqm ?? 0,
        input.thicknessMm ?? 0,
        input.workType ?? 'asphalt_mix'
      );
    }

    const baseMaterialCost = Math.round(estimatedTons * product.pricePerTonUAH);
    const packagingRate = PACKAGING_SURCHARGE_UAH_PER_TON[input.packaging];
    const packagingSurcharge = Math.round(estimatedTons * packagingRate);

    const discountPercent = this.getVolumeDiscountPercent(estimatedTons);
    const discountAmount = Math.round((baseMaterialCost * discountPercent) / 100);

    const delivery = this.calculateDelivery(estimatedTons, input.deliveryDistanceKm);

    const subtotalWithoutVat =
      baseMaterialCost - discountAmount + packagingSurcharge + delivery.cost;
    const vatAmount = input.includeVat
      ? Math.round(subtotalWithoutVat * BitumenCalculator.VAT_RATE)
      : 0;
    const totalUAH = subtotalWithoutVat + vatAmount;

    return {
      product,
      estimatedTons,
      baseMaterialCost,
      packagingSurcharge,
      discountPercent,
      discountAmount,
      deliveryTrips: delivery.trips,
      deliveryCost: delivery.cost,
      subtotalWithoutVat,
      vatAmount,
      totalUAH,
    };
  }
}
