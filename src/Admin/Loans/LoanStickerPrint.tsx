import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Download, Printer, Search } from 'lucide-react-native';
import { fs } from 'react-native-blob-util';
import { generatePDF } from 'react-native-html-to-pdf';
import RNPrint from 'react-native-print';
import Share from 'react-native-share';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import { CustomDropdown } from './FormControls';

type Loan = {
  id: number | string;
  customer_id?: number | string;
  loan_number?: string;
  shop_name?: string;
  gold_shop_name?: string;
  customer_name?: string;
  customer_mobile?: string;
  principal_amount?: string | number;
  loan_date?: string;
  maturity_date?: string;
  jewellery_type?: string;
};

type Customer = {
  id: string;
  name: string;
  mobile: string;
};

type LoanShopReportRow = {
  id?: number | string;
  shop_name?: string;
};

type LoanShopReportPage = {
  rows: LoanShopReportRow[];
  pagination?: { totalPages?: number | string };
};

type Props = {
  onBack: () => void;
  sectionLabel?: string;
};

type Paper = 'a4' | 'thermal';

const PAPER_OPTIONS = [
  { value: 'a4', label: 'A4 sheet' },
  { value: 'thermal', label: 'Thermal sticker' },
];

function getErrorMessage(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof error.response === 'object' &&
    error.response !== null &&
    'data' in error.response &&
    typeof error.response.data === 'object' &&
    error.response.data !== null &&
    'message' in error.response.data &&
    typeof error.response.data.message === 'string'
  ) {
    return error.response.data.message;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return 'Unable to load loans.';
}

