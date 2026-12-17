import {
  COMPANY_INFO,
  FAQ_ITEMS,
  PRODUCTION_STAGES,
} from '../data/company';
import {
  PACKAGING_LABELS,
  WORK_TYPE_LABELS,
} from '../data/products';
import type {
  BitumenCategory,
  BitumenProduct,
  CalculationMode,
  CalculationResult,
  PackagingType,
  QuoteRequest,
  WorkType,
} from '../models/types';
import { BitumenCalculator } from '../services/BitumenCalculator';
import { OrderFormValidator } from '../services/OrderFormValidator';
import { ProductCatalog } from '../services/ProductCatalog';
import { StorageService } from '../services/StorageService';

export class AppController {
  private readonly catalog: ProductCatalog;
  private readonly calculator: BitumenCalculator;
  private readonly validator: OrderFormValidator;
  private readonly storage: StorageService;

  private activeCategory: BitumenCategory | 'all' = 'all';
  private searchQuery = '';
  private sortDirection: 'default' | 'asc' | 'desc' = 'default';
  private calcMode: CalculationMode = 'tonnage';
  private lastCalculation: CalculationResult | null = null;

  constructor(
    catalog: ProductCatalog = new ProductCatalog(),
    calculator: BitumenCalculator = new BitumenCalculator(catalog),
    validator: OrderFormValidator = new OrderFormValidator(catalog),
    storage: StorageService = new StorageService()
  ) {
    this.catalog = catalog;
    this.calculator = calculator;
    this.validator = validator;
    this.storage = storage;
  }

  public init(): void {
    this.renderProductionStages();
    this.renderFaq();
    this.populateProductSelects();
    this.renderCatalog();
    this.bindNavigation();
    this.bindCatalogControls();
    this.bindModalControls();
    this.bindCalculatorControls();
    this.bindQuoteForm();
    this.renderSavedRequests();
    this.runCalculation();
    this.updateQuotePreview();
  }

