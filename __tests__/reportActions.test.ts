const mockGeneratePDF = jest.fn();
const mockExists = jest.fn();
const mockPrint = jest.fn();

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: (...args: unknown[]) => mockGeneratePDF(...args),
}));

jest.mock('react-native-blob-util', () => ({
  fs: { exists: (...args: unknown[]) => mockExists(...args) },
}));

jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: (...args: unknown[]) => mockPrint(...args) },
}));

import { printReport, reportHtml } from '../src/Admin/More/reportActions';

beforeEach(() => {
  jest.clearAllMocks();
  mockGeneratePDF.mockResolvedValue({
    filePath: '/documents/gold-shop-report-all-time.pdf',
  });
  mockExists.mockResolvedValue(true);
  mockPrint.mockResolvedValue(undefined);
});

test('prints report data in a generated PDF using the native print preview', async () => {
  const data = {
    stats: [{ id: 'customers', label: 'Customers', value: 12 }],
    totalLoansCount: 3,
    loanStatusCounts: { Active: 2 },
    revenueTrends: [{ label: 'Nov', revenue: 4000, date: '2026-11' }],
    recentLoans: [{
      id: 'GL-1',
      customer: '<Customer>',
      jewellery: 'Bangles',
      amount: 5000,
      status: 'Active',
      date: '2026-11-25',
    }],
    topProducts: [{
      id: 1,
      name: 'Necklace',
      cat: 'Jewellery',
      sales: 2,
      price: 2500,
    }],
  };

  await expect(printReport(data, 'All Time')).resolves.toBe(
    '/documents/gold-shop-report-all-time.pdf',
  );
  expect(mockGeneratePDF).toHaveBeenCalledWith(
    expect.objectContaining({
      fileName: 'gold-shop-report-all-time',
      html: expect.stringContaining('&lt;Customer&gt;'),
    }),
  );
  const html = reportHtml(data, 'All Time');
  expect(html).toContain('Top Products');
  expect(html).toContain('@media print { body { padding: 28px; } }');
  expect(mockPrint).toHaveBeenCalledWith({
    filePath: '/documents/gold-shop-report-all-time.pdf',
    jobName: 'Gold Shop Report - All Time',
  });
});
