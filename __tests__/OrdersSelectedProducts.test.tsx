import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import OrdersManagement from '../src/Admin/Orders/OrdersManagement';
import { CustomDropdown } from '../src/Admin/Loans/FormControls';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

jest.mock('react-native-blob-util', () => ({
  fs: {},
  open: jest.fn(),
}));

jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: jest.fn() },
}));

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: jest.fn(),
}));

test('edits take-order net weight in the selected products sheet and keeps its footer above the safe area', async () => {
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/products/mine'
        ? {
            data: {
              products: [
                {
                  id: 14,
                  name: 'Necklace',
                  product_code: 'GO-14',
                  category: 'Necklace',
                  metal_type: 'Gold',
                  purity: '22K',
                  net_weight: '20',
                  status: 'Active',
                },
              ],
              pagination: { totalPages: 1 },
            },
          }
        : { data: [] },
    ),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement requestedSection="orders" />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'tack-new-button' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Add Necklace to take order' })
      .props.onPress();
  });
  const takeOrderProductActions = renderer.root.findByProps({
    testID: 'take-order-product-actions',
  });
  expect(takeOrderProductActions.props.className).toContain('flex-row');
  for (const testID of [
    'take-order-view-selected-products',
    'take-order-next-button',
  ]) {
    expect(takeOrderProductActions.findByProps({ testID })).toBeDefined();
  }
  expect(
    renderer.root.findByProps({ testID: 'take-order-form-action-footer' }).props
      .style,
  ).toEqual({ paddingBottom: 12 });
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'take-order-view-selected-products' })
      .props.onPress();
  });

  const weightInput = renderer.root.findByProps({
    accessibilityLabel: 'Net weight in selected products for Necklace',
  });
  expect(weightInput.props.value).toBe('20');
  expect(
    renderer.root.findByProps({ testID: 'selected-products-modal-header' })
      .props.className,
  ).toContain('bg-[#07564B]');
  expect(
    renderer.root.findByProps({ testID: 'selected-products-modal-footer' })
      .props.style,
  ).toEqual({ paddingBottom: 24 });
  expect(
    renderer.root.findByProps({
      testID: 'take-order-selected-products-next',
    }),
  ).toBeDefined();

  await act(async () => {
    weightInput.props.onChangeText('25.5');
  });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Net weight for Necklace' })
      .props.value,
  ).toBe('25.5');
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'take-order-selected-products-next' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'take-order-customer-details' }),
  ).toBeDefined();
}, 15000);

test('opens the billing record requested from an admin report', async () => {
  const onRequestedBillHandled = jest.fn();
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/billings'
        ? {
            data: [{
              id: 42,
              invoice_no: 'INV-042',
              customers: [{ name: 'Anitha', phone: '9876543210' }],
              products: [],
              exchanges: [],
              payment_type: 'FULL_PAYMENT',
              sub_total: 25000,
              discount_amount: 0,
              gst_amount: 0,
              gst_rate: 0,
              tax_mode: 'Tax Exclusive',
              total_amount: 25000,
              paid_amount: 25000,
              balance_due: 0,
              payment_count: 1,
            }],
          }
        : { data: [] },
    ),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement
          requestedSection="billing"
          requestedBillId={42}
          onRequestedBillHandled={onRequestedBillHandled}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(renderer.root.findByProps({ testID: 'bill-details-sheet' })).toBeDefined();
  expect(
    renderer.root.findAllByType(Text).some(node => node.props.children === 'INV-042'),
  ).toBe(true);
  expect(onRequestedBillHandled).toHaveBeenCalledTimes(1);
  await act(async () => {
    renderer.unmount();
  });
}, 15000);

