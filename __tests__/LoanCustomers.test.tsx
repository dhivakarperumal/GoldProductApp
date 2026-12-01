import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import LoanCustomers from '../src/Admin/More/LoanCustomers';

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

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

test('shows saved customers from the loan-customer API and supports searching', async () => {
  mockGet.mockResolvedValue({
    data: [
      {
        id: 21,
        customer_code: 'CUS-000021',
        full_name: 'Meena Kumar',
        mobile: '9876543210',
        email: null,
        city: 'Tirupattur',
        district: 'Tirupattur',
        state: 'Tamil Nadu',
        kyc_status: 'Verified',
      },
      {
        id: 22,
        customer_code: 'CUS-000022',
        full_name: 'Ravi Kumar',
        mobile: '9876543211',
        district: 'Vellore',
        kyc_status: 'Pending',
      },
    ],
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <LoanCustomers onBack={jest.fn()} />,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledWith('/loan-customers');
  expect(renderer.root.findByProps({ testID: 'loan-customer-21' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'loan-customer-22' })).toBeDefined();
  const renderedText = renderer.root
    .findAllByType(Text)
    .map(text => text.props.children);
  expect(renderedText).toContain('Total Customers');
  expect(renderedText).toContain('KYC Verified');
  expect(renderedText).not.toContain('Customer directory');

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Search added customers' })
      .props.onChangeText('Meena');
  });

  expect(renderer.root.findByProps({ testID: 'loan-customer-21' })).toBeDefined();
  expect(renderer.root.findAllByProps({ testID: 'loan-customer-22' })).toHaveLength(0);

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Clear search' })
      .props.onPress();
  });
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'loan-customers-filter-button' })
      .props.onPress();
  });
  const verifiedChip = renderer.root.findByProps({
    testID: 'filter-chip-verified',
  });
  await act(async () => {
    verifiedChip.props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Apply filters' }).props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'loan-customer-21' })).toBeDefined();
  expect(renderer.root.findAllByProps({ testID: 'loan-customer-22' })).toHaveLength(0);
}, 15000);
