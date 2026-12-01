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
            maturity_date: '2027-10-26',
            loan_status: 'Active',
          },
        ],
      });
    }
    return Promise.resolve({ data: [] });
  });
});

test('loads separate customer details and exposes its edit action', async () => {
  const onEdit = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <LoanCustomerDetails
          customerId={21}
          refreshKey={0}
          onBack={jest.fn()}
          onEdit={onEdit}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledWith('/loan-customers/21');
  expect(mockGet).toHaveBeenCalledWith('/loan-customers/21/documents');
  expect(mockGet).toHaveBeenCalledWith('/customers/21/loans');
  expect(
    renderer.root.findByProps({ testID: 'loan-customer-details-content' }),
  ).toBeDefined();
  expect(
    renderer.root
      .findAllByType(Text)
      .some(text => text.props.children === 'Meena Kumar'),
  ).toBe(true);
  expect(
    renderer.root.findByProps({ testID: 'loan-history-card-12' }),
  ).toBeDefined();
  const loanCardText = renderer.root
    .findByProps({ testID: 'loan-history-card-12' })
    .findAllByType(Text)
    .map(text => text.props.children);
  expect(loanCardText).toContain('GL-20261126-000002');
  expect(loanCardText).toContain('Principal amount');
  expect(loanCardText).toContain('Pledge number');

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
