export type AllocationMethod = 'simple' | 'hourly';
export type PricingMode = 'margin' | 'markup';
export type ValveStatus = 'active' | 'inactive';
export type ProductionRecordType = 'component' | 'assembled';
export type ScrapDisposition = 'generated' | 'sold' | 'reused';
export type TransportAllocationMethod = 'quantity' | 'weight' | 'volume';
export type CostingStatus = 'draft' | 'finalized';

export interface FirestoreTimestampLike {
  toDate?: () => Date;
  seconds?: number;
  nanoseconds?: number;
}

export interface AppSettings {
  ownerId: string;
  factoryName: string;
  ownerName: string;
  address: string;
  gstNumber: string;
  defaultAllocationMethod: AllocationMethod;
  defaultPricingMode: PricingMode;
  defaultProfitPercent: number;
  gstPercent: number;
  demoLoaded: boolean;
  updatedAt?: FirestoreTimestampLike;
}

export interface RawMaterial {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  nameLower: string;
  category: string;
  grade: string;
  ratePerKg: number;
  ratePerGram: number;
  supplierName: string;
  lastPurchaseDate: string;
  totalPurchasedGrams: number;
  totalPurchaseValue: number;
  stockGrams: number;
  notes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface MaterialPurchase {
  id: string;
  ownerId: string;
  materialId: string;
  purchaseDate: string;
  quantityKg: number;
  quantityGrams: number;
  purchaseAmount: number;
  extraExpenses: number;
  effectiveRatePerGram: number;
  supplierName: string;
  notes: string;
  createdAt?: FirestoreTimestampLike;
}

export interface ComponentMaterialInput {
  materialId: string;
  inputWeightGrams: number;
  finishedWeightGrams: number;
  scrapWeightGrams: number;
  processLossGrams: number;
  scrapRatePerGram: number;
  isReusableScrap: boolean;
}

export interface ComponentRecord {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  category: string;
  specification: string;
  standardWeightGrams: number;
  materials: ComponentMaterialInput[];
  notes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface BomItem {
  componentId: string;
  quantity: number;
}

export interface BomRevisionSnapshot {
  revision: number;
  effectiveDate: string;
  items: BomItem[];
  note: string;
}

export interface PackagingConfig {
  bagCost: number;
  smallBoxCost: number;
  valvesPerSmallBox: number;
  masterCartonCost: number;
  smallBoxesPerCarton: number;
}

export interface ValveRecord {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  model: string;
  size: string;
  status: ValveStatus;
  bomRevision: number;
  bomEffectiveDate: string;
  bomItems: BomItem[];
  bomHistory: BomRevisionSnapshot[];
  packagingConfig: PackagingConfig;
  machineHoursPerValve: number;
  weightGramsPerValve: number;
  notes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface ProductionRecord {
  id: string;
  ownerId: string;
  recordType: ProductionRecordType;
  date: string;
  monthKey: string;
  machineName: string;
  componentId: string;
  valveId: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  operatingHours: number;
  totalQty: number;
  rejectedQty: number;
  saleableQty: number;
  remarks: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface CustomExpenseItem {
  label: string;
  amount: number;
}

export interface ExpenseAuditEntry {
  timestamp: string;
  note: string;
  prevTotal: number;
  newTotal: number;
}

export interface MonthlyExpense {
  id: string; // YYYY-MM
  ownerId: string;
  monthKey: string;
  year: number;
  month: number;
  electricity: number;
  labour: number;
  maintenance: number;
  rent: number;
  depreciation: number;
  other: number;
  customItems: CustomExpenseItem[];
  notes: string;
  auditTrail: ExpenseAuditEntry[];
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface ScrapRecord {
  id: string;
  ownerId: string;
  code: string;
  date: string;
  materialId: string;
  sourceComponentId: string;
  weightGrams: number;
  ratePerGram: number;
  disposition: ScrapDisposition;
  saleDate: string;
  amountReceived: number;
  batchRef: string;
  notes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface TransportRecord {
  id: string;
  ownerId: string;
  date: string;
  destination: string;
  customerRef: string;
  transportCompany: string;
  totalCost: number;
  allocationMethod: TransportAllocationMethod;
  shipmentQty: number;
  shipmentWeightKg: number;
  shipmentVolumeCbm: number;
  notes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface ComponentCostLineSnapshot {
  componentId: string;
  componentName: string;
  componentCode: string;
  specification: string;
  qtyPerValve: number;
  materialLines: {
    materialId: string;
    materialName: string;
    inputWeightGrams: number;
    finishedWeightGrams: number;
    scrapWeightGrams: number;
    processLossGrams: number;
    ratePerGram: number;
    grossCost: number;
    scrapRatePerGram: number;
    scrapRecovery: number;
    isReusableScrap: boolean;
    netCost: number;
  }[];
  unitGrossCost: number;
  unitScrapRecovery: number;
  unitNetCost: number;
  lineGrossCost: number;
  lineScrapRecovery: number;
  lineNetCost: number;
}

export interface CostingSnapshot {
  valveName: string;
  valveModel: string;
  valveSize: string;
  valveCode: string;
  bomRevision: number;
  monthKey: string;
  allocationMethod: AllocationMethod;
  componentLines: ComponentCostLineSnapshot[];
  grossComponentMaterialCost: number;
  scrapRecovery: number;
  netComponentMaterialCost: number;
  monthlyExpenses: {
    electricity: number;
    labour: number;
    maintenance: number;
    rent: number;
    depreciation: number;
    other: number;
    customTotal: number;
    totalMonthlyExpenses: number;
    totalMachineHours: number;
    totalSaleableValves: number;
    expensePerValveSimple: number | null;
    overheadPerMachineHour: number | null;
    machineHoursPerValve: number;
  };
  factoryExpenseAllocated: number;
  packaging: {
    bagCost: number;
    smallBoxCost: number;
    valvesPerSmallBox: number;
    masterCartonCost: number;
    smallBoxesPerCarton: number;
    bagPerValve: number;
    smallBoxPerValve: number;
    masterCartonPerValve: number;
    totalPackagingPerValve: number;
  };
  grossManufacturingCost: number;
  netManufacturingCost: number;
  transportDestination: string;
  transportCostPerValve: number;
  deliveredCost: number;
  pricingMode: PricingMode;
  profitPercent: number;
  profitAmount: number;
  suggestedSellingPrice: number;
  gstPercent: number;
  gstAmount: number;
  quotationPriceWithGst: number;
  missingWarnings: string[];
}

export interface CostingRecord {
  id: string;
  ownerId: string;
  valveId: string;
  monthKey: string;
  status: CostingStatus;
  allocationMethod: AllocationMethod;
  transportId: string;
  pricingMode: PricingMode;
  profitPercent: number;
  gstPercent: number;
  manualOverrideReason: string;
  snapshot: CostingSnapshot;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
  finalizedAt?: FirestoreTimestampLike;
}

export type ModuleKey =
  | 'dashboard'
  | 'materials'
  | 'components'
  | 'valves'
  | 'component-cost'
  | 'production'
  | 'expenses'
  | 'summary'
  | 'scrap'
  | 'packaging'
  | 'transport'
  | 'costing'
  | 'reports'
  | 'settings';
