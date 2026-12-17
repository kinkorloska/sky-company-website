import { describe, expect, it } from 'vitest';
import { OrderFormValidator } from '../src/services/OrderFormValidator';

describe('OrderFormValidator', () => {
  const validator = new OrderFormValidator();

  it('успішно пропускає коректно заповнену заявку на комерційну пропозицію', () => {
    const result = validator.validate({
      customerName: 'Коваленко Дмитро',
      companyName: 'ТОВ «Шляхбуд-Полтава»',
      edrpou: '40388327',
      phone: '+38 (066) 285-54-53',
      email: 'zakupki@shlyahbud.ua',
      productId: 'bnd-60-90',
      tons: 24,
      packaging: 'bulk',
      deliveryDistanceKm: 120,
      includeVat: true,
      comment: 'Потрібна доставка на об’єкт поблизу Кременчука',
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('виявляє помилки в телефоні, ЄДРПОУ, e-mail, відстані та мінімальній партії', () => {
    const result = validator.validate({
      customerName: 'А',
      companyName: '',
      edrpou: '1234',
      phone: '12345',
      email: 'invalid-email',
      productId: 'bnd-60-90',
      tons: 2, // мінімум 5 т для БНД 60/90
      packaging: 'bigbags', // недоступне фасування
      deliveryDistanceKm: 2500, // понад 1500 км
      includeVat: false,
      comment: '',
    });

    expect(result.isValid).toBe(false);
    const fields = result.errors.map((e) => e.field);
    expect(fields).toContain('customerName');
    expect(fields).toContain('phone');
    expect(fields).toContain('edrpou');
    expect(fields).toContain('email');
    expect(fields).toContain('tons');
    expect(fields).toContain('packaging');
    expect(fields).toContain('deliveryDistanceKm');
  });

  it('санітизує потенційно небезпечні HTML-символи в текстових полях', () => {
    const sanitized = validator.sanitizeText('  <script>alert(1)</script>   ТОВ   Скай  ');
    expect(sanitized).toBe('scriptalert(1)/script ТОВ Скай');
    expect(sanitized.includes('<')).toBe(false);
    expect(sanitized.includes('>')).toBe(false);
  });

  it('дозволяє порожні необов’язкові поля (ЄДРПОУ, e-mail) при коректних обов’язкових', () => {
    const result = validator.validate({
      customerName: 'Іваненко Сергій',
      companyName: '',
      edrpou: '',
      phone: '0662855453',
      email: '',
      productId: 'bn-70-30',
      tons: 5,
      packaging: 'drums',
      deliveryDistanceKm: 0,
      includeVat: false,
      comment: '',
    });

    expect(result.isValid).toBe(true);
  });
});
