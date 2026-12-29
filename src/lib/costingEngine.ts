import type {
  AllocationMethod,
  ComponentCostLineSnapshot,
  ComponentMaterialInput,
  ComponentRecord,
  CostingSnapshot,
  MonthlyExpense,
  PackagingConfig,
  PricingMode,
  ProductionRecord,
  RawMaterial,
  TransportRecord,
  ValveRecord,
} from '../types/models.ts';

export const GRAMS_PER_KG = 1000;

export function kgToGrams(kg: number): number {
  return kg * GRAMS_PER_KG;
}

export function gramsToKg(grams: number): number {
  return grams / GRAMS_PER_KG;
}

export function ratePerGramFromKg(ratePerKg: number): number {
  return ratePerKg / GRAMS_PER_KG;
}

export function effectivePurchaseRatePerGram(
  quantityKg: number,
  purchaseAmount: number,
  extraExpenses = 0
): number {
  const totalGrams = kgToGrams(quantityKg);
  if (totalGrams <= 0) return 0;
  return (purchaseAmount + extraExpenses) / totalGrams;
}

export function weightedAverageRatePerGram(
  existingGrams: number,
  existingValue: number,
  addedGrams: number,
  addedValue: number
): number {
  const totalGrams = existingGrams + addedGrams;
  if (totalGrams <= 0) return 0;
  return (existingValue + addedValue) / totalGrams;
}

export interface CalculatedMaterialLine {
  grossCost: number;
  scrapRecovery: number;
  netCost: number;
  unreconciledGrams: number;
}

export function calculateComponentMaterialLine(
  input: ComponentMaterialInput,
  ratePerGram: number
): CalculatedMaterialLine {
  const grossCost = input.inputWeightGrams * ratePerGram;
  const scrapRecovery = input.isReusableScrap
    ? 0
    : input.scrapWeightGrams * input.scrapRatePerGram;
  const netCost = grossCost - scrapRecovery;
  const accountedGrams =
    input.finishedWeightGrams + input.scrapWeightGrams + input.processLossGrams;
  const unreconciledGrams = input.inputWeightGrams - accountedGrams;

  return {
    grossCost,
    scrapRecovery,
    netCost,
    unreconciledGrams,
  };
}

export function calculateOperatingHours(
  startTime: string,
  endTime: string,
  breakMinutes = 0
): number {
  const parseMinutes = (hhmm: string): number | null => {
    const parts = hhmm.split(':');
    if (parts.length !== 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return h * 60 + m;
  };

  const s = parseMinutes(startTime);
  const e = parseMinutes(endTime);
  if (s === null || e === null) return 0;

  let diff = e - s;
  if (diff < 0) diff += 24 * 60; // overnight shift
  const netMinutes = Math.max(0, diff - Math.max(0, breakMinutes));
  return netMinutes / 60;
}

export function calculateMonthlyExpenseTotal(
  expense: Pick<
    MonthlyExpense,
    'electricity' | 'labour' | 'maintenance' | 'rent' | 'depreciation' | 'other' | 'customItems'
  > | null | undefined
): number {
  if (!expense) return 0;
  const customTotal = (expense.customItems || []).reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  );
  return (
    (Number(expense.electricity) || 0) +
    (Number(expense.labour) || 0) +
    (Number(expense.maintenance) || 0) +
    (Number(expense.rent) || 0) +
    (Number(expense.depreciation) || 0) +
    (Number(expense.other) || 0) +
    customTotal
  );
}

export interface MonthlySummaryResult {
  monthKey: string;
  totalMachineHours: number;
  totalComponentsManufactured: number;
  totalRejectedComponents: number;
  totalAssembledValves: number;
  totalRejectedValves: number;
  totalSaleableValves: number;
  totalMonthlyExpenses: number;
  expensePerValveSimple: number | null;
  overheadPerMachineHour: number | null;
}

