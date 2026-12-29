import {
  addMaterialPurchase,
  saveComponent,
  saveMonthlyExpense,
  saveProductionRecord,
  saveRawMaterial,
  saveScrapRecord,
  saveTransportRecord,
  saveValve,
  updateAppSettings,
} from './dataService.ts';
import { getCurrentMonthKey, getTodayIso } from './format.ts';
import type { AppSettings } from '../types/models.ts';

export async function loadOptionalSampleData(
  uid: string,
  currentSettings: AppSettings
): Promise<void> {
  if (currentSettings.demoLoaded) return;

  const today = getTodayIso();
  const monthKey = getCurrentMonthKey();
  const [year, month] = monthKey.split('-').map(Number);

  // 1. Raw Materials (created first so purchases reference existing docs)
  const brassId = await saveRawMaterial(uid, {
    code: 'RM-BR01',
    name: 'Brass',
    category: 'Metal',
    grade: 'IS-319 Free Cutting',
    ratePerKg: 0,
    ratePerGram: 0,
    supplierName: 'Jamnagar Brass Alloys',
    lastPurchaseDate: today,
    totalPurchasedGrams: 0,
    totalPurchaseValue: 0,
    stockGrams: 0,
    notes: 'Primary alloy for valve body and stem.',
  });

  const steelId = await saveRawMaterial(uid, {
    code: 'RM-ST01',
    name: 'Steel',
    category: 'Metal',
    grade: 'SS-304',
    ratePerKg: 0,
    ratePerGram: 0,
    supplierName: 'Gujarat Steel Corp',
    lastPurchaseDate: today,
    totalPurchasedGrams: 0,
    totalPurchaseValue: 0,
    stockGrams: 0,
    notes: 'Used for handles and fastening nuts.',
  });

  const rubberId = await saveRawMaterial(uid, {
    code: 'RM-RB01',
    name: 'Rubber',
    category: 'Elastomer',
    grade: 'EPDM',
    ratePerKg: 0,
    ratePerGram: 0,
    supplierName: 'Prime Seals Pvt Ltd',
    lastPurchaseDate: today,
    totalPurchasedGrams: 0,
    totalPurchaseValue: 0,
    stockGrams: 0,
    notes: 'Sealing washer material.',
  });

  // 2. Initial Purchases (KG -> auto grams & rate/g)
  await addMaterialPurchase(
    uid,
    {
      id: brassId,
      ownerId: uid,
      code: 'RM-BR01',
      name: 'Brass',
      nameLower: 'brass',
      category: 'Metal',
      grade: 'IS-319 Free Cutting',
      ratePerKg: 0,
      ratePerGram: 0,
      supplierName: 'Jamnagar Brass Alloys',
      lastPurchaseDate: today,
      totalPurchasedGrams: 0,
      totalPurchaseValue: 0,
      stockGrams: 0,
      notes: 'Primary alloy for valve body and stem.',
    },
    {
      purchaseDate: today,
      quantityKg: 100,
      purchaseAmount: 60000,
      extraExpenses: 0,
      supplierName: 'Jamnagar Brass Alloys',
      notes: '100 KG opening brass rod lot',
    }
  );

  await addMaterialPurchase(
    uid,
    {
      id: steelId,
      ownerId: uid,
      code: 'RM-ST01',
      name: 'Steel',
      nameLower: 'steel',
      category: 'Metal',
      grade: 'SS-304',
      ratePerKg: 0,
      ratePerGram: 0,
      supplierName: 'Gujarat Steel Corp',
      lastPurchaseDate: today,
      totalPurchasedGrams: 0,
      totalPurchaseValue: 0,
      stockGrams: 0,
      notes: 'Used for handles and fastening nuts.',
    },
    {
      purchaseDate: today,
      quantityKg: 100,
      purchaseAmount: 10000,
      extraExpenses: 0,
      supplierName: 'Gujarat Steel Corp',
      notes: '100 KG steel bar stock',
    }
  );

  await addMaterialPurchase(
    uid,
    {
      id: rubberId,
      ownerId: uid,
      code: 'RM-RB01',
      name: 'Rubber',
      nameLower: 'rubber',
      category: 'Elastomer',
      grade: 'EPDM',
      ratePerKg: 0,
      ratePerGram: 0,
      supplierName: 'Prime Seals Pvt Ltd',
      lastPurchaseDate: today,
      totalPurchasedGrams: 0,
      totalPurchaseValue: 0,
      stockGrams: 0,
      notes: 'Sealing washer material.',
    },
    {
      purchaseDate: today,
      quantityKg: 25,
      purchaseAmount: 5000,
      extraExpenses: 0,
      supplierName: 'Prime Seals Pvt Ltd',
      notes: '25 KG EPDM rubber sheet',
    }
  );

  // 3. Components
  const bodyHalfId = await saveComponent(uid, {
    code: 'CMP-B05',
    name: 'Valve Body',
    category: 'Body',
    specification: '½ inch',
    standardWeightGrams: 450,
    materials: [
      {
        materialId: brassId,
        inputWeightGrams: 500,
        finishedWeightGrams: 450,
        scrapWeightGrams: 50,
        processLossGrams: 0,
        scrapRatePerGram: 0.35,
        isReusableScrap: false,
      },
    ],
    notes: 'Forged and CNC machined brass body.',
  });

  const bodyThreeQuarterId = await saveComponent(uid, {
    code: 'CMP-B07',
    name: 'Valve Body',
    category: 'Body',
    specification: '¾ inch',
    standardWeightGrams: 620,
    materials: [
      {
        materialId: brassId,
        inputWeightGrams: 700,
        finishedWeightGrams: 620,
        scrapWeightGrams: 75,
        processLossGrams: 5,
        scrapRatePerGram: 0.35,
        isReusableScrap: false,
      },
    ],
    notes: 'Heavy ¾ inch forged body.',
  });

  const stemId = await saveComponent(uid, {
    code: 'CMP-S01',
    name: 'Stem',
    category: 'Internal',
    specification: 'Standard Brass',
    standardWeightGrams: 90,
    materials: [
      {
        materialId: brassId,
        inputWeightGrams: 100,
        finishedWeightGrams: 90,
        scrapWeightGrams: 10,
        processLossGrams: 0,
        scrapRatePerGram: 0.35,
        isReusableScrap: false,
      },
    ],
    notes: '',
  });

  const handleId = await saveComponent(uid, {
    code: 'CMP-H01',
    name: 'Handle',
    category: 'Lever',
    specification: 'Standard Steel',
    standardWeightGrams: 120,
    materials: [
      {
        materialId: steelId,
        inputWeightGrams: 130,
        finishedWeightGrams: 120,
        scrapWeightGrams: 8,
        processLossGrams: 2,
        scrapRatePerGram: 0.04,
        isReusableScrap: false,
      },
    ],
    notes: '',
  });

  const washerId = await saveComponent(uid, {
    code: 'CMP-W01',
    name: 'Washer',
    category: 'Seal',
    specification: 'EPDM Ring',
    standardWeightGrams: 10,
    materials: [
      {
        materialId: rubberId,
        inputWeightGrams: 12,
        finishedWeightGrams: 10,
        scrapWeightGrams: 0,
        processLossGrams: 2,
        scrapRatePerGram: 0,
        isReusableScrap: false,
      },
    ],
    notes: '',
  });

  const nutId = await saveComponent(uid, {
    code: 'CMP-N01',
    name: 'Nut',
    category: 'Fastener',
    specification: 'Hex Steel Nut',
    standardWeightGrams: 25,
    materials: [
      {
        materialId: steelId,
        inputWeightGrams: 28,
        finishedWeightGrams: 25,
        scrapWeightGrams: 3,
        processLossGrams: 0,
        scrapRatePerGram: 0.04,
        isReusableScrap: false,
      },
    ],
    notes: '',
  });

  // 4. Valves & BOM
  const valveHalfId = await saveValve(uid, {
    code: 'VLV-BV05',
    name: 'Brass Valve',
    model: 'BV-Classic',
    size: '½ inch',
    status: 'active',
    bomRevision: 1,
    bomEffectiveDate: today,
    bomItems: [
      { componentId: bodyHalfId, quantity: 1 },
      { componentId: stemId, quantity: 1 },
      { componentId: handleId, quantity: 1 },
      { componentId: washerId, quantity: 2 },
      { componentId: nutId, quantity: 1 },
    ],
    bomHistory: [],
    packagingConfig: {
      bagCost: 0.5,
      smallBoxCost: 12,
      valvesPerSmallBox: 20,
      masterCartonCost: 40,
      smallBoxesPerCarton: 5,
    },
    machineHoursPerValve: 0.05,
    weightGramsPerValve: 705,
    notes: 'Standard ½ inch domestic ball valve.',
  });

  await saveValve(uid, {
    code: 'VLV-BV07',
    name: 'Brass Valve',
    model: 'BV-Classic',
    size: '¾ inch',
    status: 'active',
    bomRevision: 1,
    bomEffectiveDate: today,
    bomItems: [
      { componentId: bodyThreeQuarterId, quantity: 1 },
      { componentId: stemId, quantity: 1 },
      { componentId: handleId, quantity: 1 },
      { componentId: washerId, quantity: 2 },
      { componentId: nutId, quantity: 1 },
    ],
    bomHistory: [],
    packagingConfig: {
      bagCost: 0.6,
      smallBoxCost: 15,
      valvesPerSmallBox: 15,
      masterCartonCost: 45,
      smallBoxesPerCarton: 4,
    },
    machineHoursPerValve: 0.075,
    weightGramsPerValve: 875,
    notes: 'Heavy-duty ¾ inch ball valve.',
  });

  // 5. Monthly Expenses (entered once for current month)
  await saveMonthlyExpense(
    uid,
    {
      monthKey,
      year,
      month,
      electricity: 30000,
      labour: 60000,
      maintenance: 5000,
      rent: 10000,
      depreciation: 5000,
      other: 5000,
      customItems: [],
      notes: 'Monthly overhead sample register.',
      auditTrail: [
        {
          timestamp: new Date().toISOString(),
          note: 'Initial sample entry',
          prevTotal: 0,
          newTotal: 115000,
        },
      ],
    },
    false
  );

  // 6. Production Records (component & assembled tracked separately)
  await saveProductionRecord(uid, {
    recordType: 'component',
    date: today,
    monthKey,
    machineName: 'CNC-1',
    componentId: bodyHalfId,
    valveId: valveHalfId,
    startTime: '08:00',
    endTime: '16:30',
    breakMinutes: 30,
    operatingHours: 325,
    totalQty: 5200,
    rejectedQty: 80,
    saleableQty: 5120,
    remarks: 'Monthly CNC body run summary.',
  });

  await saveProductionRecord(uid, {
    recordType: 'assembled',
    date: today,
    monthKey,
    machineName: 'Assembly Line A',
    componentId: '',
    valveId: valveHalfId,
    startTime: '08:00',
    endTime: '16:30',
    breakMinutes: 30,
    operatingHours: 250,
    totalQty: 10150,
    rejectedQty: 150,
    saleableQty: 10000,
    remarks: 'Finished valve testing & packing.',
  });

  // 7. Scrap Record
  await saveScrapRecord(uid, {
    code: 'SCR-1001',
    date: today,
    materialId: brassId,
    sourceComponentId: bodyHalfId,
    weightGrams: 5000,
    ratePerGram: 0.35,
    disposition: 'sold',
    saleDate: today,
    amountReceived: 1750,
    batchRef: 'BATCH-DEC-01',
    notes: 'Brass turning chips sold to smelter.',
  });

  // 8. Transportation Records
  await saveTransportRecord(uid, {
    date: today,
    destination: 'Ahmedabad',
    customerRef: 'ORDER-AHD-101',
    transportCompany: 'Gujarat Roadlines',
    totalCost: 3000,
    allocationMethod: 'quantity',
    shipmentQty: 1000,
    shipmentWeightKg: 705,
    shipmentVolumeCbm: 1.8,
    notes: 'Standard full-load dispatch.',
  });

  await saveTransportRecord(uid, {
    date: today,
    destination: 'Surat',
    customerRef: 'ORDER-SRT-202',
    transportCompany: 'Saurashtra Cargo',
    totalCost: 4800,
    allocationMethod: 'quantity',
    shipmentQty: 1000,
    shipmentWeightKg: 705,
    shipmentVolumeCbm: 1.8,
    notes: 'Direct highway transport.',
  });

  // Mark demo loaded so it never runs twice
  await updateAppSettings(uid, {
    ...currentSettings,
    demoLoaded: true,
  });
}
