import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestoreErrors.ts';
import {
  effectivePurchaseRatePerGram,
  kgToGrams,
  weightedAverageRatePerGram,
} from './costingEngine.ts';
import { getSafeDocId } from './format.ts';
import type {
  AppSettings,
  ComponentRecord,
  CostingRecord,
  MaterialPurchase,
  MonthlyExpense,
  ProductionRecord,
  RawMaterial,
  ScrapRecord,
  TransportRecord,
  ValveRecord,
} from '../types/models.ts';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function ensureUserProfileAndSettings(
  uid: string,
  email: string,
  displayName: string
): Promise<AppSettings> {
  const userPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    const safeEmail = (email || '').slice(0, 200);
    const safeName = (displayName || email.split('@')[0] || 'Owner').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        email: safeEmail,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const settingsPath = `users/${uid}/settings/app`;
  try {
    const settingsRef = doc(db, 'users', uid, 'settings', 'app');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      const defaults: AppSettings = {
        ownerId: uid,
        factoryName: 'My Valve Factory',
        ownerName: (displayName || '').slice(0, 120),
        address: '',
        gstNumber: '',
        defaultAllocationMethod: 'hourly',
        defaultPricingMode: 'margin',
        defaultProfitPercent: 20,
        gstPercent: 18,
        demoLoaded: false,
      };
      await setDoc(settingsRef, {
        ...defaults,
        updatedAt: serverTimestamp(),
      });
      return defaults;
    }
    return settingsSnap.data() as AppSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, settingsPath);
  }
}