test('opens a new bill from the Orders Billing shortcut and keeps Next Details', async () => {
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/products/mine'
        ? {
            data: {
              products: [
                {
                  id: 14,
                  name: 'Necklace',
                  product_code: 'GO-14',
                  category: 'Necklace',
                  metal_type: 'Gold',
                  purity: '22K',
                  net_weight: '20',
                  status: 'Active',
                },
              ],
              pagination: { totalPages: 1 },
            },
          }
        : { data: [] },
    ),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const onFormVisibilityChange = jest.fn();

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement
          requestedSection="billing"
          sectionRequestKey={1}
          onFormVisibilityChange={onFormVisibilityChange}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(renderer.root.findByProps({ testID: 'create-bill-screen' })).toBeDefined();
  expect(onFormVisibilityChange).toHaveBeenCalledWith(true);
  expect(renderer.root.findByProps({ testID: 'billing-next-button' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'billing-product-14' })).toBeDefined();

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Add Necklace to bill' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'billing-next-button' }).props.disabled,
  ).toBe(false);
  const billingProductActions = renderer.root.findByProps({
    testID: 'billing-product-actions',
  });
  expect(billingProductActions.props.className).toContain('flex-row');
  expect(
    renderer.root.findByProps({ testID: 'billing-form-action-footer' }).props
      .style,
  ).toEqual({ paddingBottom: 12 });
  for (const testID of [
    'billing-view-selected-products',
    'billing-next-button',
  ]) {
    expect(billingProductActions.findByProps({ testID })).toBeDefined();
  }
  expect(
    renderer.root
      .findByProps({ testID: 'billing-form-scroll' })
      .findByProps({ testID: 'billing-view-cards' }),
  ).toBeDefined();
  const billingProgressActions = renderer.root.findByProps({
    testID: 'billing-progress-actions',
  });
  expect(
    billingProgressActions.findByProps({ testID: 'billing-step-progress' }),
  ).toBeDefined();
  expect(
    billingProgressActions.findByProps({ testID: 'billing-view-cards' }),
  ).toBeDefined();
  expect(
    billingProductActions.findAllByProps({ testID: 'billing-view-cards' }),
  ).toHaveLength(0);
  await act(async () => {
    renderer.root.findByProps({ testID: 'billing-next-button' }).props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'billing-customer-details' }),
  ).toBeDefined();
});

test('opens the billing cards list from the bill product selection screen', async () => {
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/products/mine'
        ? {
            data: {
              products: [],
              pagination: { totalPages: 1 },
            },
          }
        : { data: [] },
    ),
  );
  const onFormVisibilityChange = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement
          requestedSection="billing"
          sectionRequestKey={1}
          onFormVisibilityChange={onFormVisibilityChange}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(
    renderer.root.findByProps({ testID: 'billing-view-cards' }),
  ).toBeDefined();
  await act(async () => {
    renderer.root.findByProps({ testID: 'billing-view-cards' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(renderer.root.findAllByProps({ testID: 'create-bill-screen' })).toHaveLength(0);
  expect(renderer.root.findByProps({ testID: 'billing-new-button' })).toBeDefined();
  expect(onFormVisibilityChange).toHaveBeenLastCalledWith(false);
});

test('adds and saves a manual billing product with calculated charges and saved Tamil name', async () => {
  const savedProduct = {
    product_name: 'Gold Ring',
    product_name_tamil: 'தங்க மோதிரம்',
    category: 'Manual',
    metal_type: 'Gold',
    purity: '22K',
    gross_weight: 10,
    stone_weight: 1,
    net_gold_weight: 9,
    making_charge_type: 'Percentage',
    making_charge: 10,
    making_charge_amount: 5580,
    wastage_type: 'Percentage',
    wastage: 2,
    wastage_amount: 1116,
    rate_per_gram: 6200,
    rate_unit: 'gram',
    quantity: 1,
    price: 62496,
  };
  mockGet.mockImplementation((path: string) => {
    if (path === '/product-names') {
      return Promise.resolve({
        data: [{
          id: 5,
          name_english: 'Gold Ring',
          name_tamil: 'தங்க மோதிரம்',
          status: 'Active',
        }],
      });
    }
    if (path === '/gold-rates/current') {
      return Promise.resolve({
        data: {
          rates: [{
            metal_type: 'Gold',
            purity: '916',
            rate_per_unit: 6200,
            rate_unit: 'gram',
          }],
        },
      });
    }
    if (path === '/products/mine') {
      return Promise.resolve({
        data: { products: [], pagination: { totalPages: 1 } },
      });
    }
    return Promise.resolve({ data: [] });
  });
  mockPost.mockImplementation((_path: string, payload: { customers: unknown[]; products: unknown[] }) =>
    Promise.resolve({
      data: {
        id: 99,
        invoice_no: 'INV-099',
        customers: payload.customers,
        products: payload.products,
        exchanges: [],
        payment_type: 'FULL_PAYMENT',
        sub_total: 62496,
        discount_amount: 0,
        gst_amount: 0,
        gst_rate: 0,
        tax_mode: 'Tax Exclusive',
        total_amount: 62496,
        paid_amount: 0,
        balance_due: 62496,
      },
    }),
  );

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement requestedSection="billing" sectionRequestKey={1} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'billing-product-mode-manual' })
      .props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Rate per gram (₹)' })
      .props.value,
  ).toBe('');
  const manualDropdowns = renderer.root.findAllByType(CustomDropdown);
  const metalDropdown = manualDropdowns.find(
    dropdown => dropdown.props.label === 'Metal',
  );
  const purityDropdown = manualDropdowns.find(
    dropdown => dropdown.props.label === 'Purity',
  );
  expect(metalDropdown).toBeDefined();
  expect(purityDropdown).toBeDefined();
  await act(async () => {
    metalDropdown?.props.onSelect('Gold');
    purityDropdown?.props.onSelect('22K');
  });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Rate per gram (₹)' })
      .props.value,
  ).toBe('');

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Product name' })
      .props.onChangeText('Gold Ring');
    renderer.root
      .findByProps({ accessibilityLabel: 'Gross weight (g)' })
      .props.onChangeText('10');
    renderer.root
      .findByProps({ accessibilityLabel: 'Stone weight (g)' })
      .props.onChangeText('1');
    renderer.root
      .findByProps({ accessibilityLabel: 'Making charge (%)' })
      .props.onChangeText('10');
    renderer.root
      .findByProps({ accessibilityLabel: 'Wastage (%)' })
      .props.onChangeText('2');
    renderer.root
      .findByProps({ accessibilityLabel: 'Rate per gram (₹)' })
      .props.onChangeText('6200');
  });

  await act(async () => {
    renderer.root
      .findByProps({ testID: 'billing-add-manual-product' })
      .props.onPress();
  });
  expect(
    renderer.root.findAllByType(Text).some(node =>
      node.props.children === 'தங்க மோதிரம்',
    ),
  ).toBe(true);

  await act(async () => {
    renderer.root.findByProps({ testID: 'billing-next-button' }).props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'billing-save-button' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockPost).toHaveBeenCalledWith('/billings', expect.objectContaining({
    products: [savedProduct],
  }));
  act(() => renderer.unmount());
}, 15000);

