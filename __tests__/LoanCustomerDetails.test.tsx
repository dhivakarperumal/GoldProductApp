import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import LoanCustomerDetails from '../src/Admin/More/LoanCustomerDetails';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue('test-token'),
  },
}));

jest.mock('react-native-pdf', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

beforeEach(() => {
  mockGet.mockReset().mockImplementation((path: string) => {
    if (path === '/loan-customers/21') {
      return Promise.resolve({
        data: {
          id: 21,
          customer_code: 'CUS-000021',
          full_name: 'Meena Kumar',
          mobile: '9876543210',
          city: 'Tirupattur',
          district: 'Tirupattur',
          state: 'Tamil Nadu',
          kyc_status: 'Verified',
          guarantor_name: 'Ravi Kumar',
          guarantor_mobile: '9123456780',
          guarantor_email: 'ravi@example.com',
          guarantor_relationship: 'Brother',
          guarantor_address: 'Tirupattur, Tamil Nadu',
        },
      });
    }
    if (path === '/loan-customers/21/documents') {
      return Promise.resolve({
        data: [
          {
            id: 8,
            document_type: 'aadhaar',
            document_side: 'front',
            file_ref: '/api/loan-customers/documents/kyc-front.jpg',
            mime_type: 'image/jpeg',
            original_name: 'kyc-front.jpg',
          },
        ],
      });
    }
    if (path === '/customers/21/loans') {
      return Promise.resolve({
        data: [
          {
            id: 12,
            loan_number: 'GL-20261126-000002',
            gold_pledge_number: 'GP-20261126-000004',
            principal_amount: '25000',
            paid_amount: '5000',
            maturity_date: '2027-10-26',
            loan_status: 'Active',
            jewellery_type: 'Gold chain',
            metal_type: 'Gold',
            gold_purity: '22K',
            gross_weight: '12',
            stone_weight: '1',
            net_gold_weight: '11',
            gold_valuation: '30000',
            gold_rate_per_gram: '6500',
            interest_type: 'Simple',
            interest_rate: '12',
            processing_fee: '250',
            payment_frequency: 'Monthly',
            loan_date: '2026-10-26',
            release_status: 'Not Released',
            notes: 'Customer requested monthly payments',
          },
        ],
      });
    }
    if (path === '/tack-orders') {
      return Promise.resolve({
        data: [
          {
            id: 31,
            order_no: 'TO-031',
            created_at: '2026-11-20T10:30:00Z',
            total_amount: '12500',
            order_status: 'Ready',
            payment_status: 'Partial',
            items: [{
              product_id: 4,
              product_name: 'Gold Ring',
              quantity: 1,
              price: '12500',
              variant_size: '18',
            }],
          },
        ],
      });
    }
    if (path === '/billings') {
      return Promise.resolve({
        data: [
          {
            id: 42,
            invoice_no: 'INV-042',
            created_at: '2026-11-21T11:00:00Z',
            total_amount: '8500',
            payment_status: 'Paid',
            products: [{
              product_id: 5,
              product_name: 'Gold Chain',
              quantity: 1,
              price: '8500',
              purity: '22K',
            }],
          },
        ],
      });
    }
    return Promise.resolve({ data: [] });
  });
});

async function selectCustomerTab(
  renderer: ReactTestRenderer.ReactTestRenderer,
  tab: string,
) {
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'customer-details-open-sections' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'customer-details-sections-drawer' }),
  ).toBeDefined();
  await act(async () => {
    renderer.root.findByProps({ testID: `customer-detail-tab-${tab}` }).props.onPress();
  });
}

test('shows a customer-details skeleton while the customer data is loading', async () => {
  mockGet.mockImplementation(() => new Promise(() => {}));

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <LoanCustomerDetails
          customerId={21}
          refreshKey={0}
          onBack={jest.fn()}
          onEdit={jest.fn()}
          onViewLoan={jest.fn()}
        />
      </CustomAlertProvider>,
    );
  });

  expect(
    renderer.root.findByProps({ testID: 'customer-details-loading-skeleton' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-details-loading-summary' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-details-loading-fields' }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ testID: 'loan-customer-details-content' }),
  ).toHaveLength(0);
});