export async function updateAppSettings(
  uid: string,
  patch: Omit<AppSettings, 'ownerId' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/settings/app`;
  try {
    await updateDoc(
      doc(db, 'users', uid, 'settings', 'app'),
      stripUndefined({
        factoryName: patch.factoryName.trim().slice(0, 120),
        ownerName: (patch.ownerName || '').trim().slice(0, 120),
        address: (patch.address || '').trim().slice(0, 300),
        gstNumber: (patch.gstNumber || '').trim().slice(0, 40),
        defaultAllocationMethod: patch.defaultAllocationMethod,
        defaultPricingMode: patch.defaultPricingMode,
        defaultProfitPercent: Math.max(0, Math.min(500, Number(patch.defaultProfitPercent) || 0)),
        gstPercent: Math.max(0, Math.min(100, Number(patch.gstPercent) || 0)),
        demoLoaded: Boolean(patch.demoLoaded),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserCollection<T extends { id: string }>(
  uid: string,
  collectionName: string,
  maxDocs = 200
): Promise<T[]> {
  const path = `users/${uid}/${collectionName}`;
  try {
    const q = query(
      collection(db, 'users', uid, collectionName),
      where('ownerId', '==', uid),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Raw Materials ----
export async function saveRawMaterial(
  uid: string,
  data: Omit<RawMaterial, 'id' | 'ownerId' | 'nameLower' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('rm');
  const path = `users/${uid}/rawMaterials/${id}`;
  const cleanName = data.name.trim().slice(0, 100);
  const payload = stripUndefined({
    ownerId: uid,
    code: data.code.trim().slice(0, 40),
    name: cleanName,
    nameLower: cleanName.toLowerCase(),
    category: data.category.trim().slice(0, 80),
    grade: (data.grade || '').trim().slice(0, 80),
    ratePerKg: Math.max(0, Number(data.ratePerKg) || 0),
    ratePerGram: Math.max(0, Number(data.ratePerGram) || 0),
    supplierName: (data.supplierName || '').trim().slice(0, 120),
    lastPurchaseDate: (data.lastPurchaseDate || '').slice(0, 20),
    totalPurchasedGrams: Math.max(0, Number(data.totalPurchasedGrams) || 0),
    totalPurchaseValue: Math.max(0, Number(data.totalPurchaseValue) || 0),
    stockGrams: Math.max(0, Number(data.stockGrams) || 0),
    notes: (data.notes || '').trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  });

  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'rawMaterials', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'rawMaterials', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteRawMaterial(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/rawMaterials/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'rawMaterials', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addMaterialPurchase(
  uid: string,
  material: RawMaterial,
  purchase: {
    purchaseDate: string;
    quantityKg: number;
    purchaseAmount: number;
    extraExpenses: number;
    supplierName: string;
    notes: string;
  }
): Promise<void> {
  const purchaseId = getSafeDocId('pur');
  const purPath = `users/${uid}/materialPurchases/${purchaseId}`;
  const qtyGrams = kgToGrams(purchase.quantityKg);
  const totalValue = purchase.purchaseAmount + purchase.extraExpenses;
  const effRatePerGram = effectivePurchaseRatePerGram(
    purchase.quantityKg,
    purchase.purchaseAmount,
    purchase.extraExpenses
  );

  try {
    await setDoc(doc(db, 'users', uid, 'materialPurchases', purchaseId), {
      ownerId: uid,
      materialId: material.id,
      purchaseDate: purchase.purchaseDate.slice(0, 20),
      quantityKg: purchase.quantityKg,
      quantityGrams: qtyGrams,
      purchaseAmount: purchase.purchaseAmount,
      extraExpenses: purchase.extraExpenses,
      effectiveRatePerGram: effRatePerGram,
      supplierName: (purchase.supplierName || '').trim().slice(0, 120),
      notes: (purchase.notes || '').trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, purPath);
  }

  // Update weighted-average rate on material master
  const newTotalGrams = (material.totalPurchasedGrams || 0) + qtyGrams;
  const newTotalValue = (material.totalPurchaseValue || 0) + totalValue;
  const newAvgRatePerGram = weightedAverageRatePerGram(
    material.totalPurchasedGrams || 0,
    material.totalPurchaseValue || 0,
    qtyGrams,
    totalValue
  );
  const newStockGrams = (material.stockGrams || 0) + qtyGrams;

  await saveRawMaterial(
    uid,
    {
      ...material,
      ratePerGram: newAvgRatePerGram,
      ratePerKg: newAvgRatePerGram * 1000,
      supplierName: purchase.supplierName || material.supplierName,
      lastPurchaseDate: purchase.purchaseDate,
      totalPurchasedGrams: newTotalGrams,
      totalPurchaseValue: newTotalValue,
      stockGrams: newStockGrams,
    },
    material.id
  );
}

// ---- Components ----
export async function saveComponent(
  uid: string,
  data: Omit<ComponentRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('cmp');
  const path = `users/${uid}/components/${id}`;
  const payload = stripUndefined({
    ownerId: uid,
    code: data.code.trim().slice(0, 40),
    name: data.name.trim().slice(0, 120),
    category: data.category.trim().slice(0, 80),
    specification: (data.specification || '').trim().slice(0, 120),
    standardWeightGrams: Math.max(0, Number(data.standardWeightGrams) || 0),
    materials: data.materials.slice(0, 10),
    notes: (data.notes || '').trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'components', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'components', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteComponent(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/components/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'components', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Valves & BOM ----
export async function saveValve(
  uid: string,
  data: Omit<ValveRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('vlv');
  const path = `users/${uid}/valves/${id}`;
  const payload = stripUndefined({
    ownerId: uid,
    code: data.code.trim().slice(0, 40),
    name: data.name.trim().slice(0, 120),
    model: (data.model || '').trim().slice(0, 80),
    size: data.size.trim().slice(0, 40),
    status: data.status,
    bomRevision: Math.max(1, Math.floor(Number(data.bomRevision) || 1)),
    bomEffectiveDate: (data.bomEffectiveDate || '').slice(0, 20),
    bomItems: data.bomItems.slice(0, 30),
    bomHistory: data.bomHistory.slice(0, 10),
    packagingConfig: data.packagingConfig,
    machineHoursPerValve: Math.max(0, Number(data.machineHoursPerValve) || 0),
    weightGramsPerValve: Math.max(0, Number(data.weightGramsPerValve) || 0),
    notes: (data.notes || '').trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'valves', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'valves', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteValve(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/valves/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'valves', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Production Records ----
export async function saveProductionRecord(
  uid: string,
  data: Omit<ProductionRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('prd');
  const path = `users/${uid}/productionRecords/${id}`;
  const totalQty = Math.max(0, Number(data.totalQty) || 0);
  const rejectedQty = Math.min(totalQty, Math.max(0, Number(data.rejectedQty) || 0));
  const payload = stripUndefined({
    ownerId: uid,
    recordType: data.recordType,
    date: data.date.slice(0, 20),
    monthKey: data.date.slice(0, 7),
    machineName: data.machineName.trim().slice(0, 100),
    componentId: (data.componentId || '').slice(0, 128),
    valveId: (data.valveId || '').slice(0, 128),
    startTime: data.startTime.slice(0, 10),
    endTime: data.endTime.slice(0, 10),
    breakMinutes: Math.max(0, Number(data.breakMinutes) || 0),
    operatingHours: Math.max(0, Number(data.operatingHours) || 0),
    totalQty,
    rejectedQty,
    saleableQty: totalQty - rejectedQty,
    remarks: (data.remarks || '').trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'productionRecords', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'productionRecords', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProductionRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/productionRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'productionRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Monthly Expenses (doc ID = YYYY-MM) ----
export async function saveMonthlyExpense(
  uid: string,
  data: Omit<MonthlyExpense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const monthKey = data.monthKey;
  const path = `users/${uid}/monthlyExpenses/${monthKey}`;
  const payload = stripUndefined({
    ownerId: uid,
    monthKey,
    year: Math.floor(data.year),
    month: Math.floor(data.month),
    electricity: Math.max(0, Number(data.electricity) || 0),
    labour: Math.max(0, Number(data.labour) || 0),
    maintenance: Math.max(0, Number(data.maintenance) || 0),
    rent: Math.max(0, Number(data.rent) || 0),
    depreciation: Math.max(0, Number(data.depreciation) || 0),
    other: Math.max(0, Number(data.other) || 0),
    customItems: data.customItems.slice(0, 10),
    notes: (data.notes || '').trim().slice(0, 500),
    auditTrail: data.auditTrail.slice(-15),
    updatedAt: serverTimestamp(),
  });
  try {
    if (isExisting) {
      delete payload.ownerId;
      delete payload.monthKey;
      delete payload.year;
      delete payload.month;
      await updateDoc(doc(db, 'users', uid, 'monthlyExpenses', monthKey), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'monthlyExpenses', monthKey), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// ---- Scrap Register ----
export async function saveScrapRecord(
  uid: string,
  data: Omit<ScrapRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('scr');
  const path = `users/${uid}/scrapRecords/${id}`;
  const payload = stripUndefined({
    ownerId: uid,
    code: data.code.trim().slice(0, 40),
    date: data.date.slice(0, 20),
    materialId: data.materialId,
    sourceComponentId: (data.sourceComponentId || '').slice(0, 128),
    weightGrams: Math.max(0, Number(data.weightGrams) || 0),
    ratePerGram: Math.max(0, Number(data.ratePerGram) || 0),
    disposition: data.disposition,
    saleDate: (data.saleDate || '').slice(0, 20),
    amountReceived: data.disposition === 'reused' ? 0 : Math.max(0, Number(data.amountReceived) || 0),
    batchRef: (data.batchRef || '').trim().slice(0, 80),
    notes: (data.notes || '').trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'scrapRecords', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'scrapRecords', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteScrapRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/scrapRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'scrapRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Transportation ----
export async function saveTransportRecord(
  uid: string,
  data: Omit<TransportRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || getSafeDocId('trn');
  const path = `users/${uid}/transportRecords/${id}`;
  const payload = stripUndefined({
    ownerId: uid,
    date: data.date.slice(0, 20),
    destination: data.destination.trim().slice(0, 120),
    customerRef: (data.customerRef || '').trim().slice(0, 120),
    transportCompany: (data.transportCompany || '').trim().slice(0, 120),
    totalCost: Math.max(0, Number(data.totalCost) || 0),
    allocationMethod: data.allocationMethod,
    shipmentQty: Math.max(0, Number(data.shipmentQty) || 0),
    shipmentWeightKg: Math.max(0, Number(data.shipmentWeightKg) || 0),
    shipmentVolumeCbm: Math.max(0, Number(data.shipmentVolumeCbm) || 0),
    notes: (data.notes || '').trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      delete payload.ownerId;
      await updateDoc(doc(db, 'users', uid, 'transportRecords', id), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'transportRecords', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTransportRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/transportRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transportRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Costing Records (Draft & Finalized Immutable Snapshots) ----
export async function saveCostingRecord(
  uid: string,
  data: Omit<CostingRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'finalizedAt'>,
  existingDraftId?: string
): Promise<string> {
  const id = existingDraftId || getSafeDocId('cst');
  const path = `users/${uid}/costingRecords/${id}`;
  const isFinal = data.status === 'finalized';

  const basePayload = stripUndefined({
    ownerId: uid,
    valveId: data.valveId,
    monthKey: data.monthKey,
    status: data.status,
    allocationMethod: data.allocationMethod,
    transportId: (data.transportId || '').slice(0, 128),
    pricingMode: data.pricingMode,
    profitPercent: Math.max(0, Math.min(500, Number(data.profitPercent) || 0)),
    gstPercent: Math.max(0, Math.min(100, Number(data.gstPercent) || 0)),
    manualOverrideReason: (data.manualOverrideReason || '').trim().slice(0, 400),
    snapshot: data.snapshot,
    updatedAt: serverTimestamp(),
  });

  if (isFinal) {
    basePayload.finalizedAt = serverTimestamp();
  }

  try {
    if (existingDraftId) {
      delete basePayload.ownerId;
      if (!isFinal) delete basePayload.status;
      await updateDoc(doc(db, 'users', uid, 'costingRecords', id), basePayload);
    } else {
      await setDoc(doc(db, 'users', uid, 'costingRecords', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingDraftId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteDraftCostingRecord(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/costingRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'costingRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