function dateText(value?: string) {
  if (!value) return '—';
  const text = value.slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(`${text}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.valueOf())
    ? '—'
    : date.toLocaleDateString('en-IN');
}

function moneyText(value?: string | number) {
  const amount = Number(value || 0);
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(value: unknown) {
  return String(value ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stickerHtml(
  loans: Loan[],
  shopNames: Map<string, string>,
  paper: Paper,
  width: number,
  height: number,
) {
  const pageRule =
    paper === 'a4'
      ? '@page{size:A4 portrait;margin:8mm}'
      : `@page{size:${width}mm ${height}mm;margin:0}`;
  const cardMarkup = loans
    .map(
      loan => `<article class="sticker">
        <p><strong>Shop Name:</strong> ${escapeHtml(loan.shop_name || loan.gold_shop_name || shopNames.get(String(loan.id)) || '—')}</p>
        <p><strong>Loan No:</strong> ${escapeHtml(loan.loan_number || loan.id)}</p>
        <p><strong>Name:</strong> ${escapeHtml(loan.customer_name || 'Unknown customer')}</p>
        <p><strong>Phone:</strong> ${escapeHtml(loan.customer_mobile || '—')}</p>
        <p class="dates"><span><strong>Start:</strong> ${escapeHtml(dateText(loan.loan_date))}</span>
        <span><strong>End:</strong> ${escapeHtml(dateText(loan.maturity_date))}</span></p>
      </article>`,
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${pageRule}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Arial,sans-serif}
    .sheet{display:grid;grid-template-columns:${paper === 'a4' ? `repeat(auto-fill,${width}mm)` : `${width}mm`};gap:2mm;align-content:start}
    .sticker{display:flex;flex-direction:column;justify-content:center;gap:.8mm;width:${width}mm;height:${height}mm;overflow:hidden;padding:2.5mm;border:.25mm solid #cbd5e1;border-radius:1.5mm;break-inside:avoid;page-break-inside:avoid}
    p{margin:0;overflow:hidden;text-overflow:ellipsis;line-height:1;white-space:nowrap;font-size:9pt}
    strong{color:#111;font-weight:800}
    .dates{display:flex;gap:2mm}
    ${paper === 'thermal' ? '.sticker{page-break-after:always;break-after:page}.sticker:last-child{page-break-after:auto;break-after:auto}' : ''}
  </style></head><body><main class="sheet">${cardMarkup}</main></body></html>`;
}

export default function LoanStickerPrint({
  onBack,
  sectionLabel = 'Loan Management',
}: Props) {
  const { showAlert } = useCustomAlert();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [shopNames, setShopNames] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [mode, setMode] = useState<'customer' | 'all'>('customer');
  const [customerId, setCustomerId] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [paper, setPaper] = useState<Paper>('a4');
  const [width, setWidth] = useState('70');
  const [height, setHeight] = useState('25');
  const [busyAction, setBusyAction] = useState<'print' | 'share' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    const loadStickerData = async () => {
      try {
        const loansResponse = await api.get('/loans');
        if (!Array.isArray(loansResponse.data)) {
          throw new Error('The server returned an invalid loan list.');
        }

        const firstReportResponse = await api.get<unknown>('/reports', {
          params: { type: 'all', page: 1, pageSize: 100 },
        });
        const firstReport = firstReportResponse.data;
        if (
          typeof firstReport !== 'object' ||
          firstReport === null ||
          !('rows' in firstReport) ||
          !Array.isArray(firstReport.rows)
        ) {
          throw new Error('The server returned invalid shop names for loans.');
        }
        const firstPage = firstReport as LoanShopReportPage;
        const totalPages = Number(firstPage.pagination?.totalPages) || 1;
        if (!Number.isInteger(totalPages) || totalPages < 1) {
          throw new Error('The server returned invalid loan report pagination.');
        }
        const remainingResponses =
          totalPages > 1
            ? await Promise.all(
                Array.from({ length: totalPages - 1 }, (_, index) =>
                  api.get<unknown>('/reports', {
                    params: {
                      type: 'all',
                      page: index + 2,
                      pageSize: 100,
                    },
                  }),
                ),
              )
            : [];
        const reportPages = [
          firstPage,
          ...remainingResponses.map(response => {
            const page = response.data;
            if (
              typeof page !== 'object' ||
              page === null ||
              !('rows' in page) ||
              !Array.isArray(page.rows)
            ) {
              throw new Error('The server returned invalid shop names for loans.');
            }
            return page as LoanShopReportPage;
          }),
        ];
        const nextShopNames = new Map<string, string>();
        reportPages.forEach(page => {
          page.rows.forEach(row => {
            if (
              typeof row !== 'object' ||
              row === null ||
              Array.isArray(row)
            ) {
              return;
            }
            if (
              row.id != null &&
              typeof row.shop_name === 'string' &&
              row.shop_name.trim()
            ) {
              nextShopNames.set(String(row.id), row.shop_name.trim());
            }
          });
        });
        if (active) {
          setLoans(loansResponse.data as Loan[]);
          setShopNames(nextShopNames);
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('[LoanStickerPrint] Could not load sticker data:', error);
        }
        if (active) setLoadError(getErrorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadStickerData();
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const customers = useMemo(() => {
    const byId = new Map<string, Customer>();
    loans.forEach(loan => {
      if (loan.customer_id == null) return;
      const id = String(loan.customer_id);
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          name: loan.customer_name || 'Unknown customer',
          mobile: loan.customer_mobile || '',
        });
      }
    });
    return [...byId.values()].sort((first, second) =>
      first.name.localeCompare(second.name),
    );
  }, [loans]);

  const customerLoans = useMemo(
    () =>
      mode === 'all'
        ? loans
        : loans.filter(loan => String(loan.customer_id) === customerId),
    [customerId, loans, mode],
  );
  const visibleLoans = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customerLoans;
    return customerLoans.filter(loan =>
      [
        loan.loan_number,
        loan.customer_name,
        loan.customer_mobile,
        loan.jewellery_type,
      ].some(value => String(value || '').toLowerCase().includes(query)),
    );
  }, [customerLoans, search]);
  const selectedLoans = useMemo(() => {
    const selected = new Set(selectedIds);
    return loans.filter(loan => selected.has(String(loan.id)));
  }, [loans, selectedIds]);
  const allVisibleSelected =
    visibleLoans.length > 0 &&
    visibleLoans.every(loan => selectedIds.includes(String(loan.id)));

  const changeMode = (nextMode: 'customer' | 'all') => {
    setMode(nextMode);
    setCustomerId('');
    setSearch('');
    setSelectedIds([]);
    setPreviewOpen(false);
  };

  const toggleLoan = (id: number | string) => {
    const value = String(id);
    setSelectedIds(current =>
      current.includes(value)
        ? current.filter(item => item !== value)
        : [...current, value],
    );
  };

  const toggleVisible = () => {
    const visibleIds = new Set(visibleLoans.map(loan => String(loan.id)));
    setSelectedIds(current =>
      allVisibleSelected
        ? current.filter(id => !visibleIds.has(id))
        : [...new Set([...current, ...visibleIds])],
    );
  };

  const createPdf = useCallback(async () => {
    if (selectedLoans.length === 0) {
      throw new Error('Select at least one loan to create sticker labels.');
    }
    const stickerWidth = Math.min(100, Math.max(50, Number(width) || 50));
    const stickerHeight = Math.min(70, Math.max(20, Number(height) || 20));
    const pdf = await generatePDF({
      html: stickerHtml(
        selectedLoans,
        shopNames,
        paper,
        stickerWidth,
        stickerHeight,
      ),
      fileName: 'loan-identification-stickers',
      shouldPrintBackgrounds: true,
      ...(paper === 'thermal'
        ? {
            width: (stickerWidth * 72) / 25.4,
            height: (stickerHeight * 72) / 25.4,
          }
        : {}),
    });
    if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
      throw new Error('The loan sticker PDF could not be generated.');
    }
    return pdf.filePath;
  }, [height, paper, selectedLoans, shopNames, width]);

  const handlePrint = async () => {
    setBusyAction('print');
    try {
      const filePath = await createPdf();
      await RNPrint.print({ filePath, jobName: 'Loan Identification Stickers' });
    } catch (error) {
      showAlert('Unable to print stickers', getErrorMessage(error), {
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSharePdf = async () => {
    setBusyAction('share');
    try {
      const filePath = await createPdf();
      await Share.open({
        title: 'Loan Identification Stickers',
        subject: 'Loan Identification Stickers',
        url: `file://${filePath}`,
        type: 'application/pdf',
        filename: 'loan-identification-stickers.pdf',
        failOnCancel: false,
      });
    } catch (error) {
      showAlert('Unable to create sticker PDF', getErrorMessage(error), {
        variant: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const numericDimension = (value: string, minimum: number, maximum: number) =>
    String(Math.min(maximum, Math.max(minimum, Number(value) || minimum)));

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Loan Sticker Print"
        sectionLabel={sectionLabel}
        onBack={() => {
          if (previewOpen) {
            setPreviewOpen(false);
            return;
          }
          onBack();
        }}
        backAccessibilityLabel={
          previewOpen
            ? 'Back to selection'
            : sectionLabel === 'More'
              ? 'Back to More'
              : 'Back to loans'
        }
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-8"
        keyboardShouldPersistTaps="handled">
        {!previewOpen ? (
          <>
            <View className="mb-4 rounded-2xl bg-[#EAF3EF] p-4">
              <Text className="text-sm font-extrabold text-[#173F35]">
                Loan Identification Sticker Print
              </Text>
              <Text className="mt-1 text-xs leading-5 text-[#6B7E76]">
                Choose loans, preview sticker layouts, then print or share a PDF.
              </Text>
            </View>

            <View className="mb-4 flex-row gap-3">
              {([
                ['customer', 'Particular Customer'],
                ['all', 'All Customers'],
              ] as const).map(([value, label]) => {
                const active = mode === value;
                return (
                  <Pressable
                    key={value}
                    testID={`sticker-mode-${value}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => changeMode(value)}
                    className={`min-h-[76px] flex-1 justify-center rounded-2xl border px-3 py-3 ${
                      active
                        ? 'border-[#07564B] bg-[#EAF3EF]'
                        : 'border-[#E8D596] bg-white'
                    }`}>
                    <Text className="text-sm font-extrabold text-[#173F35]">
                      {label}
                    </Text>
                    <Text className="mt-1 text-[11px] leading-4 text-[#6B7E76]">
                      {value === 'customer'
                        ? 'Select one customer and their loans.'
                        : 'Select loans across all customers.'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {mode === 'customer' ? (
              <CustomDropdown
                label="Select customer"
                value={customerId}
                placeholder="Choose customer"
                searchable
                options={customers.map(customer => ({
                  value: customer.id,
                  label: customer.mobile
                    ? `${customer.name} · ${customer.mobile}`
                    : customer.name,
                }))}
                onSelect={value => {
                  setCustomerId(value);
                  setSelectedIds([]);
                }}
              />
            ) : null}

            <CustomDropdown
              label="Paper"
              value={paper}
              options={PAPER_OPTIONS}
              onSelect={value => setPaper(value as Paper)}
            />

            <View className="mb-4 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#173F35]">
                  Sticker width (mm)
                </Text>
                <TextInput
                  accessibilityLabel="Sticker width (mm)"
                  keyboardType="number-pad"
                  value={width}
                  onChangeText={value => setWidth(value.replace(/\D/g, ''))}
                  onBlur={() => setWidth(numericDimension(width, 50, 100))}
                  className="min-h-12 rounded-xl border border-[#E8D596] bg-white px-3.5 text-sm text-[#173F35]"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#173F35]">
                  Sticker height (mm)
                </Text>
                <TextInput
                  accessibilityLabel="Sticker height (mm)"
                  keyboardType="number-pad"
                  value={height}
                  onChangeText={value => setHeight(value.replace(/\D/g, ''))}
                  onBlur={() => setHeight(numericDimension(height, 20, 70))}
                  className="min-h-12 rounded-xl border border-[#E8D596] bg-white px-3.5 text-sm text-[#173F35]"
                />
              </View>
            </View>

            <View className="mb-3 flex-row items-center gap-2 rounded-xl border border-[#E8D596] bg-white px-3">
              <Search size={17} color="#6B7E76" />
              <TextInput
                accessibilityLabel="Search loan or customer"
                value={search}
                onChangeText={setSearch}
                placeholder="Search loan or customer"
                placeholderTextColor="#9AA6A1"
                className="min-h-12 flex-1 text-sm text-[#173F35]"
              />
            </View>

            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-xs font-semibold text-[#6B7E76]">
                {mode === 'customer' && !customerId
                  ? 'Choose a customer to view loans'
                  : `${visibleLoans.length} loan${visibleLoans.length === 1 ? '' : 's'} found`}
              </Text>
              <Pressable
                testID="sticker-toggle-visible"
                accessibilityRole="button"
                disabled={loading || visibleLoans.length === 0}
                onPress={toggleVisible}
                className="rounded-lg border border-[#07564B] px-3 py-2 disabled:opacity-40">
                <Text className="text-xs font-bold text-[#07564B]">
                  {allVisibleSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </Pressable>
            </View>

            {loading ? (
              <View className="items-center rounded-2xl border border-[#ECE7D8] bg-white px-5 py-8">
                <ActivityIndicator color="#07564B" />
                <Text className="mt-2 text-sm text-[#6B7E76]">
                  Loading loans...
                </Text>
              </View>
            ) : loadError ? (
              <View
                accessibilityRole="alert"
                className="items-center rounded-2xl border border-[#FECACA] bg-white px-5 py-6">
                <Text className="text-center text-sm font-semibold text-[#B42332]">
                  {loadError}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setLoadAttempt(attempt => attempt + 1)}
                  className="mt-3 rounded-xl bg-[#07564B] px-4 py-2.5">
                  <Text className="text-sm font-bold text-white">Retry</Text>
                </Pressable>
              </View>
            ) : visibleLoans.length === 0 ? (
              <View className="items-center rounded-2xl border border-[#ECE7D8] bg-white px-5 py-8">
                <Text className="text-center text-sm text-[#6B7E76]">
                  {mode === 'customer' && !customerId
                    ? 'Select a customer to view their loans.'
                    : 'No loans found.'}
                </Text>
              </View>
            ) : (
              <View className="overflow-hidden rounded-2xl border border-[#E8D596] bg-white">
                {visibleLoans.map((loan, index) => {
                  const checked = selectedIds.includes(String(loan.id));
                  return (
                    <Pressable
                      key={loan.id}
                      testID={`sticker-loan-${loan.id}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => toggleLoan(loan.id)}
                      className={`flex-row items-center gap-3 px-3 py-3 ${
                        index < visibleLoans.length - 1
                          ? 'border-b border-[#F0EBDD]'
                          : ''
                      }`}>
                      <View
                        className={`h-5 w-5 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#07564B] bg-[#07564B]'
                            : 'border-[#A8B5AE] bg-white'
                        }`}>
                        {checked ? <Check size={14} color="white" /> : null}
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-sm font-extrabold text-[#173F35]">
                          {loan.loan_number || `Loan ${loan.id}`} ·{' '}
                          {loan.customer_name || 'Unknown customer'}
                        </Text>
                        <Text
                          numberOfLines={2}
                          className="mt-1 text-xs leading-4 text-[#6B7E76]">
                          {loan.customer_mobile || '—'} ·{' '}
                          {dateText(loan.loan_date)} ·{' '}
                          {moneyText(loan.principal_amount)}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View className="mt-4 flex-row items-center justify-between border-t border-[#E8E3D7] pt-4">
              <Text className="text-sm font-semibold text-[#6B7E76]">
                {selectedIds.length} loan{selectedIds.length === 1 ? '' : 's'}{' '}
                selected
              </Text>
              <Pressable
                testID="sticker-preview"
                accessibilityRole="button"
                disabled={selectedLoans.length === 0}
                onPress={() => setPreviewOpen(true)}
                className="min-h-11 justify-center rounded-xl bg-[#064A41] px-4 disabled:opacity-40">
                <Text className="text-sm font-bold text-white">
                  Print Preview
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-3">
              <View className="flex-row items-center justify-end">
                <Text className="text-right text-xs font-semibold text-[#6B7E76]">
                  {selectedLoans.length} sticker
                  {selectedLoans.length === 1 ? '' : 's'} ·{' '}
                  {paper === 'a4' ? 'A4' : 'Thermal'} · {width} × {height} mm
                </Text>
              </View>
              <View className="mt-3 flex-row gap-2">
                <Pressable
                  testID="sticker-print-selected"
                  accessibilityRole="button"
                  disabled={busyAction !== null}
                  onPress={handlePrint}
                  className="min-h-11 flex-1 flex-row items-center justify-center rounded-xl border border-[#07564B] px-2 disabled:opacity-50">
                  {busyAction === 'print' ? (
                    <ActivityIndicator size="small" color="#07564B" />
                  ) : (
                    <Printer size={16} color="#07564B" />
                  )}
                  <Text className="ml-1.5 text-xs font-bold text-[#07564B]">
                    Print Selected
                  </Text>
                </Pressable>
                <Pressable
                  testID="sticker-download-pdf"
                  accessibilityRole="button"
                  disabled={busyAction !== null}
                  onPress={handleSharePdf}
                  className="min-h-11 flex-1 flex-row items-center justify-center rounded-xl bg-[#064A41] px-2 disabled:opacity-50">
                  {busyAction === 'share' ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Download size={16} color="white" />
                  )}
                  <Text className="ml-1.5 text-xs font-bold text-white">
                    Share PDF
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="rounded-2xl border border-[#D9DED9] bg-[#EEF0ED] p-3">
              {selectedLoans.map(loan => (
                <View
                  key={loan.id}
                  testID={`sticker-preview-card-${loan.id}`}
                  className="mb-2 min-h-[75px] justify-center overflow-hidden rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5"
                  style={{ width: `${width}mm` }}>
                  <Text
                    testID={`sticker-preview-shop-${loan.id}`}
                    numberOfLines={1}
                    className="text-[11px] text-[#173F35]">
                    <Text className="font-bold">Shop Name:</Text>{' '}
                    {loan.shop_name ||
                      loan.gold_shop_name ||
                      shopNames.get(String(loan.id)) ||
                      '—'}
                  </Text>
                  <Text
                    testID={`sticker-preview-loan-${loan.id}`}
                    numberOfLines={1}
                    className="mt-0.5 text-[11px] text-[#173F35]">
                    <Text className="font-bold">Loan No:</Text>{' '}
                    {loan.loan_number || loan.id}
                  </Text>
                  <Text
                    testID={`sticker-preview-name-${loan.id}`}
                    numberOfLines={1}
                    className="mt-0.5 text-[11px] text-[#173F35]">
                    <Text className="font-bold">Name:</Text>{' '}
                    {loan.customer_name || 'Unknown customer'}
                  </Text>
                  <Text
                    testID={`sticker-preview-phone-${loan.id}`}
                    numberOfLines={1}
                    className="mt-0.5 text-[11px] text-[#173F35]">
                    <Text className="font-bold">Phone:</Text>{' '}
                    {loan.customer_mobile || '—'}
                  </Text>
                  <Text
                    testID={`sticker-preview-dates-${loan.id}`}
                    numberOfLines={1}
                    className="mt-0.5 text-[11px] text-[#173F35]">
                    <Text className="font-bold">Start:</Text>{' '}
                    {dateText(loan.loan_date)} ·{' '}
                    <Text className="font-bold">End:</Text>{' '}
                    {dateText(loan.maturity_date)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
