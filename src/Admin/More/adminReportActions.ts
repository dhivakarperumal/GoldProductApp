import { fs } from 'react-native-blob-util';
import { generatePDF } from 'react-native-html-to-pdf';
import {
  errorCodes,
  isErrorWithCode,
  saveDocuments,
} from '@react-native-documents/picker';
import type { LucideIcon } from 'lucide-react-native';
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  CircleAlert,
  Clock3,
  CreditCard,
  Receipt,
  Store,
  Wallet,
} from 'lucide-react-native';

export type ReportType =
  | 'all'
  | 'active'
  | 'pending'
  | 'overdue'
  | 'billing'
  | 'completed'
  | 'dealer';

export type ReportColumn = {
  label: string;
  key: string;
  currency?: boolean;
  number?: boolean;
  date?: boolean;
  total?: boolean;
};

export type ReportRow = Record<string, unknown>;

export type AdminReport = {
  type: ReportType;
  title: string;
  shopName?: string;
  startDate?: string;
  endDate?: string;
  rows: ReportRow[];
  summary: Record<string, unknown>;
  pagination?: {
    page?: number;
    pageSize?: number;
    totalRecords?: number;
    totalPages?: number;
  };
};

export type AdminReportBundle = {
  title: string;
  shopName?: string;
  startDate?: string;
  endDate?: string;
  reports: AdminReport[];
};

export type ReportSummaryCard = {
  label: string;
  value: unknown;
  kind: 'count' | 'currency';
  icon: LucideIcon;
};

export const REPORT_TABS: { id: ReportType; label: string; icon: LucideIcon }[] = [
  { id: 'all', label: 'All Loans', icon: Wallet },
  { id: 'active', label: 'Active Loans', icon: CheckCircle2 },
  { id: 'pending', label: 'Pending Loans', icon: Clock3 },
  { id: 'overdue', label: 'Overdue Loans', icon: CircleAlert },
  { id: 'billing', label: 'Billing Reports', icon: Receipt },
  { id: 'completed', label: 'Completed Loans', icon: BadgeCheck },
  { id: 'dealer', label: 'Dealer Reports', icon: Store },
];

export const REPORT_PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Cheque',
  'Other',
];

export const REPORT_PAGE_SIZE = 25;

export const REPORT_INITIAL_FILTERS = {
  search: '',
  startDate: '',
  endDate: '',
  status: '',
  paymentMethod: '',
  page: 1,
};

