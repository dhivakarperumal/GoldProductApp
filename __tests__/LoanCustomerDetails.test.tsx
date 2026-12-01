import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import LoanCustomerDetails from '../src/Admin/More/LoanCustomerDetails';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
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
      return Promise.resolve({ data: [] });
    }
    return Promise.resolve({ data: [] });
  });
});

test('loads separate customer details and exposes its edit action', async () => {
  const onEdit = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <LoanCustomerDetails
        customerId={21}
        refreshKey={0}
        onBack={jest.fn()}
        onEdit={onEdit}
      />,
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

  await act(async () => {
    renderer.root
      .findByProps({ testID: 'loan-customer-details-edit' })
      .props.onPress();
  });
  expect(onEdit).toHaveBeenCalledTimes(1);
});
