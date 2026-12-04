import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ActivityIndicator } from 'react-native';
import AdminReports from '../src/Admin/More/AdminReports';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();
const mockSaveDocuments = jest.fn();
const mockGeneratePDF = jest.fn();
const mockFileExists = jest.fn();
const mockWriteFile = jest.fn();
const mockShareOpen = jest.fn();
const mockPrint = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {
    open: (...args: unknown[]) => mockShareOpen(...args),
    shareSingle: jest.fn(),
  },
  Social: { Whatsapp: 'whatsapp' },
}));

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: (...args: unknown[]) => mockGeneratePDF(...args),
}));

jest.mock('react-native-blob-util', () => ({
  fs: {
    exists: (...args: unknown[]) => mockFileExists(...args),
    writeFile: (...args: unknown[]) => mockWriteFile(...args),
    dirs: { CacheDir: '/cache' },
  },
}));

jest.mock('@react-native-documents/picker', () => ({
  saveDocuments: (...args: unknown[]) => mockSaveDocuments(...args),
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error,
}));

jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: (...args: unknown[]) => mockPrint(...args) },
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
  return {
    __esModule: true,
    default: View,
    Circle: View,
    Defs: View,
    LinearGradient: View,
    Path: View,
    RadialGradient: View,
    Rect: View,
    Stop: View,
  };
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
  mockGeneratePDF.mockReset().mockResolvedValue({ filePath: '/cache/report.pdf' });
  mockFileExists.mockReset().mockResolvedValue(true);
  mockWriteFile.mockReset().mockResolvedValue(undefined);
  mockSaveDocuments.mockReset().mockResolvedValue([{
    uri: 'content://saved/report',
    name: 'saved-report',
    error: null,
  }]);
  mockShareOpen.mockReset().mockResolvedValue({ success: true });
  mockPrint.mockReset().mockResolvedValue(undefined);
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
  expect(
    renderer.root.findByProps({ testID: 'admin-report-financial-overview' }),
  ).toBeTruthy();
  expect(
    renderer.root.findByProps({ testID: 'admin-report-status-distribution' }),
  ).toBeTruthy();
  expect(renderer.root.findByProps({ testID: 'admin-report-row-21' })).toBeTruthy();
  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-types-button' }).props.onPress();
  });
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
    renderer.root.findByProps({ testID: 'admin-report-types-button' }).props.onPress();
  });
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

test('selects report types from the side drawer', async () => {
  const renderer = await renderReports();
  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-types-button' }).props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'admin-report-type-drawer' })).toBeTruthy();

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-tab-billing' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/reports',
    expect.objectContaining({
      params: expect.objectContaining({ type: 'billing', page: 1 }),
    }),
  );
  expect(
    renderer.root.findByProps({ testID: 'admin-report-types-button' }).props
      .accessibilityLabel,
  ).toBe('Choose report type, Billing Reports selected');

  await act(async () => {
    renderer.unmount();
  });
});

test('stages report filters in a Products-style sheet and applies them', async () => {
  const renderer = await renderReports();
  expect(renderer.root.findByProps({ testID: 'admin-report-search' }).props.placeholder)
    .toBe('Search customer, mobile or ID');

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-filter-button' }).props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'admin-report-filters-sheet' })).toBeTruthy();

  await act(async () => {
    renderer.root.findByProps({
      testID: 'admin-report-filter-option-status-Active',
    }).props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-apply-filters' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/reports',
    expect.objectContaining({
      params: expect.objectContaining({ status: 'Active', page: 1 }),
    }),
  );
  expect(
    renderer.root.findByProps({ testID: 'admin-report-filter-button' })
      .props.accessibilityLabel,
  ).toBe('Open report filters, 1 active');

  await act(async () => {
    renderer.unmount();
  });
});

test('shares the full PDF with every report type and all record pages', async () => {
  const renderer = await renderReports();
  await act(async () => {
    renderer.root.findByProps({
      accessibilityLabel: 'Open report sharing options',
    }).props.onPress();
  });
  mockGet.mockClear();

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-share-all-pdf' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledTimes(14);
  expect(mockGeneratePDF).toHaveBeenCalledTimes(1);
  const generatedHtml = mockGeneratePDF.mock.calls[0][0].html as string;
  expect(generatedHtml).toContain('<h2>All Loans</h2>');
  expect(generatedHtml).toContain('<h2>Billing Reports</h2>');
  expect(generatedHtml).toContain('<h2>Dealer Reports</h2>');
  expect(mockShareOpen).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'All Reports PDF',
      message: expect.stringContaining('Dealer Reports\nTotal Dealers:'),
      url: 'file:///cache/report.pdf',
      type: 'application/pdf',
    }),
  );

  await act(async () => {
    renderer.unmount();
  });
});

