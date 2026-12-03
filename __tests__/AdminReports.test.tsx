import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AdminReports from '../src/Admin/More/AdminReports';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {
    open: jest.fn(),
    shareSingle: jest.fn(),
  },
  Social: { Whatsapp: 'whatsapp' },
}));

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: jest.fn(),
}));

jest.mock('react-native-blob-util', () => ({
  fs: { exists: jest.fn() },
}));

jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => {
    const ReactModule = require('react');
    const { View } = require('react-native');
    return ReactModule.createElement(View, null, children);
  },
  SafeAreaView: ({ children }: { children: React.ReactNode }) => {
    const ReactModule = require('react');
    const { View } = require('react-native');
    return ReactModule.createElement(View, null, children);
  },
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View, Circle: View };
});

const loanReport = {
  type: 'all',
  title: 'All Loans',
  shopName: 'Sri Gold Shop',
  rows: [{
    id: 21,
    loan_number: 'LN-021',
    customer_name: 'Anitha',
    customer_mobile: '9876543210',
    shop_name: 'Sri Gold Shop',
    loan_date: '2026-01-05',
    principal_amount: 25000,
    loan_status: 'Active',
    report_status: 'Active',
  }],
  summary: {
    total_loans: 1,
    total_loan_amount: 25000,
    total_paid_amount: 5000,
    total_outstanding_amount: 20000,
  },
  pagination: { page: 1, pageSize: 25, totalRecords: 26, totalPages: 2 },
};

beforeEach(() => {
  mockGet.mockReset().mockImplementation((_path: string, options: { params: { type: string } }) =>
    Promise.resolve({
      data: { ...loanReport, type: options.params.type },
    }),
  );
});

async function renderReports(props: Partial<React.ComponentProps<typeof AdminReports>> = {}) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <AdminReports onBack={jest.fn()} {...props} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  return renderer;
}

test('loads paginated web reports and opens a loan row', async () => {
  const onViewLoan = jest.fn();
  const renderer = await renderReports({ onViewLoan });
  expect(mockGet).toHaveBeenCalledWith(
    '/reports',
    expect.objectContaining({
      params: expect.objectContaining({
        type: 'all',
        page: 1,
        pageSize: 25,
      }),
    }),
  );
  expect(renderer.root.findByProps({ testID: 'admin-report-tab-all' })).toBeTruthy();

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-row-21' }).props.onPress();
  });
  expect(onViewLoan).toHaveBeenCalledWith(21);
  await act(async () => {
    renderer.unmount();
  });
});

test('changes report types and pages through the report API', async () => {
  const onViewBilling = jest.fn();
  const renderer = await renderReports({ onViewBilling });

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-tab-billing' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/reports',
    expect.objectContaining({
      params: expect.objectContaining({ type: 'billing', page: 1, pageSize: 25 }),
    }),
  );

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Next report page' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/reports',
    expect.objectContaining({
      params: expect.objectContaining({ type: 'billing', page: 2, pageSize: 25 }),
    }),
  );

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-row-21' }).props.onPress();
  });
  expect(onViewBilling).toHaveBeenCalledWith(21);
  await act(async () => {
    renderer.unmount();
  });
});