export function calculateMonthlySummary(
  monthKey: string,
  expense: MonthlyExpense | null | undefined,
  records: ProductionRecord[]
): MonthlySummaryResult {
  const monthRecords = records.filter((r) => r.monthKey === monthKey);

  let totalMachineHours = 0;
  let totalComponentsManufactured = 0;
  let totalRejectedComponents = 0;
  let totalAssembledValves = 0;
  let totalRejectedValves = 0;
  let totalSaleableValves = 0;

  for (const r of monthRecords) {
    totalMachineHours += Number(r.operatingHours) || 0;
    if (r.recordType === 'component') {
      totalComponentsManufactured += Number(r.totalQty) || 0;
      totalRejectedComponents += Number(r.rejectedQty) || 0;
    } else {
      totalAssembledValves += Number(r.totalQty) || 0;
      totalRejectedValves += Number(r.rejectedQty) || 0;
      totalSaleableValves += Math.max(0, (Number(r.totalQty) || 0) - (Number(r.rejectedQty) || 0));
    }
  }

  const totalMonthlyExpenses = calculateMonthlyExpenseTotal(expense);

  return {
    monthKey,
    totalMachineHours,
    totalComponentsManufactured,
    totalRejectedComponents,
    totalAssembledValves,
    totalRejectedValves,
    totalSaleableValves,
    totalMonthlyExpenses,
    expensePerValveSimple:
      totalSaleableValves > 0 ? totalMonthlyExpenses / totalSaleableValves : null,
    overheadPerMachineHour:
      totalMachineHours > 0 ? totalMonthlyExpenses / totalMachineHours : null,
  };
}

export interface PackagingCostBreakdown {
  bagPerValve: number;
  smallBoxPerValve: number;
  masterCartonPerValve: number;
  totalPackagingPerValve: number;
  valvesPerMasterCarton: number;
}

export function calculatePackagingCostPerValve(cfg: PackagingConfig): PackagingCostBreakdown {
  const bagPerValve = Math.max(0, Number(cfg.bagCost) || 0);
  const valvesPerBox = Math.max(0, Number(cfg.valvesPerSmallBox) || 0);
  const boxesPerCarton = Math.max(0, Number(cfg.smallBoxesPerCarton) || 0);
  const valvesPerMasterCarton = valvesPerBox * boxesPerCarton;

  const smallBoxPerValve =
    valvesPerBox > 0 ? Math.max(0, Number(cfg.smallBoxCost) || 0) / valvesPerBox : 0;
  const masterCartonPerValve =
    valvesPerMasterCarton > 0
      ? Math.max(0, Number(cfg.masterCartonCost) || 0) / valvesPerMasterCarton
      : 0;

  return {
    bagPerValve,
    smallBoxPerValve,
    masterCartonPerValve,
    totalPackagingPerValve: bagPerValve + smallBoxPerValve + masterCartonPerValve,
    valvesPerMasterCarton,
  };
}

export interface OrderPackagingResult {
  orderQty: number;
  bagsNeeded: number;
  smallBoxesNeeded: number;
  masterCartonsNeeded: number;
  totalCost: number;
  costPerValve: number;
}

export function calculateOrderPackaging(
  cfg: PackagingConfig,
  orderQty: number
): OrderPackagingResult {
  const qty = Math.max(0, Math.floor(orderQty));
  const valvesPerBox = Math.max(0, Number(cfg.valvesPerSmallBox) || 0);
  const boxesPerCarton = Math.max(0, Number(cfg.smallBoxesPerCarton) || 0);

  const bagsNeeded = qty;
  const smallBoxesNeeded = valvesPerBox > 0 ? Math.ceil(qty / valvesPerBox) : 0;
  const masterCartonsNeeded =
    boxesPerCarton > 0 && smallBoxesNeeded > 0
      ? Math.ceil(smallBoxesNeeded / boxesPerCarton)
      : 0;

  const totalCost =
    bagsNeeded * (Number(cfg.bagCost) || 0) +
    smallBoxesNeeded * (Number(cfg.smallBoxCost) || 0) +
    masterCartonsNeeded * (Number(cfg.masterCartonCost) || 0);

  return {
    orderQty: qty,
    bagsNeeded,
    smallBoxesNeeded,
    masterCartonsNeeded,
    totalCost,
    costPerValve: qty > 0 ? totalCost / qty : 0,
  };
}

export function calculateTransportPerValve(
  record: TransportRecord | null | undefined,
  valveWeightGrams = 0,
  valveVolumeCbm = 0
): number {
  if (!record) return 0;
  const totalCost = Number(record.totalCost) || 0;
  if (totalCost <= 0) return 0;

  if (
    record.allocationMethod === 'weight' &&
    record.shipmentWeightKg > 0 &&
    valveWeightGrams > 0
  ) {
    return (totalCost / record.shipmentWeightKg) * gramsToKg(valveWeightGrams);
  }

  if (
    record.allocationMethod === 'volume' &&
    record.shipmentVolumeCbm > 0 &&
    valveVolumeCbm > 0
  ) {
    return (totalCost / record.shipmentVolumeCbm) * valveVolumeCbm;
  }

  return record.shipmentQty > 0 ? totalCost / record.shipmentQty : 0;
}

