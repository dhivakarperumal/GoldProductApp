export type ManualBillingRate = {
  metal_type: string;
  purity: string;
  rate_per_unit?: number | string;
  rate_per_gram?: number | string;
};

export type ManualBillingProductName = {
  name_english: string;
  name_tamil: string;
};

export type ManualBillingProductDraft = {
  product_name: string;
  product_name_tamil: string;
  metal_type: string;
  purity: string;
  gross_weight: string;
  stone_weight: string;
  making_charge_type: 'Percentage' | 'Fixed Amount';
  making_charge: string;
  wastage_type: 'Percentage' | 'Fixed Amount';
  wastage: string;
  rate_per_gram: string;
  quantity: number;
};

export type ManualBillingProduct = {
  product_id: '';
  product_name: string;
  product_name_tamil: string;
  category: 'Manual';
  metal_type: string;
  purity: string;
  gross_weight: number;
  stone_weight: number;
  net_gold_weight: number;
  making_charge_type: 'Percentage' | 'Fixed Amount';
  making_charge: number;
  making_charge_amount: number;
  wastage_type: 'Percentage' | 'Fixed Amount';
  wastage: number;
  wastage_amount: number;
  rate_per_gram: number;
  rate_unit: 'gram';
  quantity: number;
  price: number;
};

type ManualBillingPrice = {
  netWeight: number;
  goldValue: number;
  makingChargeAmount: number;
  wastageAmount: number;
  total: number;
};

const GOLD_PURITY_LABELS: Record<string, string> = {
  '999': '24K',
  '916': '22K',
  '833': '20K',
  '750': '18K',
  '585': '14K',
};

export function emptyManualBillingProduct(
  rates: ManualBillingRate[],
): ManualBillingProductDraft {
  const firstGoldRate = rates.find(rate => rate.metal_type === 'Gold');
  const firstRateValue =
    firstGoldRate?.rate_per_unit ?? firstGoldRate?.rate_per_gram;
  return {
    product_name: '',
    product_name_tamil: '',
    metal_type: 'Gold',
    purity: firstGoldRate
      ? GOLD_PURITY_LABELS[firstGoldRate.purity] || firstGoldRate.purity
      : '',
    gross_weight: '',
    stone_weight: '0',
    making_charge_type: 'Percentage',
    making_charge: '0',
    wastage_type: 'Percentage',
    wastage: '0',
    rate_per_gram: firstRateValue == null ? '' : String(firstRateValue),
    quantity: 1,
  };
}

export function calculateManualBillingPrice(
  product: Pick<
    ManualBillingProductDraft,
    | 'gross_weight'
    | 'stone_weight'
    | 'rate_per_gram'
    | 'making_charge_type'
    | 'making_charge'
    | 'wastage_type'
    | 'wastage'
  >,
): ManualBillingPrice {
  const grossWeight = Number(product.gross_weight) || 0;
  const stoneWeight = Number(product.stone_weight) || 0;
  const netWeight =
    Math.round(Math.max(0, grossWeight - stoneWeight) * 1000) / 1000;
  const rate = Number(product.rate_per_gram) || 0;
  const goldValue =
    Math.round((netWeight * rate + Number.EPSILON) * 100) / 100;
  const makingChargeValue = Number(product.making_charge) || 0;
  const wastageValue = Number(product.wastage) || 0;
  const makingChargeAmount =
    product.making_charge_type === 'Percentage'
      ? (Math.round(goldValue * makingChargeValue) / 100)
      : makingChargeValue;
  const wastageAmount =
    product.wastage_type === 'Percentage'
      ? (Math.round(goldValue * wastageValue) / 100)
      : wastageValue;
  const total =
    Math.round(
      (goldValue + makingChargeAmount + wastageAmount + Number.EPSILON) * 100,
    ) / 100;
  return { netWeight, goldValue, makingChargeAmount, wastageAmount, total };
}

export function buildManualBillingProduct(
  draft: ManualBillingProductDraft,
  savedNames: ManualBillingProductName[],
):
  | { product: ManualBillingProduct; error?: never }
  | { error: string; product?: never } {
  const productName = draft.product_name.trim();
  const savedName = savedNames.find(
    item =>
      item.name_english.toLocaleLowerCase() ===
      productName.toLocaleLowerCase(),
  );
  const quantity = Number(draft.quantity);
  const grossWeight = Number(draft.gross_weight);
  const stoneWeight = Number(draft.stone_weight || 0);
  const rate = Number(draft.rate_per_gram);
  const makingCharge = Number(draft.making_charge);
  const wastage = Number(draft.wastage);

  if (!productName) {
    return { error: 'Enter a product name or choose a saved name.' };
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) {
    return { error: 'Enter a valid product quantity between 1 and 10000.' };
  }
  if (!draft.metal_type || !draft.purity) {
    return { error: 'Choose a metal and purity.' };
  }
  if (
    !Number.isFinite(grossWeight) ||
    grossWeight <= 0 ||
    !Number.isFinite(stoneWeight) ||
    stoneWeight < 0 ||
    stoneWeight > grossWeight
  ) {
    return {
      error:
        'Enter valid gross and stone weights; stone weight cannot exceed gross weight.',
    };
  }
  if (!Number.isFinite(rate) || rate <= 0) {
    return { error: 'Enter a valid rate per gram.' };
  }
  if (
    !Number.isFinite(makingCharge) ||
    makingCharge < 0 ||
    (draft.making_charge_type === 'Percentage' && makingCharge > 100)
  ) {
    return { error: 'Enter a valid making charge.' };
  }
  if (
    !Number.isFinite(wastage) ||
    wastage < 0 ||
    (draft.wastage_type === 'Percentage' && wastage > 100)
  ) {
    return { error: 'Enter a valid wastage charge.' };
  }

  const estimate = calculateManualBillingPrice(draft);
  if (!Number.isFinite(estimate.total) || estimate.total <= 0) {
    return { error: 'The item estimate must be greater than zero.' };
  }
  return {
    product: {
      product_id: '',
      product_name: savedName?.name_english || productName,
      product_name_tamil: savedName?.name_tamil || '',
      category: 'Manual',
      metal_type: draft.metal_type,
      purity: draft.purity,
      gross_weight: grossWeight,
      stone_weight: stoneWeight,
      net_gold_weight: estimate.netWeight,
      making_charge_type: draft.making_charge_type,
      making_charge: makingCharge,
      making_charge_amount: estimate.makingChargeAmount,
      wastage_type: draft.wastage_type,
      wastage,
      wastage_amount: estimate.wastageAmount,
      rate_per_gram: rate,
      rate_unit: 'gram',
      quantity,
      price: estimate.total,
    },
  };
}
