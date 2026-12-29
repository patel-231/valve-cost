import assert from 'node:assert/strict';
import {
  calculateComponentMaterialLine,
  calculateFinalCosting,
  calculateMonthlySummary,
  calculateOperatingHours,
  calculateOrderPackaging,
  calculatePackagingCostPerValve,
  calculateSellingPrice,
  calculateTransportPerValve,
  effectivePurchaseRatePerGram,
  kgToGrams,
  weightedAverageRatePerGram,
} from './costingEngine.ts';
import type {
  ComponentRecord,
  MonthlyExpense,
  ProductionRecord,
  RawMaterial,
  TransportRecord,
  ValveRecord,
} from '../types/models.ts';

const approx = (actual: number, expected: number, eps = 1e-6, msg?: string) => {
  assert.ok(Math.abs(actual - expected) < eps, `${msg ?? 'Mismatch'}: got ${actual}, expected ${expected}`);
};

// Test 1: Purchase 100 KG brass at ₹60,000 => ₹0.60/g
{
  const grams = kgToGrams(100);
  assert.equal(grams, 100000);
  const rate = effectivePurchaseRatePerGram(100, 60000, 0);
  approx(rate, 0.6, 1e-9, 'Brass rate/g');

  // With extra freight/loading expense ₹2,000
  const effRate = effectivePurchaseRatePerGram(100, 60000, 2000);
  approx(effRate, 0.62, 1e-9, 'Effective rate/g with freight');

  // Weighted average
  const avg = weightedAverageRatePerGram(100000, 60000, 50000, 33000);
  approx(avg, 93000 / 150000, 1e-9, 'Weighted avg rate/g');
}

// Test 2 & 3: 500 g brass => ₹300 gross, 50 g scrap at ₹0.35/g => ₹17.50 recovery, ₹282.50 net
{
  const res = calculateComponentMaterialLine(
    {
      materialId: 'm1',
      inputWeightGrams: 500,
      finishedWeightGrams: 450,
      scrapWeightGrams: 50,
      processLossGrams: 0,
      scrapRatePerGram: 0.35,
      isReusableScrap: false,
    },
    0.6
  );
  approx(res.grossCost, 300);
  approx(res.scrapRecovery, 17.5);
  approx(res.netCost, 282.5);
  approx(res.unreconciledGrams, 0);

  // Reused scrap must NOT count as sales recovery
  const reused = calculateComponentMaterialLine(
    {
      materialId: 'm1',
      inputWeightGrams: 500,
      finishedWeightGrams: 450,
      scrapWeightGrams: 50,
      processLossGrams: 0,
      scrapRatePerGram: 0.35,
      isReusableScrap: true,
    },
    0.6
  );
  approx(reused.scrapRecovery, 0);
  approx(reused.netCost, 300);
}

// Test 5, 6, 7: Monthly factory expenses & allocation methods + zero production edge case
{
  const expense: MonthlyExpense = {
    id: '2026-12',
    ownerId: 'u1',
    monthKey: '2026-12',
    year: 2026,
    month: 12,
    electricity: 30000,
    labour: 60000,
    maintenance: 5000,
    rent: 10000,
    depreciation: 5000,
    other: 5000,
    customItems: [],
    notes: '',
    auditTrail: [],
  };

  const prodRecords: ProductionRecord[] = [
    {
      id: 'p1',
      ownerId: 'u1',
      recordType: 'assembled',
      date: '2026-12-01',
      monthKey: '2026-12',
      machineName: 'Assembly-1',
      componentId: '',
      valveId: 'v1',
      startTime: '08:00',
      endTime: '16:30',
      breakMinutes: 30,
      operatingHours: 575,
      totalQty: 10200,
      rejectedQty: 200,
      saleableQty: 10000,
      remarks: '',
    },
  ];

  approx(calculateOperatingHours('08:00', '16:30', 30), 8);

  const summary = calculateMonthlySummary('2026-12', expense, prodRecords);
  approx(summary.totalMonthlyExpenses, 115000);
  approx(summary.totalSaleableValves, 10000);
  approx(summary.expensePerValveSimple!, 11.5);
  approx(summary.overheadPerMachineHour!, 200);

  // Zero production edge case
  const zeroSummary = calculateMonthlySummary('2026-11', expense, []);
  assert.equal(zeroSummary.expensePerValveSimple, null);
  assert.equal(zeroSummary.overheadPerMachineHour, null);
}

