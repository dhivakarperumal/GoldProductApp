import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import UserManagement from '../src/Admin/More/UserManagement';

const mockGet = jest.fn();
jest.setTimeout(20000);

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

test('aggregates customer records from all sources and opens their details', async () => {
  mockGet.mockImplementation(async (path: string) => {
    if (path === '/auth/users') {
      return { data: [{ id: 1, name: 'Asha Kumar', phone: '9876543210', email: 'asha@example.com' }] };
    }
    if (path === '/loan-customers') {
      return { data: [{ id: 12, full_name: 'Asha Kumar', mobile: '9876543210', customer_code: 'CUS-12', kyc_status: 'Verified' }] };
    }
    if (path === '/customers/12/loans') {
      return { data: [{ id: 120, loan_number: 'LN-012', loan_status: 'Active', principal_amount: 10000, amount_paid: 1000, outstanding_principal: 9000, maturity_date: '2099-12-01' }] };
    }
    if (path === '/tack-orders') {
      return { data: [{ id: 4, order_no: 'TO-004', customer: { name: 'Asha Kumar', phone: '9876543210' }, order_status: 'Order Placed', total_amount: 1200, advance_amount: 200, created_at: '2026-12-01T10:00:00Z' }] };
    }
    if (path === '/billings') {
      return { data: [{ id: 9, invoice_no: 'INV-009', customers: '[{"name":"Asha Kumar","phone":"9876543210"}]', total_amount: 500, paid_amount: 500, created_at: '2026-12-02T10:00:00Z' }] };
    }
    throw new Error(`Unexpected request: ${path}`);
  });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<UserManagement onBack={jest.fn()} />);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(mockGet).toHaveBeenCalledTimes(4);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Asha Kumar')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Customer directory')).toBe(false);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'All Customers')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Filtered Results')).toBe(true);

  act(() => {
    renderer.root.findByProps({ testID: 'admin-user-management-filter-button' }).props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'admin-user-management-filter-sheet' })).toBeDefined();
  act(() => {
    renderer.root.findByProps({ testID: 'filter-chip-users' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Registered Users')).toBe(true);

  const viewButton = renderer.root.findAllByProps({
    accessibilityLabel: 'View details for Asha Kumar',
  })[0];
  expect(viewButton).toBeDefined();
  act(() => {
    viewButton?.props.onPress();
  });

  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Customer Details')).toBe(true);
  expect(renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-overview' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-loans' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-orders' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-bills' })).toBeDefined();

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-orders' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Order Summary')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Order Value')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === '₹1,200')).toBe(true);

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-bills' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Billing Summary')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Total Billed')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === '₹500')).toBe(true);

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-loans' }).props.onPress();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(mockGet).toHaveBeenCalledWith('/customers/12/loans');
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'LN-012')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Pending Amount')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === '₹1,000')).toBe(true);

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-user-management-detail-tab-overview' }).props.onPress();
  });
  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Open Take Order, 1 records' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Order Summary')).toBe(true);
});

test('shows a customer-directory skeleton instead of a spinner while loading', () => {
  mockGet.mockImplementation(() => new Promise(() => {}));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<UserManagement onBack={jest.fn()} />);
  });

  expect(renderer.root.findByProps({ testID: 'user-management-loading-skeleton' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'user-management-loading-metrics' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'user-management-loading-search' })).toBeDefined();
  act(() => renderer.unmount());
});
