import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  List,
  Plus,
  UserRound,
  Wallet,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import {
  CustomDropdown,
  DatePicker,
  Field,
  SubmitButton,
} from '../Loans/FormControls';
import { inventoryError } from '../Products/inventory';
import useKeyboardScroll from '../../Auth/useKeyboardScroll';

type Props = { onBack: () => void };
const styles = StyleSheet.create({
  floatingActionButtonLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 100,
  },
  floatingActionButton: { bottom: 20, zIndex: 100, elevation: 100 },
  transactionCard: {
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 9,
    elevation: 5,
  },
});

function transactionCardStyle(
  borderColor: string,
  glowColor: string,
) {
  return {
    ...styles.transactionCard,
    borderColor,
    shadowColor: glowColor,
  };
}
type DateRange = { preset: string; startDate: string; endDate: string };
type FundSummary = {
  opening_balance?: string | number;
  fund_added?: string | number;
  total_credit?: string | number;
  total_debit?: string | number;
  current_balance?: string | number;
};
type Transaction = {
  id: number | string;
  transaction_type: string;
  transaction_date: string;
  amount: string | number;
  payment_method?: string;
  admin_name?: string;
  description?: string;
  related_reference?: string;
  running_balance?: string | number;
};
type Entry = {
  transaction_type: string;
  transaction_date: string;
  amount: string;
  payment_method: string;
  description: string;
  related_reference: string;
};

const PAGE_SIZE = 20;
const TRANSACTION_TYPES = [
  { value: 'FUND_ADDED', label: 'Fund Added' },
  { value: 'CREDIT', label: 'Credit' },
  { value: 'DEBIT', label: 'Debit' },
];
const PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Cheque',
  'Other',
];

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDate(date);
}

function currency(value: unknown) {
  const amount = Number(value || 0);
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-IN');
}

function typeLabel(value: string) {
  return TRANSACTION_TYPES.find(type => type.value === value)?.label || value;
}

function emptyEntry(): Entry {
  return {
    transaction_type: 'FUND_ADDED',
    transaction_date: `${localDate(new Date())}T12:00`,
    amount: '',
    payment_method: 'Cash',
    description: '',
    related_reference: '',
  };
}