test('shows a green bill details header and keeps actions above the safe area', async () => {
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/billings'
        ? {
            data: [{
              id: 8,
              invoice_no: 'BILL-008',
              customers: [{ name: 'Customer', phone: '9876543210' }],
              products: [{ product_name: 'Anklets', quantity: 1, price: 39520 }],
              exchanges: [],
              payment_type: 'FULL_PAYMENT',
              sub_total: 39520,
              discount_amount: 0,
              gst_amount: 0,
              gst_rate: 0,
              tax_mode: 'Tax Exclusive',
              total_amount: 39520,
              paid_amount: 25000,
              balance_due: 14520,
              payment_count: 1,
            }],
          }
        : { data: [] },
    ),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement requestedSection="billing" />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'view-bill-8' }).props.onPress();
  });

  expect(
    renderer.root.findByProps({ testID: 'bill-details-header' }).props.className,
  ).toContain('bg-[#07564B]');
  expect(
    renderer.root.findByProps({ testID: 'bill-details-action-footer' }).props
      .style,
  ).toEqual({ paddingBottom: 24 });
  act(() => renderer.unmount());
});

test(
  'opens pinned filter sheets on billing and take-order lists',
  async () => {
    mockGet.mockResolvedValue({ data: [] });
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <OrdersManagement requestedSection="billing" />
        </CustomAlertProvider>,
      );
      await new Promise<void>(resolve => setImmediate(resolve));
    });
    expect(
      renderer.root.findByProps({ testID: 'billing-page-heading' }),
    ).toBeDefined();
    act(() => {
      renderer.root
        .findByProps({ testID: 'billing-filter-button' })
        .props.onPress();
    });
    expect(
      renderer.root.findAll(node => node.props.visible === true).length,
    ).toBeGreaterThan(0);
    expect(
      renderer.root.findByProps({ testID: 'filter-sheet-actions' }).props.style,
    ).toEqual({ paddingBottom: 24 });
    act(() => renderer.unmount());

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <OrdersManagement requestedSection="orders" />
        </CustomAlertProvider>,
      );
      await new Promise<void>(resolve => setImmediate(resolve));
    });
    expect(
      renderer.root.findByProps({ testID: 'take-orders-page-heading' }),
    ).toBeDefined();
    act(() => {
      renderer.root
        .findByProps({ testID: 'take-orders-filter-button' })
        .props.onPress();
    });
    expect(
      renderer.root.findAll(node => node.props.visible === true).length,
    ).toBeGreaterThan(0);
    expect(
      renderer.root.findByProps({ testID: 'filter-sheet-actions' }).props.style,
    ).toEqual({ paddingBottom: 24 });
  },
  15000,
);