export function getReportColumns(type: ReportType): ReportColumn[] {
  if (type === 'dealer') {
    return [
      { label: 'Dealer Code', key: 'dealer_code' },
      { label: 'Dealer Name', key: 'dealer_name' },
      { label: 'Gold Shop', key: 'shop_name' },
      { label: 'Category', key: 'category_name' },
      { label: 'Mobile', key: 'phone' },
      { label: 'Status', key: 'status' },
      { label: 'Invoices', key: 'invoice_count', number: true },
      { label: 'Purchase Amount', key: 'purchase_amount', currency: true, total: true },
      { label: 'Invoice Balance', key: 'invoice_balance', currency: true, total: true },
      { label: 'Payments', key: 'payment_count', number: true },
      { label: 'Payments Made', key: 'payment_amount', currency: true, total: true },
      { label: 'Payable Balance', key: 'payable_balance', currency: true, total: true },
      { label: 'Receivable Balance', key: 'receivable_balance', currency: true, total: true },
      { label: 'Overdue Invoices', key: 'overdue_amount', currency: true, total: true },
      { label: 'Last Invoice', key: 'last_purchase_date', date: true },
      { label: 'Last Payment', key: 'last_payment_date', date: true },
    ];
  }
  if (type === 'billing') {
    return [
      { label: 'Bill ID', key: 'invoice_no' },
      { label: 'Customer Name', key: 'customer_name' },
      { label: 'Customer Mobile', key: 'customer_mobile' },
      { label: 'Shop Name', key: 'shop_name' },
      { label: 'Loan ID', key: 'loan_id' },
      { label: 'Bill Date', key: 'bill_date', date: true },
      { label: 'Payment Method', key: 'payment_method' },
      { label: 'Payment Amount', key: 'payment_amount', currency: true, total: true },
      { label: 'Payment Status', key: 'payment_status' },
      { label: 'Transaction Reference', key: 'transaction_reference' },
    ];
  }
  if (type === 'pending') {
    return [
      { label: 'Loan ID', key: 'loan_number' },
      { label: 'Customer Name', key: 'customer_name' },
      { label: 'Customer Mobile', key: 'customer_mobile' },
      { label: 'Gold Shop Name', key: 'shop_name' },
      { label: 'Application Date', key: 'loan_date', date: true },
      { label: 'Loan Amount', key: 'principal_amount', currency: true, total: true },
      { label: 'Approval Status', key: 'loan_status' },
    ];
  }
  if (type === 'overdue') {
    return [
      { label: 'Loan ID', key: 'loan_number' },
      { label: 'Customer Name', key: 'customer_name' },
      { label: 'Mobile Number', key: 'customer_mobile' },
      { label: 'Due Date', key: 'maturity_date', date: true },
      { label: 'Overdue Days', key: 'overdue_days', number: true },
      { label: 'Outstanding Amount', key: 'outstanding_amount', currency: true, total: true },
      { label: 'Last Payment Date', key: 'last_payment_date', date: true },
    ];
  }
  if (type === 'completed') {
    return [
      { label: 'Loan ID', key: 'loan_number' },
      { label: 'Customer Name', key: 'customer_name' },
      { label: 'Gold Shop Name', key: 'shop_name' },
      { label: 'Loan Date', key: 'loan_date', date: true },
      { label: 'Original Loan Amount', key: 'principal_amount', currency: true, total: true },
      { label: 'Total Interest', key: 'interest_amount', currency: true, total: true },
      { label: 'Total Paid Amount', key: 'paid_amount', currency: true, total: true },
      { label: 'Completion Date', key: 'gold_released_at', date: true },
      { label: 'Final Status', key: 'release_status' },
    ];
  }
  return [
    { label: 'Loan ID', key: 'loan_number' },
    { label: 'Customer Name', key: 'customer_name' },
    { label: 'Customer Mobile', key: 'customer_mobile' },
    { label: 'Gold Shop Name', key: 'shop_name' },
    { label: 'Loan Date', key: 'loan_date', date: true },
    { label: 'Loan Amount', key: 'principal_amount', currency: true, total: true },
    { label: 'Interest Amount', key: 'interest_amount', currency: true, total: true },
    { label: 'Paid Amount', key: 'paid_amount', currency: true, total: true },
    { label: 'Balance Amount', key: 'outstanding_amount', currency: true, total: true },
    { label: 'Loan Status', key: 'loan_status' },
  ];
}

export function getReportSummaryCards(
  type: ReportType,
  summary: Record<string, unknown>,
): ReportSummaryCard[] {
  const cardsByType: Record<ReportType, [string, string, ReportSummaryCard['kind'], LucideIcon][]> = {
    all: [
      ['Total Loans', 'total_loans', 'count', Wallet],
      ['Total Loan Amount', 'total_loan_amount', 'currency', Banknote],
      ['Total Amount Collected', 'total_paid_amount', 'currency', CreditCard],
      ['Total Outstanding Amount', 'total_outstanding_amount', 'currency', CircleAlert],
    ],
    active: [
      ['Active Loan Count', 'active_loans', 'count', Wallet],
      ['Total Active Loan Amount', 'active_loan_amount', 'currency', Banknote],
      ['Total Outstanding Balance', 'active_outstanding_amount', 'currency', CircleAlert],
      ['Total Collection', 'active_collections', 'currency', CreditCard],
    ],
    pending: [
      ['Pending Loan Count', 'pending_loans', 'count', Clock3],
      ['Pending Loan Amount', 'pending_loan_amount', 'currency', Banknote],
    ],
    overdue: [
      ['Overdue Loan Count', 'overdue_loans', 'count', CircleAlert],
      ['Total Overdue Amount', 'overdue_amount', 'currency', Banknote],
    ],
    billing: [
      ['Total Bills', 'total_bills', 'count', Receipt],
      ['Total Billing Amount', 'total_billing_amount', 'currency', Banknote],
      ['Total Payments Received', 'total_payments_received', 'currency', CreditCard],
      ['Pending Payments', 'pending_payments', 'currency', Clock3],
    ],
    completed: [
      ['Completed Loans', 'completed_loans', 'count', BadgeCheck],
      ['Total Completed Loan Amount', 'completed_loan_amount', 'currency', Banknote],
      ['Total Interest Collected', 'completed_interest_amount', 'currency', CreditCard],
      ['Total Amount Recovered', 'completed_recovered_amount', 'currency', Wallet],
    ],
    dealer: [
      ['Total Dealers', 'total_dealers', 'count', Store],
      ['Purchase Invoices', 'purchase_invoices', 'count', Receipt],
      ['Purchase Amount', 'purchase_amount', 'currency', Banknote],
      ['Payments Made', 'payments_made', 'count', CreditCard],
      ['Payments Received', 'payment_amount', 'currency', CreditCard],
      ['Invoice Balance', 'invoice_balance', 'currency', Wallet],
      ['Payable Balance', 'payable_balance', 'currency', Banknote],
      ['Receivable Balance', 'receivable_balance', 'currency', Wallet],
      ['Overdue Invoice Balance', 'overdue_amount', 'currency', CircleAlert],
    ],
  };

  return cardsByType[type].map(([label, key, kind, icon]) => ({
    label,
    value: summary[key] ?? 0,
    kind,
    icon,
  }));
}

