import { describe, expect, it } from 'vitest';
import { ProductCatalog } from '../src/services/ProductCatalog';

describe('ProductCatalog', () => {
  const catalog = new ProductCatalog();

  it('повертає повний перелік сертифікованої продукції (7 марок)', () => {
    const items = catalog.getAll();
    expect(items).toHaveLength(7);
    expect(items.some((p) => p.code === 'БНД 60/90')).toBe(true);
  });

  it('знаходить продукцію за ідентифікатором або повертає undefined', () => {
    const found = catalog.getById('bmpa-70-100');
    expect(found?.code).toBe('БМПА 70/100-55');
    expect(found?.standard).toBe('ДСТУ 9116:2021');
    expect(catalog.getById('unknown-id')).toBeUndefined();
  });

  it('коректно фільтрує каталог за категорією', () => {
    const roadItems = catalog.filterByCategory('road');
    expect(roadItems).toHaveLength(2);
    expect(roadItems.every((p) => p.category === 'road')).toBe(true);

    const roofingItems = catalog.filterByCategory('roofing');
    expect(roofingItems).toHaveLength(1);
    expect(roofingItems[0].code).toBe('БНП 45/190');
  });

  it('виконує пошук за назвою, маркою та номером ДСТУ без урахування регістру', () => {
    const byCode = catalog.search('бнд 70/100');
    expect(byCode).toHaveLength(1);
    expect(byCode[0].id).toBe('bnd-70-100');

    const byStandard = catalog.search('4044', 'road');
    expect(byStandard).toHaveLength(2);

    const empty = catalog.search('неіснуюча марка');
    expect(empty).toHaveLength(0);
  });

  it('сортує продукцію за ціною за зростанням і спаданням без мутації масиву', () => {
    const original = catalog.getAll();
    const asc = catalog.sortByPrice(original, 'asc');
    const desc = catalog.sortByPrice(original, 'desc');

    expect(asc[0].pricePerTonUAH).toBeLessThanOrEqual(asc[asc.length - 1].pricePerTonUAH);
    expect(desc[0].pricePerTonUAH).toBeGreaterThanOrEqual(desc[desc.length - 1].pricePerTonUAH);
    expect(asc[0].id).not.toBe(desc[0].id);
  });

  it('підраховує кількість позицій у кожній категорії', () => {
    const counts = catalog.getCategoryCounts();
    expect(counts.all).toBe(7);
    expect(counts.road).toBe(2);
    expect(counts.modified).toBe(2);
    expect(counts.construction).toBe(2);
    expect(counts.roofing).toBe(1);
  });
});
