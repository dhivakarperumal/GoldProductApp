const mockGeneratePDF = jest.fn();
const mockExists = jest.fn();
const mockSaveDocuments = jest.fn();

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: (...args: unknown[]) => mockGeneratePDF(...args),
}));

jest.mock('react-native-blob-util', () => ({
  fs: { exists: (...args: unknown[]) => mockExists(...args) },
}));

jest.mock('@react-native-documents/picker', () => ({
  saveDocuments: (...args: unknown[]) => mockSaveDocuments(...args),
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error,
}));

import {
  createAdminReportBundleCsv,
  createAdminReportBundleHtml,
  createAdminReportCsv,
  createAdminReportHtml,
  formatReportValue,
  getReportColumns,
  getReportSummaryCards,
  isDocumentSaveCancelled,
  reportBundleSummaryText,
  saveReportFileToDevice,
  type AdminReport,
  type AdminReportBundle,
} from '../src/Admin/More/adminReportActions';

const report: AdminReport = {
  type: 'all',
  title: 'All Loans',
  shopName: 'Sri Gold Shop',
  startDate: '2026-01-01',
  endDate: '2026-01-31',
  rows: [
    {
      id: 1,
      loan_number: 'LN-001',
      customer_name: '<Anitha>',
      loan_status: 'Active',
      report_status: 'Overdue',
      principal_amount: 25000,
      loan_date: '2026-01-05',
    },
  ],
  summary: {
    total_loans: 1,
    total_loan_amount: 25000,
    total_paid_amount: 5000,
    total_outstanding_amount: 20000,
  },
  pagination: { totalRecords: 1, totalPages: 1 },
};

test('provides the web report columns and formatted status/date/currency values', () => {
  const columns = getReportColumns('all');
  expect(columns.map(column => column.key)).toEqual([
    'loan_number',
    'customer_name',
    'customer_mobile',
    'shop_name',
    'loan_date',
    'principal_amount',
    'interest_amount',
    'paid_amount',
    'outstanding_amount',
    'loan_status',
  ]);
  expect(formatReportValue(report.rows[0], columns[4])).toBe('05 Jan 2026');
  expect(formatReportValue(report.rows[0], columns[5])).toContain('25,000.00');
  expect(formatReportValue(report.rows[0], columns[9])).toBe('Overdue');
});

test('builds mobile export content from report rows and escapes HTML values', () => {
  expect(getReportSummaryCards('all', report.summary)).toHaveLength(4);
  const csv = createAdminReportCsv(report);
  expect(csv).toContain('"Total Loans","1"');
  expect(csv).toContain('"LN-001"');
  expect(csv).toContain('"<Anitha>"');
  const formulaCsv = createAdminReportCsv({
    ...report,
    rows: [{ ...report.rows[0], customer_name: '=2+2' }],
  });
  expect(formulaCsv).toContain('"\'=2+2"');

  const html = createAdminReportHtml(report);
  expect(html).toContain('Sri Gold Shop');
  expect(html).toContain('&lt;Anitha&gt;');
  expect(html).toContain('@page { size: A4 landscape');
});

test('builds separate sections for every report type in combined exports', () => {
  const sections = [
    ['all', 'All Loans'],
    ['active', 'Active Loans'],
    ['pending', 'Pending Loans'],
    ['overdue', 'Overdue Loans'],
    ['billing', 'Billing Reports'],
    ['completed', 'Completed Loans'],
    ['dealer', 'Dealer Reports'],
  ] as const;
  const bundle: AdminReportBundle = {
    title: 'All Reports',
    shopName: report.shopName,
    startDate: report.startDate,
    endDate: report.endDate,
    reports: sections.map(([type, title]) => ({ ...report, type, title })),
  };

  const csv = createAdminReportBundleCsv(bundle);
  const html = createAdminReportBundleHtml(bundle);
  const message = reportBundleSummaryText(bundle);
  for (const [, title] of sections) {
    expect(csv).toContain(`"${title}"`);
    expect(html).toContain(`<h2>${title}</h2>`);
    expect(message).toContain(title);
  }
  expect(csv).toContain('"Bill ID"');
  expect(csv).toContain('"Dealer Code"');
  expect(html.match(/class="report-section"/g)).toHaveLength(sections.length);
  expect(html).toContain('padding: 12px 14px');
  expect(html).toContain('page-break-before: always');
});

test('opens a save-location picker and identifies user cancellation', async () => {
  mockSaveDocuments.mockResolvedValue([{
    uri: 'content://saved/report.pdf',
    name: 'report.pdf',
    error: null,
  }]);

  await expect(
    saveReportFileToDevice('/cache/report.pdf', 'report.pdf', 'application/pdf'),
  ).resolves.toBe('report.pdf');
  expect(mockSaveDocuments).toHaveBeenCalledWith({
    sourceUris: ['file:///cache/report.pdf'],
    mimeType: 'application/pdf',
    fileName: 'report.pdf',
    copy: true,
  });
  expect(isDocumentSaveCancelled({ code: 'OPERATION_CANCELED' })).toBe(true);
});
