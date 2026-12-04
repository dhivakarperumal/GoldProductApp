import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Download,
  FileSpreadsheet,
  FileText,
  Menu,
  Printer,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import Share, { Social } from 'react-native-share';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import DashboardMetricCard, {
  dashboardMetricPalettes,
} from '../Components/DashboardMetricCard';
import { DatePicker } from '../Loans/FormControls';
import {
  createAdminReportBundleCsvFile,
  formatReportCurrency,
  formatReportValue,
  generateAdminReportBundlePdf,
  getReportColumns,
  getReportSummaryCards,
  isDocumentSaveCancelled,
  REPORT_INITIAL_FILTERS,
  REPORT_PAGE_SIZE,
  REPORT_PAYMENT_METHODS,
  REPORT_TABS,
  reportBundleSummaryText,
  saveReportFileToDevice,
  type AdminReport,
  type AdminReportBundle,
  type ReportRow,
  type ReportType,
} from './adminReportActions';
type Props = {
  onBack: () => void;
  onViewLoan?: (loanId: number | string) => void;
  onViewBilling?: (billId: number | string) => void;
  onViewDealer?: () => void;
};

type Filters = typeof REPORT_INITIAL_FILTERS;
type ShareAction = 'pdf' | 'print' | 'whatsapp' | 'email' | 'copy';
type ExportKind = 'pdf' | 'excel' | null;
type ShareBusyAction = 'pdf' | 'print' | null;