export function formatReportCurrency(value: unknown): string {
  const amount = Number(value);
  if (value == null || value === '' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.sign(amount) * Math.floor(Math.abs(amount) + 0.5));
}

function formatReportDate(value: unknown): string {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.valueOf())
    ? String(value)
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function valueForColumn(row: ReportRow, column: ReportColumn): unknown {
  return column.key === 'loan_status'
    ? row.report_status || row[column.key]
    : row[column.key];
}

export function formatReportValue(row: ReportRow, column: ReportColumn): string {
  const value = valueForColumn(row, column);
  if (value == null || value === '') return '—';
  if (column.currency) return formatReportCurrency(value);
  if (column.date) return formatReportDate(value);
  if (column.number) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toLocaleString('en-IN') : String(value);
  }
  return String(value);
}

export function reportSummaryText(report: AdminReport): string {
  const metrics = getReportSummaryCards(report.type, report.summary);
  return [
    `${report.shopName || 'Gold Shop'} — ${report.title}`,
    `Date range: ${report.startDate || 'All'} to ${report.endDate || 'All'}`,
    ...metrics.map(({ label, value, kind }) => (
      `${label}: ${kind === 'currency' ? formatReportCurrency(value) : Number(value || 0).toLocaleString('en-IN')}`
    )),
    `Records: ${report.pagination?.totalRecords ?? report.rows.length}`,
  ].join('\n');
}

export function reportBundleSummaryText(bundle: AdminReportBundle): string {
  return [
    `${bundle.shopName || 'Gold Shop'} — ${bundle.title}`,
    `Date range: ${bundle.startDate || 'All'} to ${bundle.endDate || 'All'}`,
    ...bundle.reports.flatMap(report => [
      '',
      report.title,
      ...getReportSummaryCards(report.type, report.summary).map(({ label, value, kind }) => (
        `${label}: ${kind === 'currency'
          ? formatReportCurrency(value)
          : Number(value || 0).toLocaleString('en-IN')}`
      )),
      `Records: ${report.pagination?.totalRecords ?? report.rows.length}`,
    ]),
  ].join('\n');
}