export function TimePickerField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(new Date());
  const insets = useSafeAreaInsets();

  const selectedTime = useMemo(() => {
    const [hours, minutes] = value.split(':').map(Number);
    const date = new Date();
    date.setHours(
      Number.isFinite(hours) ? hours : 12,
      Number.isFinite(minutes) ? minutes : 0,
      0,
      0,
    );
    return date;
  }, [value]);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selectedTime,
        mode: 'time',
        is24Hour: true,
        onChange: (event, date) => {
          if (event.type === 'set' && date) {
            onChange(
              `${String(date.getHours()).padStart(2, '0')}:${String(
                date.getMinutes(),
              ).padStart(2, '0')}`,
            );
          }
        },
      });
      return;
    }
    setDraft(selectedTime);
    setOpen(true);
  };

  return (
    <>
      <View className="mb-4">
        <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#52645F]">
          Time
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose time"
          onPress={openPicker}
          className="min-h-12 justify-center rounded-xl border border-[#E6E9E3] bg-white px-3.5 py-3"
        >
          <Text className="text-sm text-[#173F35]">{value}</Text>
        </Pressable>
      </View>
      {Platform.OS === 'ios' ? (
        <Modal
          transparent
          animationType="fade"
          visible={open}
          onRequestClose={() => setOpen(false)}
        >
          <View className="flex-1 items-center justify-center bg-black/40 px-5">
            <View
              style={{ paddingBottom: Math.max(insets.bottom, 24) }}
              className="w-full rounded-3xl bg-white p-5"
            >
              <Text className="mb-3 text-lg font-extrabold text-[#173F35]">
                Choose time
              </Text>
              <DateTimePicker
                value={draft}
                mode="time"
                display="spinner"
                onChange={(_event, date) => {
                  if (date) setDraft(date);
                }}
              />
              <View className="mt-4 flex-row justify-end gap-2">
                <Pressable
                  onPress={() => setOpen(false)}
                  className="rounded-xl bg-[#F3F4F1] px-4 py-3"
                >
                  <Text className="font-bold text-[#52645F]">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(
                      `${String(draft.getHours()).padStart(2, '0')}:${String(
                        draft.getMinutes(),
                      ).padStart(2, '0')}`,
                    );
                    setOpen(false);
                  }}
                  className="rounded-xl bg-[#07564B] px-4 py-3"
                >
                  <Text className="font-bold text-white">Confirm</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

export default function FundManagement({ onBack }: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const { scrollViewRef, onScroll, isKeyboardVisible } = useKeyboardScroll();
  const [summary, setSummary] = useState<FundSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [dateRange, setDateRange] = useState<DateRange>({
    preset: 'all',
    startDate: '',
    endDate: '',
  });
  const [preset, setPreset] = useState('all');
  const [customRange, setCustomRange] = useState({
    startDate: '',
    endDate: '',
  });
  const [transactionType, setTransactionType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [entry, setEntry] = useState<Entry>(emptyEntry());
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const params = {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      };
      const [summaryResponse, transactionResponse] = await Promise.all([
        api.get<FundSummary>('/funds/summary', { params }),
        api.get<{ transactions?: Transaction[]; total?: number }>(
          '/funds/transactions',
          {
            params: {
              ...params,
              page,
              page_size: PAGE_SIZE,
              transaction_type: transactionType,
              search: search.trim(),
            },
          },
        ),
      ]);
      if (!Array.isArray(transactionResponse.data.transactions)) {
        throw new Error(
          'The server returned an invalid fund transaction list.',
        );
      }
      setSummary(summaryResponse.data);
      setTransactions(transactionResponse.data.transactions);
      setTotal(Number(transactionResponse.data.total) || 0);
    } catch (error) {
      setLoadError(inventoryError(error));
      if (__DEV__)
        console.warn('[FundManagement] Could not load fund data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dateRange, page, search, transactionType]);

  useEffect(() => {
    const timer = setTimeout(loadData, 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, total);
  const statCards = [
    {
      id: 'fund-opening',
      label: 'Opening Balance',
      value: summary?.opening_balance,
      detail: 'Opening ledger balance',
      icon: Wallet,
      palette: 'gold_stock_value' as const,
    },
    {
      id: 'fund-added',
      label: 'Fund Added',
      value: summary?.fund_added,
      detail: 'Funds added to ledger',
      icon: Plus,
      palette: 'total_customers' as const,
    },
    {
      id: 'fund-credits',
      label: 'Total Credits',
      value: summary?.total_credit,
      detail: 'Credit transactions',
      icon: ArrowDownLeft,
      palette: 'total_products' as const,
    },
    {
      id: 'fund-debits',
      label: 'Total Debits',
      value: summary?.total_debit,
      detail: 'Debit transactions',
      icon: ArrowUpRight,
      palette: 'low_stock_products' as const,
      trendUp: false,
    },
    {
      id: 'fund-available',
      label: 'Available Balance',
      value: summary?.current_balance,
      detail: 'Current ledger balance',
      icon: Wallet,
      palette: 'active_gold_loans' as const,
    },
    {
      id: 'fund-entry-count',
      label: 'Entries Found',
      value: total,
      detail: 'Matching fund entries',
      icon: List,
      palette: 'total_categories' as const,
    },
  ];

  const selectPreset = (value: string) => {
    setPreset(value);
    setPage(1);
    if (value === 'custom') return;
    const today = localDate(new Date());
    const ranges: Record<string, DateRange> = {
      all: { preset: 'all', startDate: '', endDate: '' },
      today: { preset: 'today', startDate: today, endDate: today },
      last7: { preset: 'last7', startDate: dateOffset(6), endDate: today },
      last30: { preset: 'last30', startDate: dateOffset(29), endDate: today },
      last90: { preset: 'last90', startDate: dateOffset(89), endDate: today },
    };
    setDateRange(ranges[value] || ranges.all);
  };

  const applyCustomRange = () => {
    if (
      !customRange.startDate ||
      !customRange.endDate ||
      customRange.startDate > customRange.endDate
    ) {
      showAlert('Invalid date range', 'Choose a valid start and end date.', {
        variant: 'warning',
      });
      return false;
    }
    setDateRange({ preset: 'custom', ...customRange });
    setPage(1);
    return true;
  };

  const saveEntry = async () => {
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showAlert('Invalid amount', 'Enter an amount greater than zero.', {
        variant: 'warning',
      });
      return;
    }
    if (!entry.description.trim() || entry.description.trim().length > 2000) {
      showAlert(
        'Description required',
        'Enter a description of up to 2,000 characters.',
        { variant: 'warning' },
      );
      return;
    }
    if (entry.related_reference.trim().length > 100) {
      showAlert(
        'Reference is too long',
        'The related reference must be 100 characters or fewer.',
        { variant: 'warning' },
      );
      return;
    }
    setSaving(true);
    try {
      const idempotencyKey = `${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2)}`;
      await api.post('/funds/transactions', {
        ...entry,
        transaction_date:
          entry.transaction_date.length === 16
            ? `${entry.transaction_date}:00`
            : entry.transaction_date,
        amount,
        idempotency_key: idempotencyKey,
      });
      setFormOpen(false);
      setEntry(emptyEntry());
      showAlert(
        'Fund entry recorded',
        'The transaction was added to your fund ledger.',
        { variant: 'success' },
      );
      setPage(1);
      await loadData();
    } catch (error) {
      showAlert('Could not save fund entry', inventoryError(error), {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const openEntryForm = () => {
    setEntry(emptyEntry());
    setFormOpen(true);
  };

  const renderTransaction = (transaction: Transaction, index: number) => {
    const isDebit = transaction.transaction_type === 'DEBIT';
    const isCredit = transaction.transaction_type === 'CREDIT';
    const isFundAdded = transaction.transaction_type === 'FUND_ADDED';
    const theme = isDebit
      ? {
          borderColor: '#E3A4A7',
          glowColor: '#C94B52',
          iconBackground: 'bg-[#FFF0F0]',
          iconColor: '#B42332',
          labelBackground: 'bg-[#FFF0F0]',
          labelColor: 'text-[#B42332]',
          amountColor: 'text-[#B42332]',
          descriptionBackground: 'bg-[#FFF9F8]',
          balanceBackground: 'bg-[#FBF3F3]',
        }
      : isCredit
      ? {
          borderColor: '#8DCBA5',
          glowColor: '#168653',
          iconBackground: 'bg-[#EAF7EF]',
          iconColor: '#087443',
          labelBackground: 'bg-[#EAF7EF]',
          labelColor: 'text-[#087443]',
          amountColor: 'text-[#087443]',
          descriptionBackground: 'bg-[#F5FBF7]',
          balanceBackground: 'bg-[#F2F8F4]',
        }
      : {
          borderColor: '#E6C966',
          glowColor: '#C79A2B',
          iconBackground: 'bg-[#FFF7DF]',
          iconColor: '#A77B15',
          labelBackground: 'bg-[#FFF7DF]',
          labelColor: 'text-[#8D6811]',
          amountColor: 'text-[#8D6811]',
          descriptionBackground: 'bg-[#FFFCF2]',
          balanceBackground: 'bg-[#FAF7EC]',
        };
    const amountSign = isDebit ? '−' : isCredit || isFundAdded ? '+' : '';
    return (
      <View
        key={String(transaction.id)}
        style={transactionCardStyle(
          theme.borderColor,
          theme.glowColor,
        )}
        className="mb-4 rounded-2xl border-2 bg-white"
      >
        <View className="p-4">
          <View className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1 flex-row items-center">
              <View
                className={`h-10 w-10 items-center justify-center rounded-full ${theme.iconBackground}`}
              >
                {isDebit ? (
                  <ArrowUpRight size={19} color={theme.iconColor} />
                ) : isCredit ? (
                  <ArrowDownLeft size={19} color={theme.iconColor} />
                ) : (
                  <Wallet size={19} color={theme.iconColor} />
                )}
              </View>
              <View className="ml-3 min-w-0 flex-1">
                <View
                  className={`self-start rounded-full px-2.5 py-1 ${theme.labelBackground}`}
                >
                  <Text
                    className={`text-[10px] font-extrabold uppercase tracking-wide ${theme.labelColor}`}
                  >
                    {typeLabel(transaction.transaction_type)}
                  </Text>
                </View>
                <Text className="mt-1 text-[10px] font-semibold text-[#52645F]">
                  Entry {(page - 1) * PAGE_SIZE + index + 1}
                </Text>
              </View>
            </View>
            <Text
              numberOfLines={1}
              className={`text-base font-black ${theme.amountColor}`}
            >
              {amountSign}
              {currency(transaction.amount)}
            </Text>
          </View>
          <View className="mt-3 flex-row items-center">
            <CalendarDays size={14} color="#52645F" />
            <Text
              numberOfLines={1}
              className="ml-1.5 flex-1 text-xs font-medium text-[#52645F]"
            >
              {displayDate(transaction.transaction_date)}
            </Text>
          </View>
          <View className="mt-3 flex-row gap-2">
            <View className="min-w-0 flex-1 flex-row items-center rounded-xl bg-[#F7F9F7] p-2.5">
              <View className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-white">
                <CreditCard size={18} color="#07564B" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7E76]">
                  Payment
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-sm font-extrabold text-[#173F35]">
                  {transaction.payment_method || '—'}
                </Text>
              </View>
            </View>
            <View className="min-w-0 flex-1 flex-row items-center rounded-xl bg-[#F7F9F7] p-2.5">
              <View className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-white">
                <UserRound size={18} color="#07564B" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7E76]">
                  Admin
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-sm font-extrabold text-[#173F35]">
                  {transaction.admin_name || '—'}
                </Text>
              </View>
            </View>
          </View>
          <View className={`mt-3 rounded-xl p-3 ${theme.descriptionBackground}`}>
            <Text className="text-[10px] font-extrabold uppercase tracking-wide text-[#52645F]">
              Description
            </Text>
            <Text className="mt-1 text-sm leading-5 text-[#52645F]">
              {transaction.description || '—'}
            </Text>
          </View>
          {transaction.related_reference ? (
            <View className="mt-3 flex-row items-start">
              <Text className="mr-2 text-xs font-bold text-[#52645F]">
                Reference
              </Text>
              <Text className="flex-1 text-xs text-[#52645F]">
                {transaction.related_reference}
              </Text>
            </View>
          ) : null}
          <View
            className={`mt-3 flex-row items-center justify-between rounded-xl px-3 py-2.5 ${theme.balanceBackground}`}
          >
            <Text className="text-xs font-semibold text-[#52645F]">
              Running balance
            </Text>
            <Text className="text-sm font-extrabold text-[#173F35]">
              {currency(transaction.running_balance)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Fund Management"
        sectionLabel="More"
        onBack={onBack}
        bottomSpacing={false}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-28 pt-5"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#07564B"
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <DashboardMetricGrid
          containerClassName="mb-4"
          metrics={statCards.map(
            ({ id, label, value, detail, icon, palette, trendUp }) => ({
              id,
              label,
              value:
                id === 'fund-entry-count'
                  ? loading
                    ? '—'
                    : Number(value || 0).toLocaleString('en-IN')
                  : loading && value == null
                  ? '—'
                  : currency(value),
              icon,
              palette,
              trend: detail,
              trendUp,
            }),
          )}
        />

        <FilterSearchBar
          search={search}
          onSearchChange={value => {
            setSearch(value);
            setPage(1);
          }}
          searchAccessibilityLabel="Search fund entries"
          searchPlaceholder="Search description, payment method, or admin"
          activeFilterCount={
            Number(preset !== 'all') + Number(transactionType !== 'ALL')
          }
          onOpenFilters={() => setFilterSheetVisible(true)}
          testIDPrefix="fund-management"
        />
        <FilterBottomSheet
          visible={filterSheetVisible}
          title="Fund filters"
          onClose={() => setFilterSheetVisible(false)}
          onReset={() => {
            setPreset('all');
            setDateRange({ preset: 'all', startDate: '', endDate: '' });
            setCustomRange({ startDate: '', endDate: '' });
            setTransactionType('ALL');
            setPage(1);
          }}
          onApply={() => {
            if (preset === 'custom' && !applyCustomRange()) return;
            setFilterSheetVisible(false);
          }}>
          <FilterChipGroup
            label="Date range"
            value={preset}
            options={[
              { value: 'all', label: 'All time' },
              { value: 'today', label: 'Today' },
              { value: 'last7', label: 'Last 7 days' },
              { value: 'last30', label: 'Last 30 days' },
              { value: 'last90', label: 'Last 90 days' },
              { value: 'custom', label: 'Custom range' },
            ]}
            onSelect={selectPreset}
          />
          <FilterChipGroup
            label="Transaction type"
            value={transactionType}
            options={[
              { value: 'ALL', label: 'All transaction types' },
              ...TRANSACTION_TYPES,
            ]}
            onSelect={value => {
              setTransactionType(value);
              setPage(1);
            }}
          />
          {preset === 'custom' ? (
            <View className="flex-row gap-3">
              <View className="min-w-0 flex-1">
                <DatePicker
                  label="Start date"
                  value={customRange.startDate}
                  onChange={value =>
                    setCustomRange(current => ({
                      ...current,
                      startDate: value,
                    }))
                  }
                  maximumDate={null}
                />
              </View>
              <View className="min-w-0 flex-1">
                <DatePicker
                  label="End date"
                  value={customRange.endDate}
                  onChange={value =>
                    setCustomRange(current => ({ ...current, endDate: value }))
                  }
                  minimumDate={
                    customRange.startDate
                      ? new Date(`${customRange.startDate}T00:00:00`)
                      : undefined
                  }
                  maximumDate={null}
                />
              </View>
            </View>
          ) : null}
        </FilterBottomSheet>
        {loadError ? (
          <View className="mb-3 rounded-xl bg-[#FFF1F0] p-3">
            <Text className="text-sm text-[#B42332]">{loadError}</Text>
            <Pressable onPress={loadData} className="mt-2 self-start">
              <Text className="font-bold text-[#07564B]">Try again</Text>
            </Pressable>
          </View>
        ) : null}
        {loading && transactions.length === 0 ? (
          <AdminLoadingSkeleton variant="list" />
        ) : transactions.length ? (
          <View>
            {transactions.map((transaction, index) => (
              renderTransaction(transaction, index)
            ))}
          </View>
        ) : !loadError ? (
          <View className="items-center rounded-2xl bg-white p-8">
            <Text className="font-bold text-[#173F35]">
              No fund entries found
            </Text>
            <Text className="mt-1 text-sm text-[#6B7E76]">
              Try changing the filters or add a new entry.
            </Text>
          </View>
        ) : null}
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="text-xs text-[#6B7E76]">
            Showing {firstItem} to {lastItem} of {total} entries
          </Text>
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityLabel="Previous fund page"
              disabled={page <= 1}
              onPress={() => setPage(current => Math.max(1, current - 1))}
              className="h-10 w-10 items-center justify-center rounded-full bg-white disabled:opacity-40"
            >
              <ChevronLeft size={18} color="#07564B" />
            </Pressable>
            <Text className="text-xs font-bold text-[#52645F]">
              {page} / {pageCount}
            </Text>
            <Pressable
              accessibilityLabel="Next fund page"
              disabled={page >= pageCount}
              onPress={() =>
                setPage(current => Math.min(pageCount, current + 1))
              }
              className="h-10 w-10 items-center justify-center rounded-full bg-white disabled:opacity-40"
            >
              <ChevronRight size={18} color="#07564B" />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View
        pointerEvents="box-none"
        collapsable={false}
        style={styles.floatingActionButtonLayer}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add fund entry"
          accessibilityHint="Opens the form to record a fund transaction"
          onPress={openEntryForm}
          hitSlop={10}
          style={styles.floatingActionButton}
          className="absolute right-5 h-14 w-14 items-center justify-center rounded-full bg-[#07564B] shadow-lg"
        >
          <Plus size={24} color="white" />
        </Pressable>
      </View>

      <Modal
        visible={formOpen}
        animationType="slide"
        onRequestClose={() => {
          if (!saving) setFormOpen(false);
        }}
      >
        <KeyboardAvoidingView
          className="flex-1 bg-[#F8F7F2]"
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View className="flex-row items-center justify-between bg-[#173F35] px-5 pb-4 pt-12">
            <View>
              <Text className="text-xs font-bold uppercase tracking-wide text-[#EAD78A]">
                Fund Management
              </Text>
              <Text className="mt-1 text-lg font-extrabold text-white">
                Add Fund Entry
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close fund entry form"
              disabled={saving}
              onPress={() => setFormOpen(false)}
            >
              <X size={22} color="#EAD78A" />
            </Pressable>
          </View>
          <ScrollView
            ref={scrollViewRef}
            className="flex-1"
            contentContainerClassName="p-4 pb-4"
            contentContainerStyle={
              isKeyboardVisible
                ? { paddingBottom: Math.max(insets.bottom + 280, 320) }
                : undefined
            }
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            <View className="rounded-2xl bg-white p-4">
              <Text className="mb-4 text-sm text-[#6B7E76]">
                This entry will be attached to your admin account.
              </Text>
              <CustomDropdown
                label="Transaction type"
                value={entry.transaction_type}
                options={TRANSACTION_TYPES}
                onSelect={value =>
                  setEntry(current => ({ ...current, transaction_type: value }))
                }
                required
              />
              <DatePicker
                label="Transaction date"
                value={entry.transaction_date.slice(0, 10)}
                onChange={value =>
                  setEntry(current => ({
                    ...current,
                    transaction_date: `${value}T${
                      current.transaction_date.slice(11, 16) || '12:00'
                    }`,
                  }))
                }
                maximumDate={null}
              />
              <TimePickerField
                value={entry.transaction_date.slice(11, 16) || '12:00'}
                onChange={value =>
                  setEntry(current => ({
                    ...current,
                    transaction_date: `${current.transaction_date.slice(
                      0,
                      10,
                    )}T${value}`,
                  }))
                }
              />
              <Field
                label="Amount"
                value={entry.amount}
                onChangeText={value =>
                  setEntry(current => ({ ...current, amount: value }))
                }
                keyboardType="decimal-pad"
                placeholder="0.00"
                required
              />
              <CustomDropdown
                label="Payment method"
                value={entry.payment_method}
                options={PAYMENT_METHODS.map(value => ({
                  value,
                  label: value,
                }))}
                onSelect={value =>
                  setEntry(current => ({ ...current, payment_method: value }))
                }
                required
              />
              <Field
                label="Description"
                value={entry.description}
                onChangeText={value =>
                  setEntry(current => ({ ...current, description: value }))
                }
                multiline
                placeholder="Describe this fund entry"
                required
              />
              <Field
                label="Related reference (optional)"
                value={entry.related_reference}
                onChangeText={value =>
                  setEntry(current => ({
                    ...current,
                    related_reference: value,
                  }))
                }
                placeholder="Invoice, receipt, or reference number"
              />
            </View>
          </ScrollView>
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="border-t border-[#E6E9E3] bg-[#F8F7F2] px-4 pt-3"
          >
            <SubmitButton
              label="Save Entry"
              loading={saving}
              onPress={saveEntry}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