test('copies a summary for every report type instead of only the selected tab', async () => {
  const renderer = await renderReports();
  await act(async () => {
    renderer.root.findByProps({
      accessibilityLabel: 'Open report sharing options',
    }).props.onPress();
  });
  mockGet.mockClear();

  await act(async () => {
    renderer.root.findByProps({ testID: 'admin-report-copy-summary' }).props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledTimes(14);
  expect(mockShareOpen).toHaveBeenCalledWith(
    expect.objectContaining({
      message: expect.stringContaining(
        'Billing Reports\nTotal Bills:',
      ),
    }),
  );
  const sharedMessage = mockShareOpen.mock.calls[0][0].message as string;
  expect(sharedMessage).toContain('All Loans');
  expect(sharedMessage).toContain('Active Loans');
  expect(sharedMessage).toContain('Pending Loans');
  expect(sharedMessage).toContain('Overdue Loans');
  expect(sharedMessage).toContain('Completed Loans');
  expect(sharedMessage).toContain('Dealer Reports');
  expect(sharedMessage).toContain('Records: 26');

  await act(async () => {
    renderer.unmount();
  });
});

test('saves the PDF to a selected location and shows loading only on PDF', async () => {
  let resolveSave!: (value: [{ uri: string; name: string; error: null }]) => void;
  mockSaveDocuments.mockImplementation(
    () => new Promise(resolve => {
      resolveSave = resolve;
    }),
  );
  const renderer = await renderReports();
  const pdfButton = renderer.root.findByProps({
    accessibilityLabel: 'Save all reports as PDF',
  });
  const excelButton = renderer.root.findByProps({
    accessibilityLabel: 'Save all reports as Excel-compatible CSV',
  });
  mockGet.mockClear();

  await act(async () => {
    pdfButton.props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockGet).toHaveBeenCalledTimes(14);
  const generatedHtml = mockGeneratePDF.mock.calls[0][0].html as string;
  expect(generatedHtml).toContain('All Loans');
  expect(generatedHtml).toContain('Active Loans');
  expect(generatedHtml).toContain('Pending Loans');
  expect(generatedHtml).toContain('Overdue Loans');
  expect(generatedHtml).toContain('Billing Reports');
  expect(generatedHtml).toContain('Completed Loans');
  expect(generatedHtml).toContain('Dealer Reports');
  expect(pdfButton.findAllByType(ActivityIndicator)).toHaveLength(1);
  expect(excelButton.findAllByType(ActivityIndicator)).toHaveLength(0);

  await act(async () => {
    resolveSave([{
      uri: 'content://saved/report.pdf',
      name: 'gold-shop-all-report.pdf',
      error: null,
    }]);
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockSaveDocuments).toHaveBeenCalledWith(
    expect.objectContaining({
      sourceUris: ['file:///cache/report.pdf'],
      mimeType: 'application/pdf',
      fileName: expect.stringMatching(/^gold-shop-all-reports-.*\.pdf$/),
      copy: true,
    }),
  );
  expect(mockShareOpen).not.toHaveBeenCalled();
  await act(async () => {
    renderer.unmount();
  });
});

test('saves the Excel-compatible CSV without opening the share sheet', async () => {
  let resolveSave!: (value: [{ uri: string; name: string; error: null }]) => void;
  mockSaveDocuments.mockImplementation(
    () => new Promise(resolve => {
      resolveSave = resolve;
    }),
  );
  const renderer = await renderReports();
  const pdfButton = renderer.root.findByProps({
    accessibilityLabel: 'Save all reports as PDF',
  });
  const excelButton = renderer.root.findByProps({
    accessibilityLabel: 'Save all reports as Excel-compatible CSV',
  });
  mockGet.mockClear();

  await act(async () => {
    excelButton.props.onPress();
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(excelButton.findAllByType(ActivityIndicator)).toHaveLength(1);
  expect(pdfButton.findAllByType(ActivityIndicator)).toHaveLength(0);

  expect(mockWriteFile).toHaveBeenCalledWith(
    expect.stringMatching(/^\/cache\/gold-shop-all-reports-.*\.csv$/),
    expect.stringContaining('All Reports'),
    'utf8',
  );
  expect(mockGet).toHaveBeenCalledTimes(14);
  const generatedCsv = mockWriteFile.mock.calls[0][1] as string;
  expect(generatedCsv).toContain('"All Loans"');
  expect(generatedCsv).toContain('"Active Loans"');
  expect(generatedCsv).toContain('"Pending Loans"');
  expect(generatedCsv).toContain('"Overdue Loans"');
  expect(generatedCsv).toContain('"Billing Reports"');
  expect(generatedCsv).toContain('"Completed Loans"');
  expect(generatedCsv).toContain('"Dealer Reports"');
  expect(mockSaveDocuments).toHaveBeenCalledWith(
    expect.objectContaining({
      sourceUris: [expect.stringMatching(/^file:\/\/\/cache\/gold-shop-all-reports-.*\.csv$/)],
      mimeType: 'text/csv',
      fileName: expect.stringMatching(/^gold-shop-all-reports-.*\.csv$/),
      copy: true,
    }),
  );

  await act(async () => {
    resolveSave([{
      uri: 'content://saved/report.csv',
      name: 'gold-shop-all-reports.csv',
      error: null,
    }]);
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  expect(mockShareOpen).not.toHaveBeenCalled();
  await act(async () => {
    renderer.unmount();
  });
});
