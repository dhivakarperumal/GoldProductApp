import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import CreateLoan from '../src/Admin/Loans/CreateLoan';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

beforeEach(() => {
  mockGet.mockReset().mockImplementation((path: string) => {
    if (path === '/customers') {
      return Promise.resolve({
        data: [
          {
            id: 4,
            customer_code: 'CUS-000004',
            full_name: 'Asha Kumar',
            mobile: '9876543210',
          },
        ],
      });
    }
    if (path === '/loans/interest-types') {
      return Promise.resolve({ data: [{ type_key: 'simple', enabled: true }] });
    }
    if (path === '/gold-rates/current') {
      return Promise.resolve({ data: { rates: [] } });
    }
    if (path === '/funds/summary') {
      return Promise.resolve({ data: { current_balance: 100000 } });
    }
    if (path === '/customers/4/loans') {
      return Promise.resolve({
        data: [
          {
            id: 12,
            loan_number: 'GL-20261201-000003',
            loan_status: 'Active',
          },
        ],
      });
    }
    return Promise.resolve({ data: null });
  });
});

test('asks before selecting a customer with an active loan', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CreateLoan onBack={jest.fn()} onCreated={jest.fn()} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  const chooseCustomer = async () => {
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Select Customer' }).props.onPress();
    });
    const option = renderer.root
      .findAllByType(Text)
      .find(node => node.props.children === 'CUS-000004 · Asha Kumar · 9876543210');
    expect(option).toBeDefined();
    let optionPressable = option;
    while (optionPressable && typeof optionPressable.props.onPress !== 'function') {
      optionPressable = optionPressable.parent || undefined;
    }
    expect(optionPressable).toBeDefined();
    await act(async () => {
      optionPressable?.props.onPress();
      await new Promise<void>(resolve => setImmediate(resolve));
    });
  };

  await chooseCustomer();
  expect(renderer.root.findByProps({ testID: 'existing-loan-confirmation' })).toBeDefined();
  expect(
    renderer.root.findAllByType(Text).some(
      node => node.props.children === 'GL-20261201-000003',
    ),
  ).toBe(true);

  await act(async () => {
    renderer.root.findByProps({ testID: 'existing-loan-cancel' }).props.onPress();
  });
  expect(renderer.root.findAllByProps({ testID: 'existing-loan-confirmation' })).toHaveLength(0);
  expect(renderer.root.findAllByProps({ testID: 'selected-customer-card' })).toHaveLength(0);

  await chooseCustomer();
  await act(async () => {
    renderer.root.findByProps({ testID: 'existing-loan-continue' }).props.onPress();
  });
  expect(renderer.root.findAllByProps({ testID: 'existing-loan-confirmation' })).toHaveLength(0);
  expect(renderer.root.findByProps({ testID: 'selected-customer-card' })).toBeDefined();
  expect(mockGet).toHaveBeenCalledWith('/customers/4/loans');

  act(() => renderer.unmount());
});
