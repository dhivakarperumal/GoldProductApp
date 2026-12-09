import {
  buildManualBillingProduct,
  calculateManualBillingPrice,
  emptyManualBillingProduct,
  type ManualBillingProductDraft,
} from '../src/Admin/Orders/manualBilling';

const baseDraft: ManualBillingProductDraft = {
  product_name: 'Gold Ring',
  product_name_tamil: '',
  metal_type: 'Gold',
  purity: '22K',
  gross_weight: '10',
  stone_weight: '1',
  making_charge_type: 'Percentage',
  making_charge: '10',
  wastage_type: 'Percentage',
  wastage: '2',
  rate_per_gram: '1000',
  quantity: 1,
};

test('defaults the manual entry rate and translates gold purity labels', () => {
  expect(
    emptyManualBillingProduct([
      {
        metal_type: 'Gold',
        purity: '916',
        rate_per_unit: 6200,
      },
    ]),
  ).toMatchObject({
    metal_type: 'Gold',
    purity: '22K',
    rate_per_gram: '6200',
    stone_weight: '0',
  });
});

test('calculates net gold value, percentage charges, and the unit price', () => {
  expect(calculateManualBillingPrice(baseDraft)).toEqual({
    netWeight: 9,
    goldValue: 9000,
    makingChargeAmount: 900,
    wastageAmount: 180,
    total: 10080,
  });
});

test('adds fixed making and wastage amounts to the gold value', () => {
  expect(
    calculateManualBillingPrice({
      ...baseDraft,
      making_charge_type: 'Fixed Amount',
      making_charge: '250',
      wastage_type: 'Fixed Amount',
      wastage: '75',
    }),
  ).toEqual({
    netWeight: 9,
    goldValue: 9000,
    makingChargeAmount: 250,
    wastageAmount: 75,
    total: 9325,
  });
});

test('builds a manual product with the saved Tamil translation', () => {
  const result = buildManualBillingProduct(baseDraft, [
    { name_english: 'Gold Ring', name_tamil: 'தங்க மோதிரம்' },
  ]);
  expect(result).toMatchObject({
    product: {
      product_id: '',
      product_name: 'Gold Ring',
      product_name_tamil: 'தங்க மோதிரம்',
      category: 'Manual',
      net_gold_weight: 9,
      making_charge_amount: 900,
      wastage_amount: 180,
      price: 10080,
      quantity: 1,
    },
  });
});

test.each([
  {
    draft: { ...baseDraft, gross_weight: '0' },
    error:
      'Enter valid gross and stone weights; stone weight cannot exceed gross weight.',
  },
  {
    draft: { ...baseDraft, stone_weight: '11' },
    error:
      'Enter valid gross and stone weights; stone weight cannot exceed gross weight.',
  },
  {
    draft: { ...baseDraft, quantity: 10001 },
    error: 'Enter a valid product quantity between 1 and 10000.',
  },
  {
    draft: { ...baseDraft, making_charge: '101' },
    error: 'Enter a valid making charge.',
  },
])('rejects invalid manual product details', ({ draft, error }) => {
  expect(buildManualBillingProduct(draft, [])).toEqual({ error });
});