function quoteCsv(value: unknown): string {
  const text = String(value ?? '');
  const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export function createAdminReportCsv(report: AdminReport): string {
  const columns = getReportColumns(report.type);
  const rows: unknown[][] = [
    [`${report.title} — ${report.shopName || 'Gold Shop'}`],
    [`Date range: ${report.startDate || 'All'} — ${report.endDate || 'All'}`],
    [],
    ['Metric', 'Value'],
    ...getReportSummaryCards(report.type, report.summary).map(({ label, value }) => [label, value]),
    [],
    columns.map(column => column.label),
    ...report.rows.map(row => columns.map(column => valueForColumn(row, column) ?? '')),
    columns.map((column, index) => {
      if (column.total) {
        return report.rows.reduce((total, row) => total + (Number(row[column.key]) || 0), 0);
      }
      return index === 0 ? 'TOTAL' : '';
    }),
  ];
  return rows.map(row => row.map(quoteCsv).join(',')).join('\n');
}

export function createAdminReportBundleCsv(bundle: AdminReportBundle): string {
  const rows: unknown[][] = [
    [`${bundle.title} — ${bundle.shopName || 'Gold Shop'}`],
    [`Date range: ${bundle.startDate || 'All'} — ${bundle.endDate || 'All'}`],
    [],
  ];
  for (const report of bundle.reports) {
    const columns = getReportColumns(report.type);
    rows.push(
      [report.title],
      [`Records: ${report.pagination?.totalRecords ?? report.rows.length}`],
      [],
      ['Metric', 'Value'],
      ...getReportSummaryCards(report.type, report.summary)
        .map(({ label, value }) => [label, value]),
      [],
      columns.map(column => column.label),
      ...report.rows.map(row => columns.map(column => valueForColumn(row, column) ?? '')),
      columns.map((column, index) => {
        if (column.total) {
          return report.rows.reduce((total, row) => total + (Number(row[column.key]) || 0), 0);
        }
        return index === 0 ? 'TOTAL' : '';
      }),
      [],
      [],
    );
  }
  return rows.map(row => row.map(quoteCsv).join(',')).join('\n');
}

export async function createAdminReportCsvFile(
  report: AdminReport,
): Promise<{ filePath: string; fileName: string }> {
  const fileName = `gold-shop-${report.type}-report-${new Date().toISOString().slice(0, 10)}.csv`;
  const filePath = `${fs.dirs.CacheDir}/${fileName}`;
  const contents = `\uFEFF${createAdminReportCsv(report).replace(/\r?\n/g, '\r\n')}`;
  await fs.writeFile(filePath, contents, 'utf8');
  return { filePath, fileName };
}

export async function createAdminReportBundleCsvFile(
  bundle: AdminReportBundle,
): Promise<{ filePath: string; fileName: string }> {
  const fileName = `gold-shop-all-reports-${new Date().toISOString().slice(0, 10)}.csv`;
  const filePath = `${fs.dirs.CacheDir}/${fileName}`;
  const contents = `\uFEFF${createAdminReportBundleCsv(bundle).replace(/\r?\n/g, '\r\n')}`;
  await fs.writeFile(filePath, contents, 'utf8');
  return { filePath, fileName };
}

export async function saveReportFileToDevice(
  filePath: string,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const sourceUri = filePath.startsWith('file://') ? filePath : `file://${filePath}`;
  const [savedFile] = await saveDocuments({
    sourceUris: [encodeURI(sourceUri)],
    mimeType,
    fileName,
    copy: true,
  });
  if (!savedFile?.uri || savedFile.error) {
    throw new Error(savedFile?.error || 'The file could not be saved to the selected location.');
  }
  return savedFile.name || fileName;
}

export function isDocumentSaveCancelled(error: unknown): boolean {
  return isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createReportContentHtml(report: AdminReport): string {
  const columns = getReportColumns(report.type);
  const cards = getReportSummaryCards(report.type, report.summary);
  const summaryHtml = cards
    .map(({ label, value, kind }) => (
      `<div class="metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(
        kind === 'currency' ? formatReportCurrency(value) : Number(value || 0).toLocaleString('en-IN'),
      )}</strong></div>`
    ))
    .join('');
  const headings = columns.map(column => `<th>${escapeHtml(column.label)}</th>`).join('');
  const bodyRows = report.rows.length
    ? report.rows
        .map(row => `<tr>${columns
          .map(column => `<td>${escapeHtml(formatReportValue(row, column))}</td>`)
          .join('')}</tr>`)
        .join('')
    : `<tr><td class="empty" colspan="${columns.length}">No records match these filters.</td></tr>`;
  const totals = columns
    .map((column, index) => {
      if (!column.total) return `<td>${index === 0 ? 'TOTAL' : ''}</td>`;
      const total = report.rows.reduce((sum, row) => sum + (Number(row[column.key]) || 0), 0);
      return `<td>${escapeHtml(column.currency ? formatReportCurrency(total) : total.toLocaleString('en-IN'))}</td>`;
    })
    .join('');

  return `<h2>Summary</h2>
  <section class="metrics">${summaryHtml}</section>
  <h2>Report records · ${escapeHtml(report.pagination?.totalRecords ?? report.rows.length)}</h2>
  <table>
    <thead><tr>${headings}</tr></thead>
    <tbody>${bodyRows}</tbody>
    <tfoot><tr>${totals}</tr></tfoot>
  </table>`;
}

function reportDocumentStyles(orientation: 'portrait' | 'landscape'): string {
  return `<style>
  @page { size: A4 ${orientation}; margin: 22px; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #173F35; font: 9px Arial, sans-serif; }
  header { margin: -22px -22px 16px; padding: 22px 30px; background: #075E4E; color: white; }
  header h1 { margin: 0 0 5px; font-size: 18px; }
  header p { margin: 0; color: #DDF3E9; }
  h2 { margin: 18px 0 8px; color: #075E4E; font-size: 12px; }
  .metrics { display: flex; flex-wrap: wrap; gap: 7px; }
  .metric { flex: 1 1 20%; min-width: 90px; padding: 8px; background: #EDF7F1; border-radius: 4px; }
  .metric span, .metric strong { display: block; }
  .metric span { margin-bottom: 5px; color: #52645F; font-size: 7px; }
  .metric strong { color: #075E4E; font-size: 9px; }
  table { width: 100%; border-collapse: collapse; table-layout: auto; }
  th, td { padding: 7px 6px; border-bottom: 1px solid #E1E9E3; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
  th { background: #075E4E; color: white; font-size: 7px; }
  td { font-size: 7px; }
  tfoot td { background: #E8F5EF; color: #075E4E; font-weight: bold; }
  .empty { color: #6B7E76; text-align: center; }
  .footer { margin-top: 16px; color: #6B7E76; text-align: center; font-size: 7px; }
  tr { page-break-inside: avoid; }
</style>`;
}

function reportDocumentHeader(
  title: string,
  shopName?: string,
  startDate?: string,
  endDate?: string,
): string {
  return `<header>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(shopName || 'Gold Shop')} · ${escapeHtml(startDate || 'All')} — ${escapeHtml(endDate || 'All')}</p>
  </header>`;
}

export function createAdminReportHtml(report: AdminReport): string {
  const orientation = getReportColumns(report.type).length > 7 ? 'landscape' : 'portrait';
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
${reportDocumentStyles(orientation)}
</head>
<body>
  ${reportDocumentHeader(report.title, report.shopName, report.startDate, report.endDate)}
  ${createReportContentHtml(report)}
  <p class="footer">Generated ${escapeHtml(new Date().toLocaleString('en-IN'))}</p>
</body>
</html>`;
}

export function createAdminReportBundleHtml(bundle: AdminReportBundle): string {
  const orientation = bundle.reports.some(report => getReportColumns(report.type).length > 7)
    ? 'landscape'
    : 'portrait';
  const reportSections = bundle.reports
    .map(report => (
      `<section class="report-section">
        <h2>${escapeHtml(report.title)}</h2>
        ${createReportContentHtml(report)}
      </section>`
    ))
    .join('');
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
${reportDocumentStyles(orientation)}
<style>
  .report-section {
    padding: 12px 14px;
    margin-bottom: 16px;
    border: 1px solid #E1E9E3;
    border-radius: 6px;
  }
  .report-section + .report-section { page-break-before: always; }
  .report-section > h2:first-child {
    margin-top: 0;
    padding: 8px 10px;
    border-radius: 4px;
    background: #EDF7F1;
  }
</style>
</head>
<body>
  ${reportDocumentHeader(bundle.title, bundle.shopName, bundle.startDate, bundle.endDate)}
  ${reportSections}
  <p class="footer">Generated ${escapeHtml(new Date().toLocaleString('en-IN'))}</p>
</body>
</html>`;
}

export async function generateAdminReportPdf(report: AdminReport): Promise<string> {
  const landscape = getReportColumns(report.type).length > 7;
  const fileName = `gold-shop-${report.type}-report-${new Date().toISOString().slice(0, 10)}`;
  const pdf = await generatePDF({
    html: createAdminReportHtml(report),
    fileName,
    width: landscape ? 842 : 595,
    height: landscape ? 595 : 842,
    shouldPrintBackgrounds: true,
  });
  if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
    throw new Error('The report PDF could not be generated.');
  }
  return pdf.filePath;
}

export async function generateAdminReportBundlePdf(
  bundle: AdminReportBundle,
): Promise<string> {
  const landscape = bundle.reports.some(report => getReportColumns(report.type).length > 7);
  const fileName = `gold-shop-all-reports-${new Date().toISOString().slice(0, 10)}`;
  const pdf = await generatePDF({
    html: createAdminReportBundleHtml(bundle),
    fileName,
    width: landscape ? 842 : 595,
    height: landscape ? 595 : 842,
    shouldPrintBackgrounds: true,
  });
  if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
    throw new Error('The reports PDF could not be generated.');
  }
  return pdf.filePath;
}