// Test 8: Packaging (bag ₹0.50, box ₹12 / 20, carton ₹40 / 5 boxes) + partial carton order
{
  const cfg = {
    bagCost: 0.5,
    smallBoxCost: 12,
    valvesPerSmallBox: 20,
    masterCartonCost: 40,
    smallBoxesPerCarton: 5,
  };
  const pkg = calculatePackagingCostPerValve(cfg);
  approx(pkg.bagPerValve, 0.5);
  approx(pkg.smallBoxPerValve, 0.6);
  approx(pkg.masterCartonPerValve, 0.4);
  approx(pkg.totalPackagingPerValve, 1.5);

  const partial = calculateOrderPackaging(cfg, 25);
  assert.equal(partial.bagsNeeded, 25);
  assert.equal(partial.smallBoxesNeeded, 2); // ceil(25/20)
  assert.equal(partial.masterCartonsNeeded, 1); // ceil(2/5)
  approx(partial.totalCost, 25 * 0.5 + 2 * 12 + 1 * 40);
}

// Test 9: Separate transport for Ahmedabad and Surat
{
  const ahmedabad: TransportRecord = {
    id: 't1',
    ownerId: 'u1',
    date: '2026-12-10',
    destination: 'Ahmedabad',
    customerRef: 'ORD-1',
    transportCompany: 'GJ Trans',
    totalCost: 3000,
    allocationMethod: 'quantity',
    shipmentQty: 1000,
    shipmentWeightKg: 500,
    shipmentVolumeCbm: 2,
    notes: '',
  };
  const surat: TransportRecord = {
    ...ahmedabad,
    id: 't2',
    destination: 'Surat',
    totalCost: 5000,
    shipmentQty: 1000,
  };
  approx(calculateTransportPerValve(ahmedabad), 3);
  approx(calculateTransportPerValve(surat), 5);
}

