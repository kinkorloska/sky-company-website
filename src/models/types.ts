export type BitumenCategory = 'road' | 'construction' | 'roofing' | 'modified';

export type PackagingType = 'bulk' | 'drums' | 'bigbags';

export type CalculationMode = 'tonnage' | 'area';

export type WorkType =
  | 'asphalt_mix'
  | 'surface_priming'
  | 'foundation_waterproofing'
  | 'roof_pouring';

export interface TechnicalSpec {
  label: string;
  value: string;
  unit?: string;
}

export interface BitumenProduct {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: BitumenCategory;
  categoryLabel: string;
  standard: string;
  pricePerTonUAH: number;
  minOrderTons: number;
  penetration: string;
  softeningPoint: string;
  ductility: string;
  packagingOptions: PackagingType[];
  applications: string[];
  summary: string;
  specs: TechnicalSpec[];
}

export interface CalculationInput {
  productId: string;
  mode: CalculationMode;
  tons?: number;
  areaSqm?: number;
  thicknessMm?: number;
  workType?: WorkType;
  packaging: PackagingType;
  deliveryDistanceKm: number;
  includeVat: boolean;
}

export interface CalculationResult {
  product: BitumenProduct;
  estimatedTons: number;
  baseMaterialCost: number;
  packagingSurcharge: number;
  discountPercent: number;
  discountAmount: number;
  deliveryTrips: number;
  deliveryCost: number;
  subtotalWithoutVat: number;
  vatAmount: number;
  totalUAH: number;
}

export interface QuoteRequest {
  id: string;
  createdAt: string;
  customerName: string;
  companyName: string;
  edrpou: string;
  phone: string;
  email: string;
  productId: string;
  productName: string;
  tons: number;
  packaging: PackagingType;
  deliveryDistanceKm: number;
  includeVat: boolean;
  comment: string;
  estimatedTotalUAH?: number;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

export interface CompanyInfo {
  fullName: string;
  shortName: string;
  edrpou: string;
  foundedYear: number;
  foundedDate: string;
  director: string;
  primaryKved: string;
  additionalKveds: string[];
  address: string;
  city: string;
  phone: string;
  phoneHref: string;
  email: string;
  workHours: string;
  bankDetails: string;
}

export interface ProductionStage {
  step: string;
  title: string;
  description: string;
  controlMetric: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}
