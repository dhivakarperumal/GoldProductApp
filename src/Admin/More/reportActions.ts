import { fs } from 'react-native-blob-util';
import { generatePDF } from 'react-native-html-to-pdf';
import RNPrint from 'react-native-print';

export type ReportMetric = {
  id: string;
  label: string;
  value: string | number;
  trend?: string;
};

export type RevenueTrend = {
  label: string;
  date?: string;
  revenue: number | string;
};

export type ReportLoan = {
  id: number | string;
  customer?: string;
  jewellery?: string;
  amount?: string | number;
  rawAmount?: number;
  status?: string;
  date?: string;
};

export type ReportProduct = {
  id: number | string;
  name: string;
  cat?: string;
  sales?: number | string;
  price?: number | string | null;
  amount?: number | string | null;
};

export type ReportsData = {
  stats: ReportMetric[];
  loanStatusCounts?: Record<string, number>;
  totalLoansCount?: number;
  recentLoans?: ReportLoan[];
  topProducts?: ReportProduct[];
  revenueTrends?: RevenueTrend[];
};

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rows<T>(items: T[], render: (item: T) => string, emptyLabel: string) {
  return items.length
    ? items.map(render).join('')
    : `<tr><td class="empty" colspan="4">${escapeHtml(emptyLabel)}</td></tr>`;
}

export function reportHtml(data: ReportsData, rangeLabel: string) {
  const metrics = (data.stats || [])
    .map(
      metric => `<tr><td>${escapeHtml(metric.label)}</td><td>${escapeHtml(metric.value)}</td><td>${escapeHtml(metric.trend || '')}</td></tr>`,
    )
    .join('');
  const loanStatuses = Object.entries(data.loanStatusCounts || {})
    .map(
      ([status, count]) => `<tr><td>${escapeHtml(status)}</td><td>${escapeHtml(count)}</td></tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; color: #173F35; font: 12px Arial, sans-serif; }
  h1 { margin: 0; color: #07564B; font-size: 24px; }
  h2 { margin: 24px 0 8px; padding-bottom: 6px; border-bottom: 1px solid #DDE6E0; color: #07564B; font-size: 15px; }
  .range { margin: 6px 0 20px; color: #6B7E76; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 8px; border-bottom: 1px solid #E8EDE9; text-align: left; vertical-align: top; }
  th { background: #EAF3EF; color: #07564B; font-size: 10px; text-transform: uppercase; }
  .empty { color: #6B7E76; text-align: center; }
  .footer { margin-top: 24px; color: #6B7E76; text-align: center; font-size: 10px; }
  @media print { body { padding: 28px; } }
</style>
</head>
<body>
  <h1>Gold Shop Report</h1>
  <p class="range">Period: ${escapeHtml(rangeLabel)}</p>
  <h2>Summary</h2>
  <table><thead><tr><th>Metric</th><th>Value</th><th>Details</th></tr></thead>
    <tbody>${metrics}<tr><td>Total loans</td><td>${escapeHtml(data.totalLoansCount ?? 0)}</td><td>Filtered total</td></tr></tbody>
  </table>
  <h2>Loan Status</h2>
  <table><thead><tr><th>Status</th><th>Count</th></tr></thead>
    <tbody>${loanStatuses || '<tr><td class="empty" colspan="2">No loan status data.</td></tr>'}</tbody>
  </table>
  <h2>Sales Trend</h2>
  <table><thead><tr><th>Period</th><th>Sales</th><th>Date</th></tr></thead>
    <tbody>${rows(
      data.revenueTrends || [],
      item => `<tr><td>${escapeHtml(item.label)}</td><td>${escapeHtml(item.revenue)}</td><td>${escapeHtml(item.date || '')}</td></tr>`,
      'No sales recorded for this period.',
    )}</tbody>
  </table>
  <h2>Recent Loans</h2>
  <table><thead><tr><th>Loan ID</th><th>Customer</th><th>Jewellery</th><th>Amount / Status / Date</th></tr></thead>
    <tbody>${rows(
      data.recentLoans || [],
      loan => `<tr><td>${escapeHtml(loan.id)}</td><td>${escapeHtml(loan.customer || 'Customer')}</td><td>${escapeHtml(loan.jewellery || 'Jewellery')}</td><td>${escapeHtml(loan.amount ?? loan.rawAmount ?? '—')}<br>${escapeHtml(loan.status || '—')} · ${escapeHtml(loan.date || '—')}</td></tr>`,
      'No loans found.',
    )}</tbody>
  </table>
  <h2>Top Products</h2>
  <table><thead><tr><th>Product</th><th>Category</th><th>Sales</th><th>Price</th></tr></thead>
    <tbody>${rows(
      data.topProducts || [],
      product => `<tr><td>${escapeHtml(product.name)}</td><td>${escapeHtml(product.cat || 'Jewellery')}</td><td>${escapeHtml(product.sales ?? '—')}</td><td>${escapeHtml(product.price ?? product.amount ?? '—')}</td></tr>`,
      'No products found.',
    )}</tbody>
  </table>
  <p class="footer">Generated ${escapeHtml(new Date().toLocaleString('en-IN'))}</p>
</body>
</html>`;
}

export async function printReport(data: ReportsData, rangeLabel: string) {
  const fileRange =
    rangeLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'all-time';
  const pdf = await generatePDF({
    html: reportHtml(data, rangeLabel),
    fileName: `gold-shop-report-${fileRange}`,
    directory: 'Documents',
    shouldPrintBackgrounds: true,
  });
  if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
    throw new Error('The report PDF could not be generated.');
  }
  await RNPrint.print({ filePath: pdf.filePath, jobName: `Gold Shop Report - ${rangeLabel}` });
  return pdf.filePath;
}
