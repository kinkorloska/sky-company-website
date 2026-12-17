import type { QuoteRequest, ValidationError, ValidationResult } from '../models/types';
import { ProductCatalog } from './ProductCatalog';

export interface QuoteFormDraft {
  customerName: string;
  companyName: string;
  edrpou: string;
  phone: string;
  email: string;
  productId: string;
  tons: number;
  packaging: QuoteRequest['packaging'];
  deliveryDistanceKm: number;
  includeVat: boolean;
  comment: string;
}

export class OrderFormValidator {
  private readonly catalog: ProductCatalog;

  constructor(catalog: ProductCatalog = new ProductCatalog()) {
    this.catalog = catalog;
  }

  public sanitizeText(value: string): string {
    return value
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  public isValidUkrainianPhone(phone: string): boolean {
    const digits = phone.replace(/[\s\-()]/g, '');
    return /^(\+?380\d{9}|0\d{9})$/.test(digits);
  }

  public isValidEmail(email: string): boolean {
    if (!email.trim()) {
      return true; // E-mail є необов’язковим, але якщо заповнений — перевіряється
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  }

  public isValidEdrpou(edrpou: string): boolean {
    const cleaned = edrpou.trim();
    if (!cleaned) {
      return true; // Необов’язкове поле
    }
    return /^\d{8}$/.test(cleaned);
  }

  public validate(draft: QuoteFormDraft): ValidationResult {
    const errors: ValidationError[] = [];

    const cleanName = this.sanitizeText(draft.customerName);
    if (cleanName.length < 2) {
      errors.push({
        field: 'customerName',
        message: 'Вкажіть ім’я контактної особи (мінімум 2 символи).',
      });
    }

    if (!this.isValidUkrainianPhone(draft.phone)) {
      errors.push({
        field: 'phone',
        message: 'Введіть коректний український номер телефону (наприклад, +380662855453).',
      });
    }

    if (!this.isValidEmail(draft.email)) {
      errors.push({
        field: 'email',
        message: 'Введіть коректну електронну адресу (наприклад, info@company.ua).',
      });
    }

    if (!this.isValidEdrpou(draft.edrpou)) {
      errors.push({
        field: 'edrpou',
        message: 'Код ЄДРПОУ повинен складатися рівно з 8 цифр.',
      });
    }

    const product = this.catalog.getById(draft.productId);
    if (!product) {
      errors.push({
        field: 'productId',
        message: 'Оберіть марку бітуму зі списку продукції.',
      });
    } else {
      if (!Number.isFinite(draft.tons) || draft.tons < product.minOrderTons) {
        errors.push({
          field: 'tons',
          message: `Мінімальне замовлення для ${product.code} — від ${product.minOrderTons} т.`,
        });
      }
      if (!product.packagingOptions.includes(draft.packaging)) {
        errors.push({
          field: 'packaging',
          message: `Обраний тип фасування недоступний для марки ${product.code}.`,
        });
      }
    }

    if (
      !Number.isFinite(draft.deliveryDistanceKm) ||
      draft.deliveryDistanceKm < 0 ||
      draft.deliveryDistanceKm > 1500
    ) {
      errors.push({
        field: 'deliveryDistanceKm',
        message: 'Відстань доставки має бути в межах від 0 до 1500 км.',
      });
    }

    if (draft.comment.trim().length > 600) {
      errors.push({
        field: 'comment',
        message: 'Коментар не може перевищувати 600 символів.',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}
