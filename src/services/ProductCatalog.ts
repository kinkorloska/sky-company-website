import type { BitumenCategory, BitumenProduct } from '../models/types';
import { BITUMEN_PRODUCTS } from '../data/products';

export class ProductCatalog {
  private readonly products: BitumenProduct[];

  constructor(initialProducts: BitumenProduct[] = BITUMEN_PRODUCTS) {
    this.products = [...initialProducts];
  }

  public getAll(): BitumenProduct[] {
    return [...this.products];
  }

  public getById(id: string): BitumenProduct | undefined {
    return this.products.find((item) => item.id === id);
  }

  public filterByCategory(category: BitumenCategory | 'all'): BitumenProduct[] {
    if (category === 'all') {
      return this.getAll();
    }
    return this.products.filter((item) => item.category === category);
  }

  public search(
    query: string,
    category: BitumenCategory | 'all' = 'all'
  ): BitumenProduct[] {
    const baseList = this.filterByCategory(category);
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return baseList;
    }

    return baseList.filter((product) => {
      const searchable = [
        product.code,
        product.name,
        product.standard,
        product.summary,
        product.categoryLabel,
        ...product.applications,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalized);
    });
  }

  public sortByPrice(
    products: BitumenProduct[],
    direction: 'asc' | 'desc' = 'asc'
  ): BitumenProduct[] {
    return [...products].sort((a, b) =>
      direction === 'asc'
        ? a.pricePerTonUAH - b.pricePerTonUAH
        : b.pricePerTonUAH - a.pricePerTonUAH
    );
  }

  public getCategoryCounts(): Record<BitumenCategory | 'all', number> {
    const counts: Record<BitumenCategory | 'all', number> = {
      all: this.products.length,
      road: 0,
      construction: 0,
      roofing: 0,
      modified: 0,
    };

    for (const product of this.products) {
      counts[product.category] += 1;
    }

    return counts;
  }
}