// Test 4 & 10: Two valve sizes + finalized snapshot independence + margin vs markup
{
  const materials: RawMaterial[] = [
    {
      id: 'm-brass',
      ownerId: 'u1',
      code: 'RM-1',
      name: 'Brass',
      nameLower: 'brass',
      category: 'Metal',
      grade: 'IS-319',
      ratePerKg: 600,
      ratePerGram: 0.6,
      supplierName: '',
      lastPurchaseDate: '2026-12-01',
      totalPurchasedGrams: 100000,
      totalPurchaseValue: 60000,
      stockGrams: 100000,
      notes: '',
    },
  ];
  const components: ComponentRecord[] = [
    {
      id: 'c-body-half',
      ownerId: 'u1',
      code: 'C-1',
      name: 'Body',
      category: 'Body',
      specification: '1/2 inch',
      standardWeightGrams: 450,
      materials: [
        {
          materialId: 'm-brass',
          inputWeightGrams: 500,
          finishedWeightGrams: 450,
          scrapWeightGrams: 50,
          processLossGrams: 0,
          scrapRatePerGram: 0.35,
          isReusableScrap: false,
        },
      ],
      notes: '',
    },
    {
      id: 'c-body-one',
      ownerId: 'u1',
      code: 'C-2',
      name: 'Body',
      category: 'Body',
      specification: '1 inch',
      standardWeightGrams: 700,
      materials: [
        {
          materialId: 'm-brass',
          inputWeightGrams: 800,
          finishedWeightGrams: 700,
          scrapWeightGrams: 100,
          processLossGrams: 0,
          scrapRatePerGram: 0.35,
          isReusableScrap: false,
        },
      ],
      notes: '',
    },
  ];
  const vHalf: ValveRecord = {
    id: 'v-half',
    ownerId: 'u1',
    code: 'V-05',
    name: 'Brass Valve',
    model: 'BV',
    size: '1/2 inch',
    status: 'active',
    bomRevision: 1,
    bomEffectiveDate: '2026-12-01',
    bomItems: [{ componentId: 'c-body-half', quantity: 1 }],
    bomHistory: [],
    packagingConfig: {
      bagCost: 0.5,
      smallBoxCost: 12,
      valvesPerSmallBox: 20,
      masterCartonCost: 40,
      smallBoxesPerCarton: 5,
    },
    machineHoursPerValve: 0.05,
    weightGramsPerValve: 450,
    notes: '',
  };
  const vOne: ValveRecord = {
    ...vHalf,
    id: 'v-one',
    code: 'V-10',
    size: '1 inch',
    bomItems: [{ componentId: 'c-body-one', quantity: 1 }],
  };

  const expense: MonthlyExpense = {
    id: '2026-12',
    ownerId: 'u1',
    monthKey: '2026-12',
    year: 2026,
    month: 12,
    electricity: 30000,
    labour: 60000,
    maintenance: 5000,
    rent: 10000,
    depreciation: 5000,
    other: 5000,
    customItems: [],
    notes: '',
    auditTrail: [],
  };
  const prod: ProductionRecord[] = [
    {
      id: 'p1',
      ownerId: 'u1',
      recordType: 'assembled',
      date: '2026-12-01',
      monthKey: '2026-12',
      machineName: 'M1',
      componentId: '',
      valveId: 'v-half',
      startTime: '08:00',
      endTime: '16:00',
      breakMinutes: 0,
      operatingHours: 575,
      totalQty: 10000,
      rejectedQty: 0,
      saleableQty: 10000,
      remarks: '',
    },
  ];

  const snapHalf = calculateFinalCosting({
    valve: vHalf,
    components,
    materials,
    monthKey: '2026-12',
    expense,
    productionRecords: prod,
    allocationMethod: 'hourly',
    transport: null,
    pricingMode: 'margin',
    profitPercent: 20,
    gstPercent: 18,
  });
  const snapOne = calculateFinalCosting({
    valve: vOne,
    components,
    materials,
    monthKey: '2026-12',
    expense,
    productionRecords: prod,
    allocationMethod: 'hourly',
    transport: null,
    pricingMode: 'margin',
    profitPercent: 20,
    gstPercent: 18,
  });

  approx(snapHalf.grossComponentMaterialCost, 300);
  approx(snapHalf.factoryExpenseAllocated, 10); // 0.05h * ₹200/h
  approx(snapHalf.packaging.totalPackagingPerValve, 1.5);
  approx(snapHalf.grossManufacturingCost, 311.5);
  approx(snapHalf.scrapRecovery, 17.5);
  approx(snapHalf.netManufacturingCost, 294);
  assert.ok(snapOne.netManufacturingCost > snapHalf.netManufacturingCost);

  // Snapshot immutability when rate changes later
  const snapshotCopy = structuredClone(snapHalf);
  materials[0].ratePerKg = 900;
  materials[0].ratePerGram = 0.9;
  const newSnap = calculateFinalCosting({
    valve: vHalf,
    components,
    materials,
    monthKey: '2026-12',
    expense,
    productionRecords: prod,
    allocationMethod: 'hourly',
    transport: null,
    pricingMode: 'margin',
    profitPercent: 20,
    gstPercent: 18,
  });
  approx(snapshotCopy.grossComponentMaterialCost, 300);
  approx(newSnap.grossComponentMaterialCost, 450);

  // Profit margin vs markup check
  const marginPrice = calculateSellingPrice(388, 'margin', 20);
  approx(marginPrice.sellingPrice, 485);
  const markupPrice = calculateSellingPrice(388, 'markup', 20);
  approx(markupPrice.sellingPrice, 465.6);
}

console.log('ALL COSTING ENGINE TESTS PASSED (10/10 scenarios + edge cases)');