const LOAN_STATUSES = [
  'Active',
  'Pending',
  'Inactive',
  'Suspended',
  'Overdue',
  'Completed',
];
const BILLING_STATUSES = ['Paid', 'Partial', 'Pending'];
const DEALER_STATUSES = ['Active', 'Inactive', 'On Hold'];
const CHART_COLORS = ['#0B806B', '#83CDB1', '#F4BB54', '#E36B67', '#64748B'];
const STATUS_COLORS: Record<string, { background: string; foreground: string }> = {
  Overdue: { background: '#FEE2E2', foreground: '#9F1239' },
  Completed: { background: '#DCFCE7', foreground: '#166534' },
  Released: { background: '#DCFCE7', foreground: '#166534' },
  Paid: { background: '#DCFCE7', foreground: '#166534' },
  Active: { background: '#DCFCE7', foreground: '#166534' },
  Pending: { background: '#FEF3C7', foreground: '#92400E' },
  Partial: { background: '#FEF3C7', foreground: '#92400E' },
  'On Hold': { background: '#FEF3C7', foreground: '#92400E' },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getErrorMessage(error: unknown): string {
  if (isRecord(error)) {
    const response = isRecord(error.response) ? error.response : null;
    const responseData = response && isRecord(response.data) ? response.data : null;
    if (typeof responseData?.message === 'string') return responseData.message;
    if (typeof error.message === 'string') return error.message;
  }
  return 'Reports could not be loaded. Please try again.';
}

function parseReportResponse(
  value: unknown,
  type: ReportType,
  filters: Filters,
): AdminReport {
  if (!isRecord(value) || !Array.isArray(value.rows) || !isRecord(value.summary)) {
    throw new TypeError('The server returned an invalid report.');
  }
  if (!value.rows.every(isRecord)) {
    throw new TypeError('The server returned invalid report records.');
  }
  const selectedTab = REPORT_TABS.find(tab => tab.id === type) || REPORT_TABS[0];
  const pagination = isRecord(value.pagination) ? value.pagination : {};
  return {
    type,
    title: typeof value.title === 'string' ? value.title : selectedTab.label,
    shopName: typeof value.shopName === 'string' ? value.shopName : undefined,
    startDate: filters.startDate,
    endDate: filters.endDate,
    rows: value.rows as ReportRow[],
    summary: value.summary,
    pagination: {
      page: Number(pagination.page) || filters.page,
      pageSize: Number(pagination.pageSize) || REPORT_PAGE_SIZE,
      totalRecords: Number(pagination.totalRecords) || 0,
      totalPages: Number(pagination.totalPages) || 0,
    },
  };
}

function statusOf(row: ReportRow, type: ReportType): string {
  const status = type === 'billing'
    ? row.payment_status
    : type === 'dealer'
      ? row.status
      : row.report_status || row.loan_status;
  return status == null || status === '' ? 'Unknown' : String(status);
}

function StatusBadge({ status }: { status: string }) {
  const colors = STATUS_COLORS[status] || {
    background: '#F1F5F9',
    foreground: '#475569',
  };
  return (
    <Text
      className="self-start rounded-full px-2.5 py-1 text-[10px] font-bold"
      style={{ backgroundColor: colors.background, color: colors.foreground }}>
      {status}
    </Text>
  );
}

function FilterChipGroup({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onSelect: (value: string) => void;
}) {
  return (
    <View className="mb-5">
      <Text className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#52645F]">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map(option => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              testID={`admin-report-filter-option-${label
                .toLowerCase()
                .replace(/\s+/g, '-')}-${option.value || 'all'}`}
              onPress={() => onSelect(option.value)}
              className={`rounded-full border px-3 py-2 ${
                selected
                  ? 'border-[#07564B] bg-[#07564B]'
                  : 'border-[#DDE6E0] bg-white'
              }`}>
              <Text
                className={`text-xs font-bold ${
                  selected ? 'text-white' : 'text-[#52645F]'
                }`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const SUMMARY_PALETTE_KEYS: (keyof typeof dashboardMetricPalettes)[] = [
  'active_gold_loans',
  'gold_stock_value',
  'today_collection',
  'completed_loans',
  'total_customers',
  'low_stock_products',
];

function FinancialChart({ report }: { report: AdminReport }) {
  const metrics = getReportSummaryCards(report.type, report.summary)
    .filter(metric => metric.kind === 'currency');
  const values = metrics.map(metric => Number(metric.value) || 0);
  const maxValue = Math.max(...values, 1);
  if (!metrics.length) {
    return (
      <Text className="py-8 text-center text-sm text-[#6B7E76]">
        No financial totals available.
      </Text>
    );
  }
  return (
    <View>
      {metrics.map((metric, index) => {
        const amount = Number(metric.value) || 0;
        const width = amount > 0 ? Math.max((amount / maxValue) * 100, 2) : 0;
        return (
          <View key={metric.label} className="mb-3">
            <View className="mb-1 flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-xs text-[#52645F]">{metric.label}</Text>
              <Text className="text-xs font-bold text-[#173F35]">
                {formatReportCurrency(metric.value)}
              </Text>
            </View>
            <View className="h-2.5 overflow-hidden rounded-full bg-[#EDF1EC]">
              <View
                className="h-full rounded-full"
                style={{ width: `${width}%`, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function StatusChart({ report }: { report: AdminReport }) {
  const counts = report.rows.reduce<Record<string, number>>((result, row) => {
    const status = statusOf(row, report.type);
    result[status] = (result[status] || 0) + 1;
    return result;
  }, {});
  const entries = Object.entries(counts);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (!total) {
    return (
      <Text className="py-8 text-center text-sm text-[#6B7E76]">
        No records to chart.
      </Text>
    );
  }
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <View className="flex-row items-center justify-center gap-4 py-1">
      <Svg width={112} height={112} viewBox="0 0 112 112">
        <Circle cx="56" cy="56" r={radius} fill="none" stroke="#EDF1EC" strokeWidth="13" />
        {entries.map(([status, count], index) => {
          const length = (count / total) * circumference;
          const segment = (
            <Circle
              key={status}
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke={CHART_COLORS[index % CHART_COLORS.length]}
              strokeWidth="13"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              rotation="-90"
              origin="56, 56"
            />
          );
          offset += length;
          return segment;
        })}
      </Svg>
      <View className="max-w-[55%] flex-1">
        {entries.map(([status, count], index) => (
          <View key={status} className="mb-2 flex-row items-center">
            <View
              className="mr-2 h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
            />
            <Text numberOfLines={1} className="flex-1 text-xs text-[#52645F]">
              {status}
            </Text>
            <Text className="ml-2 text-xs font-bold text-[#173F35]">{count}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ReportRecordCard({
  row,
  index,
  type,
  onPress,
}: {
  row: ReportRow;
  index: number;
  type: ReportType;
  onPress: () => void;
}) {
  const columns = getReportColumns(type);
  const statusKeys = new Set(['loan_status', 'payment_status', 'release_status', 'status']);
  const primaryKey = type === 'dealer'
    ? 'dealer_name'
    : type === 'billing'
      ? 'invoice_no'
      : 'loan_number';
  const primary = row[primaryKey];
  const secondary = type === 'dealer'
    ? row.dealer_code
    : type === 'billing'
      ? row.customer_name
      : row.customer_name;
  const RecordIcon = type === 'dealer'
    ? Building2
    : type === 'billing'
      ? FileText
      : BarChart3;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${String(primary || `record ${index + 1}`)}`}
      onPress={onPress}
      testID={`admin-report-row-${String(row.id ?? row.payment_id ?? index)}`}
      className="mb-3 overflow-hidden rounded-[20px] border border-[#E8D596] bg-white shadow-sm">
      <View className="flex-row items-center bg-[#F4F7F4] p-3">
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-[#07564B]">
          <RecordIcon size={19} color="#EAD78A" />
        </View>
        <View className="mr-2 min-w-0 flex-1">
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#8A8F8B]">
            {type === 'dealer' ? 'Dealer account' : type === 'billing' ? 'Billing record' : 'Loan account'}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-sm font-extrabold text-[#173F35]">
            {String(primary || secondary || `Record ${index + 1}`)}
          </Text>
          {secondary && secondary !== primary ? (
            <Text numberOfLines={1} className="mt-0.5 text-xs text-[#6B7E76]">
              {String(secondary)}
            </Text>
          ) : null}
        </View>
        <StatusBadge status={statusOf(row, type)} />
      </View>
      <View className="p-3">
        <View className="flex-row flex-wrap justify-between">
          {columns.filter(column => !statusKeys.has(column.key)).map(column => (
            <View
              key={column.key}
              className={`mb-2 min-h-[58px] w-[48%] justify-center rounded-xl border p-2.5 ${
                column.total
                  ? 'border-[#DDEBE3] bg-[#F1F8F3]'
                  : 'border-[#E6E9E3] bg-[#FAFAF8]'
              }`}>
              <Text
                numberOfLines={2}
                className="text-[9px] font-bold uppercase tracking-wide text-[#8A8F8B]">
                {column.label}
              </Text>
              <Text
                numberOfLines={2}
                className={`mt-1 text-xs ${
                  column.total ? 'font-extrabold text-[#07564B]' : 'font-semibold text-[#52645F]'
                }`}>
                {formatReportValue(row, column)}
              </Text>
            </View>
          ))}
        </View>
        <View className="mt-1 flex-row items-center justify-end rounded-lg bg-[#EAF3EF] px-3 py-2">
          <Text className="mr-1 text-xs font-bold text-[#07564B]">View details</Text>
          <ChevronRight size={15} color="#07564B" />
        </View>
      </View>
    </Pressable>
  );
}

export default function AdminReports({
  onBack,
  onViewLoan,
  onViewBilling,
  onViewDealer,
}: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<ReportType>('all');
  const [filters, setFilters] = useState<Filters>({ ...REPORT_INITIAL_FILTERS });
  const [draftFilters, setDraftFilters] = useState<Filters>({ ...REPORT_INITIAL_FILTERS });
  const [searchInput, setSearchInput] = useState('');
  const [report, setReport] = useState<AdminReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [exporting, setExporting] = useState<ExportKind>(null);
  const [shareBusyAction, setShareBusyAction] = useState<ShareBusyAction>(null);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [reportTypesOpen, setReportTypesOpen] = useState(false);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setFilters(current => current.search === searchInput
        ? current
        : { ...current, search: searchInput, page: 1 });
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const loadReport = async () => {
      setLoading(true);
      setError('');
      setReport(null);
      try {
        const response = await api.get('/reports', {
          params: {
            type: activeTab,
            ...filters,
            pageSize: REPORT_PAGE_SIZE,
          },
          signal: controller.signal,
        });
        const parsed = parseReportResponse(response.data, activeTab, filters);
        if (!controller.signal.aborted) setReport(parsed);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(requestError));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadReport();
    return () => controller.abort();
  }, [activeTab, filters, retry]);

  const updateFilter = useCallback((key: keyof Filters, value: string | number) => {
    setFilters(current => ({
      ...current,
      [key]: value,
      page: key === 'page' ? Number(value) : 1,
    }));
  }, []);

  const changeTab = (nextTab: ReportType) => {
    setActiveTab(nextTab);
    setFilters(current => ({
      ...current,
      status: '',
      paymentMethod: '',
      page: 1,
    }));
    setReportTypesOpen(false);
    setShareMenuOpen(false);
  };

  const openReportFilters = () => {
    setDraftFilters({ ...filters, search: searchInput });
    setFilterSheetVisible(true);
  };

  const updateDraftFilter = (key: keyof Filters, value: string | number) => {
    setDraftFilters(current => ({
      ...current,
      [key]: value,
      page: 1,
    }));
  };

  const applyReportFilters = () => {
    setFilters({ ...draftFilters, search: searchInput, page: 1 });
    setFilterSheetVisible(false);
  };

  const resetDraftFilters = () => {
    setDraftFilters({ ...REPORT_INITIAL_FILTERS, search: searchInput });
  };

  const selectedTab = REPORT_TABS.find(tab => tab.id === activeTab) || REPORT_TABS[0];
  const SelectedTabIcon = selectedTab.icon;
  const summaryCards = useMemo(
    () => getReportSummaryCards(activeTab, report?.summary || {}),
    [activeTab, report?.summary],
  );
  const pageRows = report?.rows || [];
  const totalPages = report?.pagination?.totalPages || 0;
  const statusOptions = activeTab === 'billing'
    ? BILLING_STATUSES
    : activeTab === 'dealer'
      ? DEALER_STATUSES
      : LOAN_STATUSES;
  const activeFilterCount = [
    filters.startDate !== '',
    filters.endDate !== '',
    filters.status !== '',
    activeTab === 'billing' && filters.paymentMethod !== '',
  ].filter(Boolean).length;

  const fetchAllFilteredReports = async (): Promise<AdminReportBundle> => {
    const exportFilters: Filters = {
      ...filters,
      search: searchInput.trim(),
      status: '',
      paymentMethod: '',
      page: 1,
    };
    const reports = await Promise.all(REPORT_TABS.map(async tab => {
      const first = await api.get('/reports', {
        params: {
          type: tab.id,
          ...exportFilters,
          pageSize: 100,
        },
      });
      const firstPageReport = parseReportResponse(first.data, tab.id, exportFilters);
      const totalExportPages = Math.max(1, firstPageReport.pagination?.totalPages || 0);
      const allRows = [...firstPageReport.rows];
      for (let page = 2; page <= totalExportPages; page += 1) {
        const response = await api.get('/reports', {
          params: {
            type: tab.id,
            ...exportFilters,
            page,
            pageSize: 100,
          },
        });
        const nextPage = parseReportResponse(response.data, tab.id, {
          ...exportFilters,
          page,
        });
        allRows.push(...nextPage.rows);
      }
      return {
        ...firstPageReport,
        title: tab.label,
        rows: allRows,
        pagination: {
          ...firstPageReport.pagination,
          totalRecords: firstPageReport.pagination?.totalRecords ?? allRows.length,
          totalPages: totalExportPages,
        },
      };
    }));
    return {
      title: 'All Reports',
      shopName: reports.find(item => item.shopName)?.shopName,
      startDate: filters.startDate,
      endDate: filters.endDate,
      reports,
    };
  };

  const saveReportPdf = async () => {
    setExporting('pdf');
    try {
      const allReports = await fetchAllFilteredReports();
      const filePath = await generateAdminReportBundlePdf(allReports);
      const fileName = `gold-shop-all-reports-${new Date().toISOString().slice(0, 10)}.pdf`;
      const savedFileName = await saveReportFileToDevice(
        filePath,
        fileName,
        'application/pdf',
      );
      showAlert('Report saved', `${savedFileName} was saved to your selected location.`, {
        variant: 'success',
      });
    } catch (actionError) {
      if (!isDocumentSaveCancelled(actionError)) {
        showAlert('Could not save report', getErrorMessage(actionError), { variant: 'error' });
      }
    } finally {
      setExporting(null);
    }
  };

  const saveReportExcel = async () => {
    setExporting('excel');
    try {
      const allReports = await fetchAllFilteredReports();
      const { filePath, fileName } = await createAdminReportBundleCsvFile(allReports);
      const savedFileName = await saveReportFileToDevice(filePath, fileName, 'text/csv');
      showAlert('Report saved', `${savedFileName} was saved to your selected location.`, {
        variant: 'success',
      });
    } catch (actionError) {
      if (!isDocumentSaveCancelled(actionError)) {
        showAlert('Could not save report', getErrorMessage(actionError), { variant: 'error' });
      }
    } finally {
      setExporting(null);
    }
  };

  const sharePdf = async (print: boolean) => {
    setShareBusyAction(print ? 'print' : 'pdf');
    setShareMenuOpen(false);
    try {
      const allReports = await fetchAllFilteredReports();
      const filePath = await generateAdminReportBundlePdf(allReports);
      if (print) {
        const RNPrint = (await import('react-native-print')).default;
        await RNPrint.print({
          filePath,
          jobName: `${allReports.title} - ${allReports.shopName || 'Gold Shop'}`,
        });
      } else {
        await Share.open({
          title: `${allReports.title} PDF`,
          subject: `${allReports.title} - ${allReports.shopName || 'Gold Shop'}`,
          message: reportBundleSummaryText(allReports),
          url: `file://${filePath}`,
          type: 'application/pdf',
          failOnCancel: false,
        });
      }
    } catch (actionError) {
      showAlert(
        print ? 'Could not print report' : 'Could not share report PDF',
        getErrorMessage(actionError),
        { variant: 'error' },
      );
    } finally {
      setShareBusyAction(null);
    }
  };

  const shareText = async (action: Exclude<ShareAction, 'pdf' | 'print'>) => {
    if (!report) return;
    setShareMenuOpen(false);
    try {
      const allReports = await fetchAllFilteredReports();
      const message = reportBundleSummaryText(allReports);
      if (action === 'whatsapp') {
        await Share.shareSingle({
          social: Social.Whatsapp,
          message,
          title: `${report.title} summary`,
        });
      } else {
        await Share.open({
          title: action === 'email'
            ? `Email ${allReports.title}`
            : 'Copy/share all reports summary',
          subject: `${report.title} - ${report.shopName || 'Gold Shop'}`,
          message,
          failOnCancel: false,
        });
      }
    } catch (actionError) {
      showAlert('Could not share report summary', getErrorMessage(actionError), { variant: 'error' });
    }
  };

  const openRow = (row: ReportRow) => {
    if (activeTab === 'dealer') {
      onViewDealer?.();
      return;
    }
    const recordId = row.id;
    if ((typeof recordId !== 'number' && typeof recordId !== 'string') || recordId === '') {
      showAlert('Record unavailable', 'This report row does not include a record ID.', {
        variant: 'error',
      });
      return;
    }
    if (activeTab === 'billing') {
      onViewBilling?.(recordId);
      return;
    }
    onViewLoan?.(recordId);
  };

  const handleSummaryPress = (index: number) => {
    if (activeTab === 'billing' && index === 3) {
      updateFilter('status', 'Pending');
      return;
    }
    if (['active', 'pending', 'overdue', 'completed'].includes(activeTab) && index === 0) {
      changeTab(activeTab);
    }
  };

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader title="Reports" sectionLabel="Admin insights" onBack={onBack} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => setRetry(current => current + 1)}
            tintColor="#07564B"
          />
        }>
        <View className="mb-4 overflow-hidden rounded-2xl bg-[#07564B] p-4 shadow-sm">
          <View className="mb-1 flex-row items-center">
            <BarChart3 size={15} color="#DDF3E9" />
            <Text className="ml-2 text-[10px] font-extrabold uppercase tracking-[1.4px] text-[#DDF3E9]">
              Financial insights
            </Text>
          </View>
          <Text className="text-2xl font-black text-white">Admin Reports</Text>
          <Text className="mt-1 text-xs leading-5 text-[#E6F3ED]">
            Explore verified loan, billing, and dealer account records.
          </Text>
          <View className="mt-4 flex-row gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save all reports as PDF"
              disabled={!report || loading || exporting !== null || shareBusyAction !== null}
              onPress={() => saveReportPdf()}
              className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl bg-white px-2 disabled:opacity-50">
              {exporting === 'pdf' ? (
                <ActivityIndicator size="small" color="#07564B" />
              ) : (
                <FileText size={16} color="#07564B" />
              )}
              <Text className="ml-1.5 text-xs font-bold text-[#07564B]">PDF</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save all reports as Excel-compatible CSV"
              disabled={!report || loading || exporting !== null || shareBusyAction !== null}
              onPress={() => saveReportExcel()}
              className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl bg-white px-2 disabled:opacity-50">
              {exporting === 'excel' ? (
                <ActivityIndicator size="small" color="#07564B" />
              ) : (
                <FileSpreadsheet size={16} color="#07564B" />
              )}
              <Text className="ml-1.5 text-xs font-bold text-[#07564B]">Excel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open report sharing options"
              disabled={!report || loading || exporting !== null || shareBusyAction !== null}
              onPress={() => setShareMenuOpen(true)}
              className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl border border-white/40 bg-white/10 px-2 disabled:opacity-50">
              <Share2 size={15} color="white" />
              <Text className="ml-1.5 text-xs font-bold text-white">Share</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          testID="admin-report-types-button"
          accessibilityRole="button"
          accessibilityLabel={`Choose report type, ${selectedTab.label} selected`}
          onPress={() => setReportTypesOpen(true)}
          className="mb-3 min-h-12 flex-row items-center justify-between rounded-2xl border border-[#E6E9E3] bg-white px-4 shadow-sm">
          <View className="flex-row items-center">
            <SelectedTabIcon size={18} color="#07564B" />
            <Text className="ml-2 text-sm font-extrabold text-[#173F35]">
              {selectedTab.label}
            </Text>
          </View>
          <Menu size={19} color="#07564B" />
        </Pressable>

        <View className="mb-4 min-h-12 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-3 shadow-sm">
          <Search size={18} color="#A77B15" />
          <TextInput
            accessibilityLabel="Search reports"
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={activeTab === 'dealer'
              ? 'Search dealer name or code'
              : 'Search customer, mobile or ID'}
            placeholderTextColor="#9AA6A1"
            returnKeyType="search"
            className="min-h-12 flex-1 px-3 text-sm text-[#173F35]"
            testID="admin-report-search"
          />
          {searchInput ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear report search"
              onPress={() => setSearchInput('')}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-xl border border-[#E8D596] bg-white">
              <X size={17} color="#6B7E76" />
            </Pressable>
          ) : null}
          <Pressable
            testID="admin-report-filter-button"
            accessibilityRole="button"
            accessibilityLabel={
              activeFilterCount > 0
                ? `Open report filters, ${activeFilterCount} active`
                : 'Open report filters'
            }
            onPress={openReportFilters}
            className="ml-1 h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EF]">
            <SlidersHorizontal size={19} color="#07564B" />
            {activeFilterCount > 0 ? (
              <View className="absolute -right-1 -top-1 min-w-4 items-center rounded-full bg-[#B8860B] px-1">
                <Text className="text-[9px] font-bold text-white">{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <View
          accessibilityLabel={`${selectedTab.label} summary`}
          className="mb-1 flex-row flex-wrap justify-between">
          {summaryCards.map((card, index) => (
            <Pressable
              key={card.label}
              accessibilityRole="button"
              accessibilityLabel={`${card.label}: ${
                card.kind === 'currency'
                  ? formatReportCurrency(card.value)
                  : (Number(card.value) || 0).toLocaleString('en-IN')
              }`}
              onPress={() => handleSummaryPress(index)}
              testID={`admin-report-summary-card-${index}`}
              className="mb-3 w-[48%]">
              <DashboardMetricCard
                id={`report-${activeTab}-${index}`}
                label={card.label}
                value={loading
                  ? '...'
                  : card.kind === 'currency'
                    ? formatReportCurrency(card.value)
                    : (Number(card.value) || 0).toLocaleString('en-IN')}
                icon={card.icon}
                palette={dashboardMetricPalettes[
                  SUMMARY_PALETTE_KEYS[index % SUMMARY_PALETTE_KEYS.length]
                ]}
                className="w-full"
              />
            </Pressable>
          ))}
        </View>

        <View
          testID="admin-report-financial-overview"
          className="mb-4 overflow-hidden rounded-[24px] border border-[#E8D596] bg-white shadow-sm">
          <View className="flex-row items-center bg-[#07564B] px-4 py-3.5">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <BarChart3 size={19} color="#EAD78A" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-extrabold text-white">Financial overview</Text>
              <Text className="mt-0.5 text-[10px] text-[#D7EAE1]">
                Totals for this report and its filters
              </Text>
            </View>
          </View>
          <View className="p-4">
            {loading && !report ? (
              <ActivityIndicator color="#07564B" />
            ) : report ? (
              <FinancialChart report={report} />
            ) : (
              <Text className="py-6 text-center text-sm text-[#6B7E76]">
                Financial totals are unavailable.
              </Text>
            )}
          </View>
        </View>

        <View
          testID="admin-report-status-distribution"
          className="mb-4 overflow-hidden rounded-[24px] border border-[#E8D596] bg-white shadow-sm">
          <View className="flex-row items-center bg-[#07564B] px-4 py-3.5">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <CircleAlert size={19} color="#EAD78A" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-extrabold text-white">Status distribution</Text>
              <Text className="mt-0.5 text-[10px] text-[#D7EAE1]">
                Record status on this page
              </Text>
            </View>
          </View>
          <View className="p-4">
            {loading && !report ? (
              <ActivityIndicator color="#07564B" />
            ) : report ? (
              <StatusChart report={report} />
            ) : (
              <Text className="py-6 text-center text-sm text-[#6B7E76]">
                Status distribution is unavailable.
              </Text>
            )}
          </View>
        </View>

        <View className="overflow-hidden rounded-2xl border border-[#E6E9E3] bg-white shadow-sm">
          <View className="border-b border-[#F1F2EE] px-4 py-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <Text className="text-base font-black text-[#173F35]">{selectedTab.label}</Text>
                <View className="mt-1 flex-row items-center">
                  <Building2 size={13} color="#6B7E76" />
                  <Text numberOfLines={1} className="ml-1.5 flex-1 text-xs text-[#6B7E76]">
                    {report?.shopName || 'Loading authorized shop scope'}
                  </Text>
                </View>
              </View>
              <Text className="rounded-full bg-[#EAF3EF] px-2.5 py-1.5 text-[10px] font-bold text-[#07564B]">
                {report?.pagination?.totalRecords ?? 0} records
              </Text>
            </View>
          </View>

          {error ? (
            <View className="items-center px-5 py-10">
              <CircleAlert size={28} color="#BE123C" />
              <Text className="mt-3 text-center font-bold text-[#173F35]">
                Could not load this report
              </Text>
              <Text className="mt-1 text-center text-sm text-[#6B7E76]">{error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRetry(current => current + 1)}
                className="mt-4 min-h-10 flex-row items-center rounded-xl bg-[#07564B] px-4">
                <RefreshCw size={15} color="white" />
                <Text className="ml-2 text-sm font-bold text-white">Try again</Text>
              </Pressable>
            </View>
          ) : loading && !report ? (
            <View className="p-4">
              <AdminLoadingSkeleton variant="list" count={3} />
            </View>
          ) : pageRows.length === 0 ? (
            <View className="items-center px-5 py-12">
              <FileText size={30} color="#B5C0BA" />
              <Text className="mt-3 font-bold text-[#173F35]">
                No records match these filters
              </Text>
              <Text className="mt-1 text-center text-sm text-[#6B7E76]">
                Try clearing one or more filters to see available records.
              </Text>
            </View>
          ) : (
            <View className="p-3">
              {pageRows.map((row, index) => (
                <ReportRecordCard
                  key={`${String(row.id ?? 'row')}-${String(row.payment_id ?? index)}`}
                  row={row}
                  index={index}
                  type={activeTab}
                  onPress={() => openRow(row)}
                />
              ))}
            </View>
          )}

          {!error && totalPages > 0 ? (
            <View className="flex-row flex-wrap items-center justify-between gap-3 border-t border-[#F1F2EE] px-4 py-3.5">
              <Text className="text-xs font-medium text-[#6B7E76]">
                Page {filters.page} of {totalPages} · {report?.pagination?.totalRecords ?? 0} records
              </Text>
              <View className="flex-row gap-2">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous report page"
                  accessibilityState={{ disabled: filters.page <= 1 || loading }}
                  disabled={filters.page <= 1 || loading}
                  onPress={() => updateFilter('page', filters.page - 1)}
                  className="min-h-9 flex-row items-center rounded-lg border border-[#E6E9E3] px-3 disabled:opacity-40">
                  <ChevronLeft size={15} color="#52645F" />
                  <Text className="ml-1 text-xs font-bold text-[#52645F]">Previous</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next report page"
                  accessibilityState={{ disabled: filters.page >= totalPages || loading }}
                  disabled={filters.page >= totalPages || loading}
                  onPress={() => updateFilter('page', filters.page + 1)}
                  className="min-h-9 flex-row items-center rounded-lg border border-[#E6E9E3] px-3 disabled:opacity-40">
                  <Text className="mr-1 text-xs font-bold text-[#52645F]">Next</Text>
                  <ChevronRight size={15} color="#52645F" />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {activeTab === 'billing' ? (
          <View className="mt-4 flex-row items-start rounded-xl border border-amber-200 bg-amber-50 p-3">
            <Download size={15} color="#92400E" />
            <Text className="ml-2 flex-1 text-xs leading-5 text-amber-900">
              Existing billing records are not linked to loan records. Loan ID is shown as “—”
              rather than inferred from a bill or transaction.
            </Text>
          </View>
        ) : activeTab === 'dealer' ? (
          <Text className="mt-4 text-xs leading-5 text-[#6B7E76]">
            Purchase and payment totals use the selected date range. Payable and receivable
            balances reflect each dealer’s full financial ledger; reversed payments are excluded.
          </Text>
        ) : (
          <Text className="mt-4 text-xs leading-5 text-[#6B7E76]">
            Collections and interest paid come from recorded loan renewal entries. Outstanding
            balances use the stored principal and the existing loan interest rules.
          </Text>
        )}
      </ScrollView>

      <Modal
        visible={reportTypesOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReportTypesOpen(false)}>
        <View className="flex-1 flex-row bg-black/40">
          <Pressable
            accessibilityLabel="Close report types sidebar"
            onPress={() => setReportTypesOpen(false)}
            className="absolute inset-0"
          />
          <View
            testID="admin-report-type-drawer"
            className="h-full w-[82%] max-w-[340px] bg-[#F8F7F2] shadow-xl">
            <View
              style={{ paddingTop: insets.top + 16 }}
              className="bg-[#07564B] px-4 pb-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-[10px] font-extrabold uppercase tracking-[1.4px] text-[#DDF3E9]">
                    Admin insights
                  </Text>
                  <Text className="mt-1 text-lg font-black text-white">Report types</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close report types sidebar"
                  onPress={() => setReportTypesOpen(false)}
                  className="h-9 w-9 items-center justify-center rounded-full bg-white/15">
                  <X size={18} color="white" />
                </Pressable>
              </View>
            </View>
            <ScrollView
              accessibilityRole="tablist"
              accessibilityLabel="Report types"
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) }}
              className="flex-1 px-3 py-3">
              {REPORT_TABS.map(({ id, label, icon: Icon }) => {
                const selected = id === activeTab;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => changeTab(id)}
                    testID={`admin-report-tab-${id}`}
                    className={`mb-2 min-h-12 flex-row items-center rounded-xl px-3 ${
                      selected ? 'bg-[#07564B]' : 'bg-white'
                    }`}>
                    <Icon size={17} color={selected ? '#FFFFFF' : '#52645F'} />
                    <Text
                      className={`ml-3 flex-1 text-sm font-bold ${
                        selected ? 'text-white' : 'text-[#52645F]'
                      }`}>
                      {label}
                    </Text>
                    {selected ? <ChevronRight size={16} color="white" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={filterSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheetVisible(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable
            accessibilityLabel="Close report filters"
            onPress={() => setFilterSheetVisible(false)}
            className="flex-1"
          />
          <View
            testID="admin-report-filters-sheet"
            className="max-h-[85%] overflow-hidden rounded-t-3xl bg-[#F8F7F2]">
            <View className="bg-[#07564B] px-4 pb-4 pt-3">
              <View className="mb-3 h-1 w-10 self-center rounded-full bg-white/40" />
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-lg font-extrabold text-white">Report filters</Text>
                  <Text className="mt-0.5 text-xs text-[#D7EAE1]">
                    Choose options, then apply to this report.
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close report filters"
                  onPress={() => setFilterSheetVisible(false)}
                  className="h-10 w-10 items-center justify-center rounded-full bg-white">
                  <X size={18} color="#07564B" />
                </Pressable>
              </View>
            </View>
            <ScrollView
              className="shrink"
              contentContainerClassName="px-4 pt-4"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled">
              <View className="flex-row gap-3">
                <View className="min-w-0 flex-1">
                  <DatePicker
                    label="Start date"
                    value={draftFilters.startDate}
                    maximumDate={null}
                    initialDate={new Date()}
                    onChange={value => updateDraftFilter('startDate', value)}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <DatePicker
                    label="End date"
                    value={draftFilters.endDate}
                    minimumDate={draftFilters.startDate
                      ? new Date(`${draftFilters.startDate}T00:00:00`)
                      : undefined}
                    maximumDate={null}
                    initialDate={new Date()}
                    onChange={value => updateDraftFilter('endDate', value)}
                  />
                </View>
              </View>
              <FilterChipGroup
                label="Status"
                value={draftFilters.status}
                options={[
                  { value: '', label: 'All statuses' },
                  ...statusOptions.map(status => ({ value: status, label: status })),
                ]}
                onSelect={value => updateDraftFilter('status', value)}
              />
              {activeTab === 'billing' ? (
                <FilterChipGroup
                  label="Payment method"
                  value={draftFilters.paymentMethod}
                  options={[
                    { value: '', label: 'All methods' },
                    ...REPORT_PAYMENT_METHODS.map(method => ({ value: method, label: method })),
                  ]}
                  onSelect={value => updateDraftFilter('paymentMethod', value)}
                />
              ) : null}
            </ScrollView>
            <View
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
              className="mt-2 flex-row gap-3 border-t border-[#E5E1D6] bg-white px-4 pb-3 pt-3">
              <Pressable
                accessibilityRole="button"
                onPress={resetDraftFilters}
                className="min-h-12 flex-1 items-center justify-center rounded-xl border border-[#07564B] bg-white">
                <Text className="text-sm font-bold text-[#07564B]">Reset</Text>
              </Pressable>
              <Pressable
                testID="admin-report-apply-filters"
                accessibilityRole="button"
                onPress={applyReportFilters}
                className="min-h-12 flex-[2] items-center justify-center rounded-xl bg-[#07564B]">
                <Text className="text-sm font-extrabold text-white">Apply filters</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={shareMenuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setShareMenuOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable
            accessibilityLabel="Close report sharing options"
            onPress={() => setShareMenuOpen(false)}
            className="flex-1"
          />
          <View className="rounded-t-3xl bg-white px-5 pb-8 pt-5">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="text-lg font-extrabold text-[#173F35]">Share report</Text>
                <Text className="mt-1 text-xs text-[#6B7E76]">
                  {report?.title || 'Admin report'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close report sharing options"
                onPress={() => setShareMenuOpen(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-[#F1F4F1]">
                <X size={18} color="#52645F" />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              testID="admin-report-share-all-pdf"
              disabled={shareBusyAction !== null}
              onPress={() => sharePdf(false)}
              className="min-h-12 flex-row items-center border-t border-[#F1F2EE]">
              <FileText size={18} color="#07564B" />
              <Text className="ml-3 text-sm font-semibold text-[#173F35]">
                Share all report details (PDF)
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              testID="admin-report-print-all"
              disabled={shareBusyAction !== null}
              onPress={() => sharePdf(true)}
              className="min-h-12 flex-row items-center border-t border-[#F1F2EE]">
              <Printer size={18} color="#07564B" />
              <Text className="ml-3 text-sm font-semibold text-[#173F35]">Print all reports</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={shareBusyAction !== null}
              onPress={() => shareText('whatsapp')}
              className="min-h-12 flex-row items-center border-t border-[#F1F2EE]">
              <Share2 size={18} color="#07564B" />
              <Text className="ml-3 text-sm font-semibold text-[#173F35]">WhatsApp summary</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={shareBusyAction !== null}
              onPress={() => shareText('email')}
              className="min-h-12 flex-row items-center border-t border-[#F1F2EE]">
              <Share2 size={18} color="#07564B" />
              <Text className="ml-3 text-sm font-semibold text-[#173F35]">Email summary</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              testID="admin-report-copy-summary"
              disabled={shareBusyAction !== null}
              onPress={() => shareText('copy')}
              className="min-h-12 flex-row items-center border-y border-[#F1F2EE]">
              <FileSpreadsheet size={18} color="#07564B" />
              <Text className="ml-3 text-sm font-semibold text-[#173F35]">
                Copy/share all reports summary
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