export function calculateSellingPrice(
  deliveredCost: number,
  pricingMode: PricingMode,
  profitPercent: number
): { sellingPrice: number; profitAmount: number } {
  const pct = Math.max(0, profitPercent);
  let sellingPrice = deliveredCost;
  if (pricingMode === 'margin') {
    if (pct >= 100) {
      sellingPrice = deliveredCost;
    } else {
      sellingPrice = deliveredCost / (1 - pct / 100);
    }
  } else {
    sellingPrice = deliveredCost * (1 + pct / 100);
  }
  return {
    sellingPrice,
    profitAmount: sellingPrice - deliveredCost,
  };
}

export interface CalculateFinalCostingInput {
  valve: ValveRecord;
  components: ComponentRecord[];
  materials: RawMaterial[];
  monthKey: string;
  expense: MonthlyExpense | null | undefined;
  productionRecords: ProductionRecord[];
  allocationMethod: AllocationMethod;
  transport: TransportRecord | null | undefined;
  pricingMode: PricingMode;
  profitPercent: number;
  gstPercent: number;
  manualFactoryExpenseOverride?: number | null;
}

export function calculateFinalCosting(input: CalculateFinalCostingInput): CostingSnapshot {
  const {
    valve,
    components,
    materials,
    monthKey,
    expense,
    productionRecords,
    allocationMethod,
    transport,
    pricingMode,
    profitPercent,
    gstPercent,
    manualFactoryExpenseOverride,
  } = input;

  const missingWarnings: string[] = [];
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const compMap = new Map(components.map((c) => [c.id, c]));

  const componentLines: ComponentCostLineSnapshot[] = [];
  let grossComponentMaterialCost = 0;
  let scrapRecovery = 0;

  if (valve.bomItems.length === 0) {
    missingWarnings.push('No components added to this valve BOM yet.');
  }

  let derivedWeightGrams = valve.weightGramsPerValve || 0;
  if (derivedWeightGrams <= 0) {
    derivedWeightGrams = 0;
  }

  for (const item of valve.bomItems) {
    const comp = compMap.get(item.componentId);
    if (!comp) {
      missingWarnings.push(`Missing component record in BOM (ID: ${item.componentId}).`);
      continue;
    }

    if (comp.materials.length === 0) {
      missingWarnings.push(`Component "${comp.name}" has no raw material input weights defined.`);
    }

    const materialLines = comp.materials.map((mInput) => {
      const mat = matMap.get(mInput.materialId);
      const ratePerGram = mat ? mat.ratePerGram : 0;
      if (!mat) {
        missingWarnings.push(`Raw material missing for component "${comp.name}".`);
      } else if (ratePerGram <= 0) {
        missingWarnings.push(`Material "${mat.name}" has zero rate per gram.`);
      }

      const calc = calculateComponentMaterialLine(mInput, ratePerGram);
      return {
        materialId: mInput.materialId,
        materialName: mat ? mat.name : 'Unknown Material',
        inputWeightGrams: mInput.inputWeightGrams,
        finishedWeightGrams: mInput.finishedWeightGrams,
        scrapWeightGrams: mInput.scrapWeightGrams,
        processLossGrams: mInput.processLossGrams,
        ratePerGram,
        grossCost: calc.grossCost,
        scrapRatePerGram: mInput.scrapRatePerGram,
        scrapRecovery: calc.scrapRecovery,
        isReusableScrap: mInput.isReusableScrap,
        netCost: calc.netCost,
      };
    });

    const unitGrossCost = materialLines.reduce((s, l) => s + l.grossCost, 0);
    const unitScrapRecovery = materialLines.reduce((s, l) => s + l.scrapRecovery, 0);
    const unitNetCost = unitGrossCost - unitScrapRecovery;

    const lineGrossCost = unitGrossCost * item.quantity;
    const lineScrapRecovery = unitScrapRecovery * item.quantity;
    const lineNetCost = unitNetCost * item.quantity;

    grossComponentMaterialCost += lineGrossCost;
    scrapRecovery += lineScrapRecovery;

    if (!valve.weightGramsPerValve) {
      derivedWeightGrams +=
        materialLines.reduce((s, l) => s + l.finishedWeightGrams, 0) * item.quantity;
    }

    componentLines.push({
      componentId: comp.id,
      componentName: comp.name,
      componentCode: comp.code,
      specification: comp.specification,
      qtyPerValve: item.quantity,
      materialLines,
      unitGrossCost,
      unitScrapRecovery,
      unitNetCost,
      lineGrossCost,
      lineScrapRecovery,
      lineNetCost,
    });
  }

  const summary = calculateMonthlySummary(monthKey, expense, productionRecords);
  const customTotal = (expense?.customItems || []).reduce(
    (s, i) => s + (Number(i.amount) || 0),
    0
  );

  let factoryExpenseAllocated = 0;
  if (
    manualFactoryExpenseOverride !== null &&
    manualFactoryExpenseOverride !== undefined &&
    manualFactoryExpenseOverride >= 0
  ) {
    factoryExpenseAllocated = manualFactoryExpenseOverride;
  } else {
    if (!expense) {
      missingWarnings.push(`No monthly factory expenses entered for ${monthKey}.`);
    }
    if (allocationMethod === 'simple') {
      if (summary.expensePerValveSimple === null) {
        missingWarnings.push(
          `No saleable assembled valves logged in ${monthKey} for simple expense allocation.`
        );
      } else {
        factoryExpenseAllocated = summary.expensePerValveSimple;
      }
    } else {
      if (summary.overheadPerMachineHour === null) {
        missingWarnings.push(
          `No machine operating hours logged in ${monthKey} for hourly overhead allocation.`
        );
      } else if (valve.machineHoursPerValve <= 0) {
        missingWarnings.push(
          `Valve "${valve.name} ${valve.size}" has 0 machine hours per valve set.`
        );
      } else {
        factoryExpenseAllocated = valve.machineHoursPerValve * summary.overheadPerMachineHour;
      }
    }
  }

  const pkg = calculatePackagingCostPerValve(valve.packagingConfig);
  const grossManufacturingCost =
    grossComponentMaterialCost + factoryExpenseAllocated + pkg.totalPackagingPerValve;
  const netManufacturingCost = grossManufacturingCost - scrapRecovery;

  const transportCostPerValve = calculateTransportPerValve(transport, derivedWeightGrams);
  const deliveredCost = netManufacturingCost + transportCostPerValve;

  const { sellingPrice, profitAmount } = calculateSellingPrice(
    deliveredCost,
    pricingMode,
    profitPercent
  );

  const gstAmount = sellingPrice * (Math.max(0, gstPercent) / 100);
  const quotationPriceWithGst = sellingPrice + gstAmount;

  return {
    valveName: valve.name,
    valveModel: valve.model,
    valveSize: valve.size,
    valveCode: valve.code,
    bomRevision: valve.bomRevision,
    monthKey,
    allocationMethod,
    componentLines,
    grossComponentMaterialCost,
    scrapRecovery,
    netComponentMaterialCost: grossComponentMaterialCost - scrapRecovery,
    monthlyExpenses: {
      electricity: Number(expense?.electricity) || 0,
      labour: Number(expense?.labour) || 0,
      maintenance: Number(expense?.maintenance) || 0,
      rent: Number(expense?.rent) || 0,
      depreciation: Number(expense?.depreciation) || 0,
      other: Number(expense?.other) || 0,
      customTotal,
      totalMonthlyExpenses: summary.totalMonthlyExpenses,
      totalMachineHours: summary.totalMachineHours,
      totalSaleableValves: summary.totalSaleableValves,
      expensePerValveSimple: summary.expensePerValveSimple,
      overheadPerMachineHour: summary.overheadPerMachineHour,
      machineHoursPerValve: valve.machineHoursPerValve,
    },
    factoryExpenseAllocated,
    packaging: {
      bagCost: Number(valve.packagingConfig.bagCost) || 0,
      smallBoxCost: Number(valve.packagingConfig.smallBoxCost) || 0,
      valvesPerSmallBox: Number(valve.packagingConfig.valvesPerSmallBox) || 0,
      masterCartonCost: Number(valve.packagingConfig.masterCartonCost) || 0,
      smallBoxesPerCarton: Number(valve.packagingConfig.smallBoxesPerCarton) || 0,
      bagPerValve: pkg.bagPerValve,
      smallBoxPerValve: pkg.smallBoxPerValve,
      masterCartonPerValve: pkg.masterCartonPerValve,
      totalPackagingPerValve: pkg.totalPackagingPerValve,
    },
    grossManufacturingCost,
    netManufacturingCost,
    transportDestination: transport ? transport.destination : 'Ex-Factory (No Transport)',
    transportCostPerValve,
    deliveredCost,
    pricingMode,
    profitPercent,
    profitAmount,
    suggestedSellingPrice: sellingPrice,
    gstPercent,
    gstAmount,
    quotationPriceWithGst,
    missingWarnings,
  };
}