test('loads separate customer details and exposes its edit action', async () => {
  const onEdit = jest.fn();
  const onViewLoan = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <LoanCustomerDetails
          customerId={21}
          refreshKey={0}
          onBack={jest.fn()}
          onEdit={onEdit}
          onViewLoan={onViewLoan}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledWith('/loan-customers/21');
  expect(mockGet).toHaveBeenCalledWith('/loan-customers/21/documents');
  expect(mockGet).toHaveBeenCalledWith('/customers/21/loans');
  expect(mockGet).toHaveBeenCalledWith('/tack-orders', {
    params: { customer_id: 21 },
  });
  expect(mockGet).toHaveBeenCalledWith('/billings', {
    params: { customer_id: 21 },
  });
  expect(
    renderer.root.findByProps({ testID: 'loan-customer-details-content' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-details-open-sections' }).parent,
  ).toBe(
    renderer.root.findByProps({ testID: 'loan-customer-details-content' }).parent,
  );
  expect(
    renderer.root.findByProps({
      testID: 'customer-loan-metric-total-loan-amount',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-personal-details-section' }),
  ).toBeDefined();
  expect(
    renderer.root
      .findAllByType(Text)
      .some(text => text.props.children === 'Meena Kumar'),
  ).toBe(true);
  await selectCustomerTab(renderer, 'loans');
  expect(renderer.root.findByProps({ testID: 'customer-loan-history-section' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'loan-history-card-12' })).toBeDefined();
  const loanCardText = renderer.root
    .findByProps({ testID: 'loan-history-card-12' })
    .findAllByType(Text)
    .map(text => text.props.children);
  expect(loanCardText).toContain('GL-20261126-000002');
  expect(loanCardText).toContain('Principal amount');
  expect(loanCardText).toContain('Pledge number');

  await act(async () => {
    renderer.root.findByProps({ testID: 'loan-history-expand-12' }).props.onPress();
  });
  const expandedLoanText = renderer.root
    .findByProps({ testID: 'loan-history-card-12' })
    .findAllByType(Text)
    .map(text => text.props.children);
  expect(expandedLoanText).toContain('Jewellery / Item');
  expect(expandedLoanText).toContain('Gold chain');
  expect(expandedLoanText).toContain('Interest Method');
  expect(expandedLoanText).toContain('Customer requested monthly payments');
  await act(async () => {
    renderer.root.findByProps({ testID: 'loan-history-open-12' }).props.onPress();
  });
  expect(onViewLoan).toHaveBeenCalledWith(12);

  await selectCustomerTab(renderer, 'guarantor');
  expect(renderer.root.findByProps({ testID: 'guarantor-details-section' })).toBeDefined();
  const guarantorText = renderer.root.findAllByType(Text).map(text => text.props.children);
  expect(guarantorText).toContain('Ravi Kumar');
  expect(guarantorText).toContain('9123456780');
  expect(guarantorText).toContain('ravi@example.com');
  expect(guarantorText).toContain('Tirupattur, Tamil Nadu');

  await selectCustomerTab(renderer, 'orders');
  expect(renderer.root.findByProps({ testID: 'customer-order-history-section' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'customer-order-31' })).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-order-31' })
      .findAllByType(Text)
      .some(text => text.props.children === 'Gold Ring'),
  ).toBe(true);

  await selectCustomerTab(renderer, 'billing');
  expect(renderer.root.findByProps({ testID: 'customer-billing-history-section' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'customer-billing-42' })).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'customer-billing-42' })
      .findAllByType(Text)
      .some(text => text.props.children === 'Gold Chain'),
  ).toBe(true);

  await selectCustomerTab(renderer, 'kyc');
  expect(renderer.root.findByProps({ testID: 'customer-kyc-documents-section' })).toBeDefined();
  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'loan-customer-document-8' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Close document' }),
  ).toBeDefined();

  await act(async () => {
    renderer.root
      .findByProps({ testID: 'loan-customer-details-edit' })
      .props.onPress();
  });
  expect(onEdit).toHaveBeenCalledTimes(1);
});