  private formatUAH(amount: number): string {
    return `${new Intl.NumberFormat('uk-UA').format(Math.round(amount))} грн`;
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private bindNavigation(): void {
    const burger = document.getElementById('mobile-menu-btn');
    const nav = document.getElementById('main-nav');
    if (burger && nav) {
      burger.addEventListener('click', () => {
        const expanded = burger.getAttribute('aria-expanded') === 'true';
        burger.setAttribute('aria-expanded', String(!expanded));
        nav.classList.toggle('is-open');
      });

      nav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          nav.classList.remove('is-open');
          burger.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  private renderProductionStages(): void {
    const container = document.getElementById('production-stages-grid');
    if (!container) return;

    container.innerHTML = PRODUCTION_STAGES.map(
      (stage) => `
      <article class="stage-card">
        <div class="stage-card__header">
          <span class="stage-card__num">${this.escapeHtml(stage.step)}</span>
          <span class="stage-card__metric">${this.escapeHtml(stage.controlMetric)}</span>
        </div>
        <h3 class="stage-card__title">${this.escapeHtml(stage.title)}</h3>
        <p class="stage-card__desc">${this.escapeHtml(stage.description)}</p>
      </article>
    `
    ).join('');
  }

  private renderFaq(): void {
    const container = document.getElementById('faq-list');
    if (!container) return;

    container.innerHTML = FAQ_ITEMS.map(
      (item, index) => `
      <div class="faq-item ${index === 0 ? 'is-open' : ''}">
        <button
          type="button"
          class="faq-item__trigger"
          aria-expanded="${index === 0 ? 'true' : 'false'}"
          data-faq-id="${item.id}"
        >
          <span>${this.escapeHtml(item.question)}</span>
          <span class="faq-item__icon" aria-hidden="true">${index === 0 ? '−' : '+'}</span>
        </button>
        <div class="faq-item__body">
          <p>${this.escapeHtml(item.answer)}</p>
        </div>
      </div>
    `
    ).join('');

    container.querySelectorAll<HTMLButtonElement>('.faq-item__trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const parent = btn.closest('.faq-item');
        if (!parent) return;
        const isOpen = parent.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(isOpen));
        const icon = btn.querySelector('.faq-item__icon');
        if (icon) {
          icon.textContent = isOpen ? '−' : '+';
        }
      });
    });
  }

  private bindCatalogControls(): void {
    const filterButtons = document.querySelectorAll<HTMLButtonElement>('[data-category]');
    const counts = this.catalog.getCategoryCounts();

    filterButtons.forEach((btn) => {
      const cat = btn.dataset.category as BitumenCategory | 'all';
      const badge = btn.querySelector('.filter-btn__count');
      if (badge && cat in counts) {
        badge.textContent = String(counts[cat]);
      }

      btn.addEventListener('click', () => {
        this.activeCategory = cat;
        filterButtons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.renderCatalog();
      });
    });

    const searchInput = document.getElementById('catalog-search') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      this.searchQuery = searchInput.value;
      this.renderCatalog();
    });

    const sortSelect = document.getElementById('catalog-sort') as HTMLSelectElement | null;
    sortSelect?.addEventListener('change', () => {
      this.sortDirection = sortSelect.value as 'default' | 'asc' | 'desc';
      this.renderCatalog();
    });
  }

  private renderCatalog(): void {
    const grid = document.getElementById('catalog-grid');
    const summary = document.getElementById('catalog-results-count');
    if (!grid) return;

    let items = this.catalog.search(this.searchQuery, this.activeCategory);
    if (this.sortDirection === 'asc' || this.sortDirection === 'desc') {
      items = this.catalog.sortByPrice(items, this.sortDirection);
    }

    if (summary) {
      summary.textContent = `Показано позицій: ${items.length}`;
    }

    if (items.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>За вашим запитом продукцію не знайдено</h3>
          <p>Спробуйте змінити фільтр категорії або очистити рядок пошуку.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = items.map((product) => this.createProductCard(product)).join('');

    grid.querySelectorAll<HTMLButtonElement>('[data-inspect-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const product = this.catalog.getById(btn.dataset.inspectId ?? '');
        if (product) {
          this.openProductModal(product);
        }
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-calc-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const productId = btn.dataset.calcId ?? '';
        const calcSelect = document.getElementById('calc-product') as HTMLSelectElement | null;
        if (calcSelect) {
          calcSelect.value = productId;
          this.syncPackagingSelect('calc-product', 'calc-packaging');
          this.runCalculation();
          document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
  }

  private createProductCard(product: BitumenProduct): string {
    const packagingTags = product.packagingOptions
      .map((opt) => `<span class="tag">${this.escapeHtml(PACKAGING_LABELS[opt].split(' ')[0])}</span>`)
      .join('');

    return `
      <article class="product-card" data-product-id="${product.id}">
        <div class="product-card__top">
          <span class="product-card__category">${this.escapeHtml(product.categoryLabel)}</span>
          <span class="product-card__standard">${this.escapeHtml(product.standard)}</span>
        </div>
        <h3 class="product-card__code">${this.escapeHtml(product.code)}</h3>
        <p class="product-card__name">${this.escapeHtml(product.name)}</p>
        <p class="product-card__summary">${this.escapeHtml(product.summary)}</p>
        <dl class="product-card__specs">
          <div>
            <dt>Пенетрація (25 °C)</dt>
            <dd>${this.escapeHtml(product.penetration)}</dd>
          </div>
          <div>
            <dt>Розм’якшення (КіК)</dt>
            <dd>${this.escapeHtml(product.softeningPoint)}</dd>
          </div>
          <div>
            <dt>Мін. партія</dt>
            <dd>від ${product.minOrderTons} т</dd>
          </div>
        </dl>
        <div class="product-card__tags">${packagingTags}</div>
        <div class="product-card__footer">
          <div class="product-card__price">
            <span class="product-card__price-value">${this.formatUAH(product.pricePerTonUAH)}</span>
            <span class="product-card__price-unit">/ тонна без ПДВ</span>
          </div>
          <div class="product-card__actions">
            <button type="button" class="btn btn--secondary btn--sm" data-inspect-id="${product.id}">
              Паспорт
            </button>
            <button type="button" class="btn btn--primary btn--sm" data-calc-id="${product.id}">
              Розрахувати
            </button>
          </div>
        </div>
      </article>
    `;
  }

  private bindModalControls(): void {
    const modal = document.getElementById('product-modal');
    const closeBtn = document.getElementById('modal-close-btn');
    if (!modal) return;

    closeBtn?.addEventListener('click', () => this.closeProductModal());
    modal.addEventListener('click', (event) => {
      if (event.target === modal) {
        this.closeProductModal();
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.hasAttribute('hidden')) {
        this.closeProductModal();
      }
    });
  }

  private openProductModal(product: BitumenProduct): void {
    const modal = document.getElementById('product-modal');
    const content = document.getElementById('modal-body');
    if (!modal || !content) return;

    const specsRows = product.specs
      .map(
        (spec) => `
        <tr>
          <td>${this.escapeHtml(spec.label)}</td>
          <td><strong>${this.escapeHtml(spec.value)}</strong>${spec.unit ? ` ${this.escapeHtml(spec.unit)}` : ''}</td>
        </tr>
      `
      )
      .join('');

    const appsList = product.applications
      .map((app) => `<li>${this.escapeHtml(app)}</li>`)
      .join('');

    content.innerHTML = `
      <div class="modal-header-block">
        <span class="badge badge--amber">${this.escapeHtml(product.standard)}</span>
        <h3 id="modal-title">${this.escapeHtml(product.name)}</h3>
        <p>${this.escapeHtml(product.summary)}</p>
      </div>
      <div class="modal-section">
        <h4>Фізико-хімічні показники якості</h4>
        <table class="specs-table">
          <thead>
            <tr>
              <th>Показник</th>
              <th>Нормативне значення</th>
            </tr>
          </thead>
          <tbody>${specsRows}</tbody>
        </table>
      </div>
      <div class="modal-section">
        <h4>Сфери застосування</h4>
        <ul class="bullet-list">${appsList}</ul>
      </div>
      <div class="modal-footer-actions">
        <div>
          <span class="muted">Базова ціна (без ПДВ):</span>
          <strong>${this.formatUAH(product.pricePerTonUAH)} / т</strong>
        </div>
        <button type="button" class="btn btn--primary" id="modal-order-btn">
          Оформити заявку на ${this.escapeHtml(product.code)}
        </button>
      </div>
    `;

    const orderBtn = document.getElementById('modal-order-btn');
    orderBtn?.addEventListener('click', () => {
      this.closeProductModal();
      this.prefillQuoteForm(
        product.id,
        product.minOrderTons,
        product.packagingOptions[0],
        0,
        true
      );
      document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
    });

    modal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  private closeProductModal(): void {
    const modal = document.getElementById('product-modal');
    if (!modal) return;
    modal.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  private populateProductSelects(): void {
    const products = this.catalog.getAll();
    const optionsHtml = products
      .map(
        (p) =>
          `<option value="${p.id}">${this.escapeHtml(p.code)} — ${this.escapeHtml(p.shortName)} (${this.formatUAH(p.pricePerTonUAH)}/т)</option>`
      )
      .join('');

    const calcSelect = document.getElementById('calc-product') as HTMLSelectElement | null;
    const quoteSelect = document.getElementById('quote-product') as HTMLSelectElement | null;
    if (calcSelect) calcSelect.innerHTML = optionsHtml;
    if (quoteSelect) quoteSelect.innerHTML = optionsHtml;

    const workTypeSelect = document.getElementById('calc-work-type') as HTMLSelectElement | null;
    if (workTypeSelect) {
      workTypeSelect.innerHTML = (Object.keys(WORK_TYPE_LABELS) as WorkType[])
        .map((key) => `<option value="${key}">${this.escapeHtml(WORK_TYPE_LABELS[key])}</option>`)
        .join('');
    }

    this.syncPackagingSelect('calc-product', 'calc-packaging');
    this.syncPackagingSelect('quote-product', 'quote-packaging');
  }

  private syncPackagingSelect(productSelectId: string, packagingSelectId: string): void {
    const productSelect = document.getElementById(productSelectId) as HTMLSelectElement | null;
    const packagingSelect = document.getElementById(packagingSelectId) as HTMLSelectElement | null;
    if (!productSelect || !packagingSelect) return;

    const product = this.catalog.getById(productSelect.value);
    if (!product) return;

    const prev = packagingSelect.value as PackagingType;
    packagingSelect.innerHTML = product.packagingOptions
      .map((opt) => `<option value="${opt}">${this.escapeHtml(PACKAGING_LABELS[opt])}</option>`)
      .join('');

    if (product.packagingOptions.includes(prev)) {
      packagingSelect.value = prev;
    }
  }

  private bindCalculatorControls(): void {
    const modeButtons = document.querySelectorAll<HTMLButtonElement>('[data-calc-mode]');
    const tonnageBlock = document.getElementById('calc-tonnage-fields');
    const areaBlock = document.getElementById('calc-area-fields');

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.calcMode = btn.dataset.calcMode as CalculationMode;
        modeButtons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        if (this.calcMode === 'tonnage') {
          tonnageBlock?.removeAttribute('hidden');
          areaBlock?.setAttribute('hidden', '');
        } else {
          tonnageBlock?.setAttribute('hidden', '');
          areaBlock?.removeAttribute('hidden');
        }
        this.runCalculation();
      });
    });

    const calcProduct = document.getElementById('calc-product');
    calcProduct?.addEventListener('change', () => {
      this.syncPackagingSelect('calc-product', 'calc-packaging');
      this.runCalculation();
    });

    const calcInputs = [
      'calc-tons',
      'calc-area',
      'calc-thickness',
      'calc-work-type',
      'calc-packaging',
      'calc-distance',
      'calc-vat',
    ];

    calcInputs.forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => this.runCalculation());
      el?.addEventListener('change', () => this.runCalculation());
    });

    const transferBtn = document.getElementById('calc-to-quote-btn');
    transferBtn?.addEventListener('click', () => {
      if (!this.lastCalculation) return;
      const pkg = (document.getElementById('calc-packaging') as HTMLSelectElement).value as PackagingType;
      const dist = Number((document.getElementById('calc-distance') as HTMLInputElement).value) || 0;
      const includeVat = (document.getElementById('calc-vat') as HTMLInputElement).checked;

      const minOrder = this.lastCalculation.product.minOrderTons;
      const wasRoundedUp = this.lastCalculation.estimatedTons < minOrder;
      const effectiveTons = Math.max(minOrder, this.lastCalculation.estimatedTons);

      // Якщо обсяг менший за мінімальну партію марки — перераховуємо кошторис узгоджено
      const effectiveResult = wasRoundedUp
        ? this.calculator.calculate({
            productId: this.lastCalculation.product.id,
            mode: 'tonnage',
            tons: effectiveTons,
            packaging: pkg,
            deliveryDistanceKm: dist,
            includeVat,
          })
        : this.lastCalculation;

      const vatText = includeVat ? 'з ПДВ 20%' : 'без ПДВ';
      const minNote = wasRoundedUp
        ? ` (скориговано до мін. партії ${minOrder} т)`
        : '';

      this.prefillQuoteForm(
        effectiveResult.product.id,
        effectiveTons,
        pkg,
        dist,
        includeVat,
        `Розрахунок калькулятора: ${effectiveTons} т${minNote}, доставка ${dist} км, ${vatText}, орієнтовна сума ${this.formatUAH(effectiveResult.totalUAH)}.`
      );
      document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  private runCalculation(): void {
    const errorBox = document.getElementById('calc-error');
    const resultBox = document.getElementById('calc-result-content');
    if (!resultBox || !errorBox) return;

    const productId = (document.getElementById('calc-product') as HTMLSelectElement).value;
    const tons = Number((document.getElementById('calc-tons') as HTMLInputElement).value);
    const areaSqm = Number((document.getElementById('calc-area') as HTMLInputElement).value);
    const thicknessMm = Number((document.getElementById('calc-thickness') as HTMLInputElement).value);
    const workType = (document.getElementById('calc-work-type') as HTMLSelectElement).value as WorkType;
    const packaging = (document.getElementById('calc-packaging') as HTMLSelectElement).value as PackagingType;
    const deliveryDistanceKm = Number((document.getElementById('calc-distance') as HTMLInputElement).value) || 0;
    const includeVat = (document.getElementById('calc-vat') as HTMLInputElement).checked;

    try {
      const result = this.calculator.calculate({
        productId,
        mode: this.calcMode,
        tons,
        areaSqm,
        thicknessMm,
        workType,
        packaging,
        deliveryDistanceKm,
        includeVat,
      });

      this.lastCalculation = result;
      errorBox.setAttribute('hidden', '');
      errorBox.textContent = '';

      resultBox.innerHTML = `
        <div class="calc-summary-head">
          <span class="calc-summary-head__label">Орієнтовна вартість партії</span>
          <strong class="calc-summary-head__total">${this.formatUAH(result.totalUAH)}</strong>
          <span class="calc-summary-head__meta">
            ${this.escapeHtml(result.product.code)} • ${result.estimatedTons} т • ${includeVat ? 'з ПДВ 20%' : 'без ПДВ'}
          </span>
        </div>
        <dl class="calc-breakdown">
          <div>
            <dt>Базова вартість матеріалу (${result.estimatedTons} т)</dt>
            <dd>${this.formatUAH(result.baseMaterialCost)}</dd>
          </div>
          <div>
            <dt>Гуртова знижка (${result.discountPercent}%)</dt>
            <dd class="text-positive">${result.discountAmount > 0 ? '−' + this.formatUAH(result.discountAmount) : '0 грн'}</dd>
          </div>
          <div>
            <dt>Фасування (${this.escapeHtml(PACKAGING_LABELS[packaging].split(' ')[0])})</dt>
            <dd>${this.formatUAH(result.packagingSurcharge)}</dd>
          </div>
          <div>
            <dt>Доставка бітумовозом ${result.deliveryTrips > 0 ? `(${result.deliveryTrips} рейс.)` : '(самовивіз)'}</dt>
            <dd>${this.formatUAH(result.deliveryCost)}</dd>
          </div>
          <div>
            <dt>ПДВ (20%)</dt>
            <dd>${this.formatUAH(result.vatAmount)}</dd>
          </div>
        </dl>
      `;
    } catch (err) {
      this.lastCalculation = null;
      errorBox.removeAttribute('hidden');
      errorBox.textContent = err instanceof Error ? err.message : 'Помилка розрахунку.';
    }
  }

  private prefillQuoteForm(
    productId: string,
    tons: number,
    packaging: PackagingType,
    deliveryDistanceKm: number,
    includeVat: boolean,
    comment?: string
  ): void {
    const productSelect = document.getElementById('quote-product') as HTMLSelectElement | null;
    const tonsInput = document.getElementById('quote-tons') as HTMLInputElement | null;
    const packagingSelect = document.getElementById('quote-packaging') as HTMLSelectElement | null;
    const distanceInput = document.getElementById('quote-distance') as HTMLInputElement | null;
    const vatCheckbox = document.getElementById('quote-vat') as HTMLInputElement | null;
    const commentInput = document.getElementById('quote-comment') as HTMLTextAreaElement | null;

    if (productSelect) {
      productSelect.value = productId;
      this.syncPackagingSelect('quote-product', 'quote-packaging');
    }
    if (tonsInput) tonsInput.value = String(tons);
    if (packagingSelect) packagingSelect.value = packaging;
    if (distanceInput) distanceInput.value = String(deliveryDistanceKm);
    if (vatCheckbox) vatCheckbox.checked = includeVat;
    if (commentInput && comment) commentInput.value = comment;
    this.updateQuotePreview();
  }

  private updateQuotePreview(): void {
    const preview = document.getElementById('quote-live-preview');
    if (!preview) return;

    const productId = (document.getElementById('quote-product') as HTMLSelectElement | null)?.value ?? '';
    const tons = Number((document.getElementById('quote-tons') as HTMLInputElement | null)?.value);
    const packaging = ((document.getElementById('quote-packaging') as HTMLSelectElement | null)?.value ?? 'bulk') as PackagingType;
    const deliveryDistanceKm = Number((document.getElementById('quote-distance') as HTMLInputElement | null)?.value) || 0;
    const includeVat = (document.getElementById('quote-vat') as HTMLInputElement | null)?.checked ?? true;

    try {
      const calc = this.calculator.calculate({
        productId,
        mode: 'tonnage',
        tons,
        packaging,
        deliveryDistanceKm,
        includeVat,
      });
      const deliveryLabel = deliveryDistanceKm > 0 ? `доставка ${deliveryDistanceKm} км` : 'самовивіз';
      const vatLabel = includeVat ? 'з ПДВ 20%' : 'без ПДВ';
      preview.innerHTML = `
        <span>Орієнтовна сума заявки (${this.escapeHtml(calc.product.code)}, ${calc.estimatedTons} т, ${deliveryLabel}, ${vatLabel}):</span>
        <strong>${this.formatUAH(calc.totalUAH)}</strong>
      `;
    } catch {
      preview.innerHTML = '<span>Введіть коректні обсяг та відстань доставки для попередньої оцінки.</span>';
    }
  }

  private bindQuoteForm(): void {
    const form = document.getElementById('quote-form') as HTMLFormElement | null;
    const productSelect = document.getElementById('quote-product') as HTMLSelectElement | null;
    const clearHistoryBtn = document.getElementById('clear-history-btn');

    productSelect?.addEventListener('change', () => {
      this.syncPackagingSelect('quote-product', 'quote-packaging');
      this.updateQuotePreview();
    });

    ['quote-tons', 'quote-packaging', 'quote-distance', 'quote-vat'].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => this.updateQuotePreview());
      el?.addEventListener('change', () => this.updateQuotePreview());
    });

    clearHistoryBtn?.addEventListener('click', () => {
      this.storage.clearRequests();
      this.renderSavedRequests();
    });

    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      this.clearFieldErrors();

      const draft = {
        customerName: (document.getElementById('quote-name') as HTMLInputElement).value,
        companyName: (document.getElementById('quote-company') as HTMLInputElement).value,
        edrpou: (document.getElementById('quote-edrpou') as HTMLInputElement).value,
        phone: (document.getElementById('quote-phone') as HTMLInputElement).value,
        email: (document.getElementById('quote-email') as HTMLInputElement).value,
        productId: (document.getElementById('quote-product') as HTMLSelectElement).value,
        tons: Number((document.getElementById('quote-tons') as HTMLInputElement).value),
        packaging: (document.getElementById('quote-packaging') as HTMLSelectElement).value as PackagingType,
        deliveryDistanceKm: Number((document.getElementById('quote-distance') as HTMLInputElement).value) || 0,
        includeVat: (document.getElementById('quote-vat') as HTMLInputElement).checked,
        comment: (document.getElementById('quote-comment') as HTMLTextAreaElement).value,
      };

      const validation = this.validator.validate(draft);
      if (!validation.isValid) {
        validation.errors.forEach((err) => this.showFieldError(err.field, err.message));
        return;
      }

      const product = this.catalog.getById(draft.productId)!;
      const calcPreview = this.calculator.calculate({
        productId: product.id,
        mode: 'tonnage',
        tons: draft.tons,
        packaging: draft.packaging,
        deliveryDistanceKm: draft.deliveryDistanceKm,
        includeVat: draft.includeVat,
      });

      const request: QuoteRequest = {
        id: `SKY-${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toLocaleString('uk-UA'),
        customerName: this.validator.sanitizeText(draft.customerName),
        companyName: this.validator.sanitizeText(draft.companyName) || 'Приватний замовник',
        edrpou: draft.edrpou.trim(),
        phone: this.validator.sanitizeText(draft.phone),
        email: draft.email.trim(),
        productId: product.id,
        productName: product.code,
        tons: draft.tons,
        packaging: draft.packaging,
        deliveryDistanceKm: draft.deliveryDistanceKm,
        includeVat: draft.includeVat,
        comment: this.validator.sanitizeText(draft.comment),
        estimatedTotalUAH: calcPreview.totalUAH,
      };

      this.storage.saveRequest(request);
      this.renderSavedRequests();
      this.showQuoteSuccess(request);
      form.reset();
      this.syncPackagingSelect('quote-product', 'quote-packaging');
      this.updateQuotePreview();
    });
  }

  private clearFieldErrors(): void {
    document.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
    document.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
    });
  }

  private showFieldError(field: string, message: string): void {
    const map: Record<string, string> = {
      customerName: 'quote-name',
      phone: 'quote-phone',
      email: 'quote-email',
      edrpou: 'quote-edrpou',
      productId: 'quote-product',
      tons: 'quote-tons',
      packaging: 'quote-packaging',
      deliveryDistanceKm: 'quote-distance',
      comment: 'quote-comment',
    };
    const inputId = map[field];
    if (!inputId) return;
    const input = document.getElementById(inputId);
    const errNode = document.getElementById(`${inputId}-error`);
    input?.classList.add('is-invalid');
    if (errNode) {
      errNode.textContent = message;
    }
  }

  private showQuoteSuccess(request: QuoteRequest): void {
    const banner = document.getElementById('quote-success-banner');
    if (!banner) return;
    banner.removeAttribute('hidden');
    banner.innerHTML = `
      <strong>Заявку ${this.escapeHtml(request.id)} успішно зареєстровано!</strong>
      <p>
        Дякуємо, ${this.escapeHtml(request.customerName)}. Менеджер відділу збуту ${this.escapeHtml(COMPANY_INFO.shortName)} зв’яжеться з вами за номером ${this.escapeHtml(request.phone)} протягом 30 хвилин у робочий час.
      </p>
    `;
  }

  private renderSavedRequests(): void {
    const container = document.getElementById('saved-requests-list');
    const wrapper = document.getElementById('saved-requests-box');
    if (!container || !wrapper) return;

    const items = this.storage.getRequests();
    if (items.length === 0) {
      wrapper.setAttribute('hidden', '');
      return;
    }

    wrapper.removeAttribute('hidden');
    container.innerHTML = items
      .slice(0, 5)
      .map(
        (req) => `
        <li class="history-item">
          <div>
            <strong>${this.escapeHtml(req.id)}</strong> — ${this.escapeHtml(req.productName)} (${req.tons} т${req.deliveryDistanceKm > 0 ? `, ${req.deliveryDistanceKm} км` : ', самовивіз'}, ${req.includeVat ? 'з ПДВ' : 'без ПДВ'})
            <div class="history-item__meta">
              ${this.escapeHtml(req.customerName)} • ${this.escapeHtml(req.phone)} • ${this.escapeHtml(req.createdAt)}
            </div>
          </div>
          ${req.estimatedTotalUAH ? `<span class="history-item__price">≈ ${this.formatUAH(req.estimatedTotalUAH)}</span>` : ''}
        </li>
      `
      )
      .join('');
  }
}