test(
  'shows a print action for take orders',
  async () => {
    mockGet.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/tack-orders'
          ? {
              data: [{
                id: 21,
                order_no: 'TO-021',
                order_status: 'Ready',
                payment_status: 'PARTIAL',
                customer: { name: 'Customer', phone: '9876543210' },
                items: [{
                  product_id: 14,
                  product_name: 'Necklace',
                  quantity: 1,
                  price: 25000,
                }],
                sub_total: 25000,
                gst_included: false,
                gst_rate: 0,
                gst_amount: 0,
                discount_type: 'Percent',
                discount_value: 0,
                discount_amount: 0,
                total_amount: 25000,
                advance_amount: 5000,
                balance_due: 20000,
              }],
            }
          : { data: [] },
      ),
    );
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <OrdersManagement requestedSection="orders" />
        </CustomAlertProvider>,
      );
      await new Promise<void>(resolve => setImmediate(resolve));
    });

    expect(
      renderer.root.findByProps({ testID: 'print-take-order-21' }).props
        .accessibilityLabel,
    ).toBe('Print take order TO-021');
    const printStatusRow = renderer.root.findByProps({
      testID: 'take-order-print-status-row-21',
    });
    expect(printStatusRow.props.className).toContain('flex-row');
    expect(
      printStatusRow.findByProps({ accessibilityLabel: 'Update order status' }),
    ).toBeDefined();
  },
  15000,
);

test(
  'shows the green payment sheet header and safe-area-aware keyboard form',
  async () => {
    mockGet.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/billings'
          ? {
              data: [{
                id: 8,
                invoice_no: 'INV-008',
                customers: [{ name: 'Customer', phone: '9876543210' }],
                products: [],
                exchanges: [],
                payment_type: 'FULL_PAYMENT',
                sub_total: 100,
                discount_amount: 0,
                gst_amount: 0,
                gst_rate: 0,
                tax_mode: 'Tax Exclusive',
                total_amount: 100,
                paid_amount: 40,
                balance_due: 60,
                payment_status: 'PARTIAL',
                payment_count: 1,
                created_at: '2026-11-30T10:00:00.000Z',
              }],
            }
          : { data: [] },
      ),
    );
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <OrdersManagement requestedSection="billing" />
        </CustomAlertProvider>,
      );
      await new Promise<void>(resolve => setImmediate(resolve));
    });

    act(() => {
      renderer.root.findByProps({ testID: 'collect-bill-8' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'bill-payment-modal-header' })
        .props.className,
    ).toContain('bg-[#07564B]');
    expect(
      renderer.root.findByProps({ testID: 'bill-payment-keyboard-avoiding-view' })
        .props.behavior,
    ).toBeDefined();
    expect(
      renderer.root.findByProps({ testID: 'bill-payment-form-scroll' }).props,
    ).toEqual(
      expect.objectContaining({
        automaticallyAdjustKeyboardInsets: true,
        keyboardShouldPersistTaps: 'handled',
      }),
    );
    expect(
      renderer.root.findByProps({ testID: 'bill-payment-modal-footer' }).props
        .style,
    ).toEqual({ paddingBottom: 24 });
  },
  15000,
);

test('renders Billing with a Back to More header when opened from More', async () => {
  mockGet.mockResolvedValue({ data: [] });
  const onBack = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement requestedSection="billing" onBack={onBack} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  const backButton = renderer.root.findByProps({
    accessibilityLabel: 'Back to More',
  });
  expect(backButton).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'billing-new-button' }),
  ).toBeDefined();

  act(() => {
    backButton.props.onPress();
  });
  expect(onBack).toHaveBeenCalledTimes(1);

  act(() => renderer.unmount());
});

test('shows Next Details in the billing Selected products modal and navigates to customer details', async () => {
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === '/products/mine'
        ? {
            data: {
              products: [
                {
                  id: 14,
                  name: 'Necklace',
                  product_code: 'GO-14',
                  category: 'Necklace',
                  metal_type: 'Gold',
                  purity: '22K',
                  net_weight: '20',
                  status: 'Active',
                },
              ],
              pagination: { totalPages: 1 },
            },
          }
        : { data: [] },
    ),
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <OrdersManagement requestedSection="billing" sectionRequestKey={1} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Add Necklace to bill' })
      .props.onPress();
  });
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'billing-view-selected-products' })
      .props.onPress();
  });

  const nextDetailsButton = renderer.root.findByProps({
    testID: 'billing-selected-products-next',
  });
  expect(nextDetailsButton.props.disabled).toBe(false);

  await act(async () => {
    nextDetailsButton.props.onPress();
  });

  expect(
    renderer.root.findByProps({ testID: 'billing-customer-details' }),
  ).toBeDefined();

  act(() => renderer.unmount());
});
