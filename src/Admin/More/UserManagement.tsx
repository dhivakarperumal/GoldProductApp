import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleDollarSign,
  CheckCircle2,
  Clock3,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CreditCard,
  Eye,
  FileText,
  Gem,
  History,
  Mail,
  Phone,
  ReceiptText,
  ShoppingBag,
  UsersRound,
} from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import LoanDateRangeFilter from '../Loans/LoanDateRangeFilter';

type SourceKey = 'users' | 'loans' | 'orders' | 'bills';
type CategoryKey = 'all' | SourceKey;
type DateRange = { startDate: string; endDate: string };
type DatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'last_year'
  | 'custom';

type RecordEntry = {
  record: string;
  status: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentType?: string;
  createdBy?: string;
  updatedBy?: string;
  customerId?: string | number;
};

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  date: string;
  sources: Partial<Record<SourceKey, RecordEntry[]>>;
};

type Lists = Record<SourceKey, CustomerEntry[]>;
type CustomerEntry = {
  id?: string | number;
  name: string;
  phone: string;
  email: string;
  record: string;
  status: string;
  date: string;
  totalAmount?: number;
  paidAmount?: number;
  balanceDue?: number;
  paymentType?: string;
  createdBy?: string;
  updatedBy?: string;
};

const PAGE_SIZE = 8;
const CATEGORY_OPTIONS: Array<{
  key: CategoryKey;
  label: string;
  icon: typeof UsersRound;
}> = [
  { key: 'all', label: 'All Customers', icon: UsersRound },
  { key: 'users', label: 'Registered Users', icon: UsersRound },
  { key: 'loans', label: 'Loan Customers', icon: Gem },
  { key: 'orders', label: 'Take Order Customers', icon: ShoppingBag },
  { key: 'bills', label: 'Billing Customers', icon: FileText },
];
const SOURCE_KEYS: SourceKey[] = ['users', 'loans', 'orders', 'bills'];
const EMPTY_LISTS: Lists = { users: [], loans: [], orders: [], bills: [] };
const SOURCE_LABELS: Record<SourceKey, string> = {
  users: 'Registered Users',
  loans: 'Loan Customers',
  orders: 'Take Order Customers',
  bills: 'Billing Customers',
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function recordsFrom(data: unknown, label: string): Record<string, unknown>[] {
  const records = Array.isArray(data)
    ? data
    : isObject(data) && label === 'Registered users' && Array.isArray(data.users)
      ? data.users
      : isObject(data) && label === 'Registered users' && Array.isArray(data.data)
        ? data.data
        : null;
  if (!records || !records.every(isObject)) {
    throw new Error(`The server returned an invalid ${label.toLowerCase()} list.`);
  }
  return records;
}

function parseCustomer(value: unknown, label: string): Record<string, unknown> {
  const customer = typeof value === 'string' ? JSON.parse(value) as unknown : value;
  if (!isObject(customer)) throw new TypeError(`${label} contains invalid customer details.`);
  return customer;
}

function parseBillCustomers(value: unknown): Record<string, unknown>[] {
  if (value == null || value === '') return [];
  const customers = typeof value === 'string' ? JSON.parse(value) as unknown : value;
  if (!Array.isArray(customers) || !customers.every(isObject)) {
    throw new TypeError('A bill contains an invalid customers list.');
  }
  return customers;
}

function amount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function normalizeUsers(data: unknown): CustomerEntry[] {
  return recordsFrom(data, 'Registered users').map(user => ({
    id: user.id as string | number | undefined ?? user.user_id as string | number | undefined,
    name: stringValue(user.name || user.username) || 'Customer',
    phone: stringValue(user.phone),
    email: stringValue(user.email),
    record: `User #${stringValue(user.id ?? user.user_id) || '—'}`,
    status: String(user.status || 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
    date: stringValue(user.created_at),
    createdBy: stringValue(user.created_by),
    updatedBy: stringValue(user.updated_by),
  }));
}

function normalizeLoans(data: unknown): CustomerEntry[] {
  return recordsFrom(data, 'Loan customers').map(customer => ({
    id: customer.id as string | number | undefined,
    name: stringValue(customer.full_name) || 'Customer',
    phone: stringValue(customer.mobile),
    email: stringValue(customer.email),
    record: stringValue(customer.customer_code) || `Customer #${stringValue(customer.id) || '—'}`,
    status: stringValue(customer.kyc_status) || 'Pending KYC',
    date: stringValue(customer.created_at),
  }));
}

function normalizeOrders(data: unknown): CustomerEntry[] {
  return recordsFrom(data, 'Take orders').map(order => {
    const customer = parseCustomer(
      order.customer,
      `Take order ${stringValue(order.order_no) || `#${stringValue(order.id)}`}`,
    );
    const total = amount(order.total_amount);
    const paid = order.paid_amount != null
      ? amount(order.paid_amount)
      : order.advance_amount != null
        ? amount(order.advance_amount)
        : Math.max(0, total - amount(order.balance_due));
    const due = order.balance_due != null ? amount(order.balance_due) : Math.max(0, total - paid);
    const status = stringValue(order.order_status) === 'Bill Completed'
      ? 'Completed'
      : stringValue(order.order_status) || 'Order Placed';
    return {
      id: order.id as string | number | undefined,
      name: stringValue(customer.name) || 'Customer',
      phone: stringValue(customer.phone),
      email: stringValue(customer.email),
      record: stringValue(order.order_no) || `Order #${stringValue(order.id) || '—'}`,
      status,
      date: stringValue(order.created_at),
      totalAmount: total,
      paidAmount: paid,
      balanceDue: due,
    };
  });
}

function normalizeBills(data: unknown): CustomerEntry[] {
  return recordsFrom(data, 'Billing').flatMap(bill => {
    const customers = parseBillCustomers(bill.customers);
    const billCustomers = customers.length ? customers : [{ name: 'Guest Customer' }];
    const totalAmount = amount(bill.total_amount);
    const paidAmount = Math.min(amount(bill.paid_amount), totalAmount);
    const balanceDue = Math.max(0, totalAmount - paidAmount);
    const status = stringValue(bill.payment_status) ||
      (balanceDue <= 0 ? 'Paid' : paidAmount > 0 ? 'Partially Paid' : 'Unpaid');
    return billCustomers.map((customer, index) => ({
      id: `${stringValue(bill.id ?? bill.invoice_no) || 'bill'}-${index}`,
      name: stringValue(customer.name) || 'Guest Customer',
      phone: stringValue(customer.phone),
      email: stringValue(customer.email),
      record: stringValue(bill.invoice_no) || `Bill #${stringValue(bill.id) || '—'}`,
      status,
      date: stringValue(bill.created_at),
      totalAmount,
      paidAmount,
      balanceDue,
      paymentType: bill.payment_type === 'EXCHANGE_GOLD' ? 'Exchange Gold' : 'Full Payment',
    }));
  });
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function customerIdentity(entry: CustomerEntry): string[] {
  const phone = normalizePhone(entry.phone);
  const email = entry.email.trim().toLowerCase();
  return [
    phone ? `phone:${phone}` : '',
    email ? `email:${email}` : '',
  ].filter(Boolean);
}

function mergeCustomers(lists: Lists): Customer[] {
  const customers = new Map<string, Customer>();
  const identities = new Map<string, Customer>();
  let unmatchedIndex = 0;

  SOURCE_KEYS.forEach(source => {
    lists[source].forEach(entry => {
      const keys = customerIdentity(entry);
      const existing = keys.map(key => identities.get(key)).find(Boolean);
      const id = existing?.id || keys[0] || `unmatched:${source}:${unmatchedIndex++}`;
      const customer = existing || {
        id,
        name: '',
        phone: '',
        email: '',
        date: '',
        sources: {},
      };
      if (!existing) customers.set(id, customer);
      if (!customer.name || ['Customer', 'Guest Customer'].includes(customer.name)) {
        customer.name = entry.name || customer.name;
      }
      customer.phone ||= entry.phone;
      customer.email ||= entry.email;
      if (entry.date && (!customer.date || new Date(entry.date) > new Date(customer.date))) {
        customer.date = entry.date;
      }
      const sourceEntries = customer.sources[source] || (customer.sources[source] = []);
      sourceEntries.push({
        customerId: source === 'loans' ? entry.id : undefined,
        record: entry.record,
        status: entry.status,
        date: entry.date,
        totalAmount: entry.totalAmount || 0,
        paidAmount: entry.paidAmount || 0,
        balanceDue: entry.balanceDue || 0,
        paymentType: entry.paymentType,
        createdBy: entry.createdBy,
        updatedBy: entry.updatedBy,
      });
      keys.forEach(key => identities.set(key, customer));
    });
  });
  return [...customers.values()];
}

function belongsToCategory(customer: Customer, category: SourceKey): boolean {
  if (!customer.sources[category]) return false;
  return category !== 'orders' && category !== 'bills' || !customer.sources.loans;
}

function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatAmount(value: number): string {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function customerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length
    ? parts.slice(0, 2).map(part => part[0]).join('').toUpperCase()
    : 'CU';
}

function apiError(error: unknown): string {
  if (isObject(error) && isObject(error.response) && isObject(error.response.data) &&
    typeof error.response.data.message === 'string') return error.response.data.message;
  return error instanceof Error ? error.message : 'Please try again.';
}

export default function UserManagement({ onBack }: { onBack: () => void }) {
  const [lists, setLists] = useState<Lists>(EMPTY_LISTS);
  const [errors, setErrors] = useState<Partial<Record<SourceKey, string>>>({});
  const [dateRange, setDateRange] = useState<DateRange>({ startDate: '', endDate: '' });
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const loadCustomers = useCallback(async () => {
    const loaders: Array<{
      key: SourceKey;
      path: string;
      normalize: (data: unknown) => CustomerEntry[];
      label: string;
    }> = [
      { key: 'users', path: '/auth/users', normalize: normalizeUsers, label: 'Registered users' },
      { key: 'loans', path: '/loan-customers', normalize: normalizeLoans, label: 'Loan customers' },
      { key: 'orders', path: '/tack-orders', normalize: normalizeOrders, label: 'Take orders' },
      { key: 'bills', path: '/billings', normalize: normalizeBills, label: 'Billing' },
    ];
    const results = await Promise.all(loaders.map(async loader => {
      try {
        const response = await api.get<unknown>(loader.path, {
          params: {
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
            ...(loader.key === 'users'
              ? { excludeLoanCustomers: true, includeCurrentAdmin: true }
              : {}),
          },
        });
        return { key: loader.key, entries: loader.normalize(response.data), error: '' };
      } catch (error) {
        return { key: loader.key, entries: [], error: apiError(error) };
      }
    }));
    const nextLists: Lists = { users: [], loans: [], orders: [], bills: [] };
    const nextErrors: Partial<Record<SourceKey, string>> = {};
    results.forEach(result => {
      nextLists[result.key] = result.entries;
      if (result.error) nextErrors[result.key] = result.error;
    });
    setLists(nextLists);
    setErrors(nextErrors);
    setLoading(false);
    setRefreshing(false);
  }, [dateRange]);

  useEffect(() => {
    setLoading(true);
    loadCustomers();
  }, [loadCustomers]);

  const uniqueCustomers = useMemo(() => mergeCustomers(lists), [lists]);
  const statusOptions = useMemo(
    () => [...new Set(uniqueCustomers.flatMap(customer =>
      SOURCE_KEYS.flatMap(source => customer.sources[source]?.map(item => item.status) || []),
    ))].sort((a, b) => a.localeCompare(b)),
    [uniqueCustomers],
  );
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return uniqueCustomers.filter(customer => {
      const matchesCategory = activeCategory === 'all' || belongsToCategory(customer, activeCategory);
      const entries = SOURCE_KEYS.flatMap(source => customer.sources[source] || []);
      const matchesStatus = statusFilter === 'all' || entries.some(entry => entry.status === statusFilter);
      const matchesSearch = !query || [
        customer.name,
        customer.phone,
        customer.email,
        ...entries.flatMap(entry => [entry.record, entry.status]),
      ].some(value => String(value || '').toLowerCase().includes(query));
      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [activeCategory, search, statusFilter, uniqueCustomers]);
  const totalPages = Math.ceil(filteredCustomers.length / PAGE_SIZE);
  const safePage = Math.min(currentPage, Math.max(totalPages, 1));
  const visibleCustomers = filteredCustomers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const categoryCount = (category: CategoryKey) => category === 'all'
    ? uniqueCustomers.length
    : uniqueCustomers.filter(customer => belongsToCategory(customer, category)).length;

  const openCustomer = (customer: Customer) => setSelectedCustomer(customer);
  const goBack = () => {
    if (selectedCustomer) setSelectedCustomer(null);
    else onBack();
  };

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title={selectedCustomer ? 'Customer Details' : 'Users Management'}
        sectionLabel="More · Customer directory"
        onBack={goBack}
        backAccessibilityLabel={selectedCustomer ? 'Back to users management' : 'Back to More'}
      />
      {selectedCustomer ? (
        <CustomerDetails customer={selectedCustomer} />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-4 pb-8 pt-3"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadCustomers();
              }}
              tintColor="#07564B"
            />
          }>
          {loading && uniqueCustomers.length === 0 ? (
            <AdminLoadingSkeleton
              variant="customerDirectory"
              count={3}
              className="w-full"
            />
          ) : (
            <>
          <DashboardMetricGrid
            metrics={[
              ...CATEGORY_OPTIONS.map(({ key, label, icon }) => ({
                id: `user-management-${key}`,
                label,
                value: loading && uniqueCustomers.length === 0 ? '—' : categoryCount(key),
                icon,
                palette: ({
                  all: 'total_customers',
                  users: 'total_products',
                  loans: 'active_gold_loans',
                  orders: 'today_collection',
                  bills: 'gold_stock_value',
                } as const)[key],
                trend: key === 'all' ? 'Customer records' : SOURCE_LABELS[key],
              })),
              {
                id: 'user-management-filtered',
                label: 'Filtered Results',
                value: loading && uniqueCustomers.length === 0 ? '—' : filteredCustomers.length,
                icon: UsersRound,
                palette: 'completed_loans',
                trend: 'Current search & filters',
              },
            ]}
          />

          <FilterSearchBar
            search={search}
            onSearchChange={value => {
              setSearch(value);
              setCurrentPage(1);
            }}
            searchAccessibilityLabel={`Search ${CATEGORY_OPTIONS.find(option => option.key === activeCategory)?.label.toLowerCase()}`}
            searchPlaceholder={`Search ${CATEGORY_OPTIONS.find(option => option.key === activeCategory)?.label.toLowerCase()}`}
            onOpenFilters={() => setFilterSheetVisible(true)}
            activeFilterCount={[
              activeCategory !== 'all',
              statusFilter !== 'all',
              datePreset !== 'all',
            ].filter(Boolean).length}
            testIDPrefix="admin-user-management"
          />

          <FilterBottomSheet
            visible={filterSheetVisible}
            title="Customer filters"
            testID="admin-user-management-filter-sheet"
            onClose={() => setFilterSheetVisible(false)}
            onReset={() => {
              setActiveCategory('all');
              setStatusFilter('all');
              setDatePreset('all');
              setDateRange({ startDate: '', endDate: '' });
              setCurrentPage(1);
            }}
            onApply={() => setFilterSheetVisible(false)}>
            <FilterChipGroup
              label="Customer Type"
              value={activeCategory}
              options={CATEGORY_OPTIONS.map(({ key, label }) => ({
                value: key,
                label: key === 'all' ? 'All Sources' : label,
              }))}
              onSelect={value => {
                setActiveCategory(value as CategoryKey);
                setCurrentPage(1);
              }}
            />
            <FilterChipGroup
              label="Status"
              value={statusFilter}
              options={[
                { value: 'all', label: 'All Statuses' },
                ...statusOptions.map(status => ({ value: status, label: status })),
              ]}
              onSelect={value => {
                setStatusFilter(value);
                setCurrentPage(1);
              }}
            />
            <LoanDateRangeFilter
              key={datePreset}
              dateRange={dateRange}
              appliedPreset={datePreset}
              onAppliedPresetChange={preset => setDatePreset(preset as DatePreset)}
              onApply={range => {
                setDateRange(range);
                setCurrentPage(1);
                setFilterSheetVisible(false);
              }}
            />
          </FilterBottomSheet>

          {SOURCE_KEYS.filter(key => errors[key]).map(key => (
            <View key={key} className="mb-2 rounded-xl border border-[#F2C8C5] bg-[#FFF1F0] px-3 py-2">
              <Text accessibilityRole="alert" className="text-xs leading-5 text-[#B42332]">
                Could not load {SOURCE_LABELS[key].toLowerCase()}: {errors[key]}
              </Text>
            </View>
          ))}

          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-base font-extrabold text-[#173F35]">
              {CATEGORY_OPTIONS.find(option => option.key === activeCategory)?.label}
            </Text>
            <Text className="text-xs text-[#6B7E76]">{filteredCustomers.length} customers</Text>
          </View>
          {visibleCustomers.length ? (
            visibleCustomers.map((customer, index) => {
              const customerSources = SOURCE_KEYS.filter(source => customer.sources[source]);
              return (
                <View key={customer.id} className="mb-3 overflow-hidden rounded-2xl border border-[#DDE8E1] bg-white shadow-sm">
                  <View className="flex-row items-center bg-[#F1F7F3] p-3">
                    <View className="mr-3 h-12 w-12 items-center justify-center rounded-full border-2 border-[#E8D596] bg-[#07564B]">
                      <Text className="text-sm font-extrabold text-white">
                        {customerInitials(customer.name)}
                      </Text>
                    </View>
                    <View className="mr-2 flex-1">
                      <Text numberOfLines={1} className="text-base font-extrabold text-[#173F35]">
                        {customer.name || 'Customer'}
                      </Text>
                      <Text numberOfLines={1} className="mt-1 text-xs text-[#52645F]">
                        {customer.phone || 'No phone number'}
                      </Text>
                    </View>
                    <View className="items-end rounded-xl border border-[#E8D596] bg-white px-2.5 py-1.5">
                      <Text className="text-[9px] font-bold uppercase tracking-wide text-[#8A6A1D]">
                        Last activity
                      </Text>
                      <Text className="mt-0.5 text-[10px] font-extrabold text-[#07564B]">
                        {formatDate(customer.date)}
                      </Text>
                    </View>
                  </View>
                  <View className="p-3">
                    {customer.email ? (
                      <Text numberOfLines={1} className="mb-2 text-xs text-[#6B7E76]">
                        {customer.email}
                      </Text>
                    ) : null}
                    <Text className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#71837B]">
                      Customer sources
                    </Text>
                    <View className="flex-row flex-wrap">
                      {customerSources.map(source => (
                        <Text key={source} className="mb-1 mr-1.5 rounded-full border border-[#DDE8E1] bg-[#F5F8F5] px-2.5 py-1 text-[10px] font-semibold text-[#426257]">
                          {SOURCE_LABELS[source]}
                        </Text>
                      ))}
                    </View>
                    <View className="mt-2 flex-row items-center justify-between border-t border-[#E6E9E3] pt-3">
                      <View>
                        <Text className="text-xs font-bold text-[#173F35]">
                          {customerSources.length} {customerSources.length === 1 ? 'source' : 'sources'}
                        </Text>
                        <Text className="mt-0.5 text-[10px] text-[#7B8982]">
                          Customer {(safePage - 1) * PAGE_SIZE + index + 1}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View details for ${customer.name || 'Customer'}`}
                        testID={`admin-user-management-view-${customer.id}`}
                        onPress={() => openCustomer(customer)}
                        className="flex-row items-center rounded-xl bg-[#07564B] px-3.5 py-2.5">
                        <Eye size={15} color="white" />
                        <Text className="ml-1.5 text-xs font-extrabold text-white">View details</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })
          ) : (
            <View className="items-center rounded-2xl border border-[#E6E9E3] bg-white px-4 py-10">
              <Text className="text-sm font-bold text-[#173F35]">
                No {CATEGORY_OPTIONS.find(option => option.key === activeCategory)?.label.toLowerCase()} found
              </Text>
              <Text className="mt-1 text-xs text-[#6B7E76]">
                {search ? 'Try another search term.' : 'Records will appear here when available.'}
              </Text>
            </View>
          )}

          <View className="mt-1 flex-row items-center justify-between rounded-xl border border-[#E6E9E3] bg-white px-3 py-2">
            <Text className="text-xs text-[#6B7E76]">
              Showing {filteredCustomers.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(safePage * PAGE_SIZE, filteredCustomers.length)} of {filteredCustomers.length}
            </Text>
            <View className="flex-row items-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous page"
                disabled={safePage <= 1 || loading}
                onPress={() => setCurrentPage(Math.max(1, safePage - 1))}
                className="h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40">
                <ChevronLeft size={18} color="#52645F" />
              </Pressable>
              <Text className="px-1 text-xs font-bold text-[#173F35]">{safePage} / {Math.max(totalPages, 1)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next page"
                disabled={safePage >= totalPages || loading}
                onPress={() => setCurrentPage(Math.min(Math.max(totalPages, 1), safePage + 1))}
                className="h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40">
                <ChevronRight size={18} color="#52645F" />
              </Pressable>
            </View>
          </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

type DetailTab = 'overview' | 'loans' | 'orders' | 'bills';
type LoanRecord = {
  id?: string | number;
  loan_number?: string;
  loan_status?: string;
  release_status?: string;
  principal_amount?: number | string;
  amount_paid?: number | string;
  outstanding_principal?: number | string;
  maturity_date?: string;
  grace_period_days?: number | string;
};

const DETAIL_TABS: Array<{
  key: DetailTab;
  label: string;
  source?: SourceKey;
  icon: typeof UsersRound;
}> = [
  { key: 'overview', label: 'Overview', icon: UsersRound },
  { key: 'loans', label: 'Loan Customer', source: 'loans', icon: Gem },
  { key: 'orders', label: 'Take Order', source: 'orders', icon: ShoppingBag },
  { key: 'bills', label: 'Billing', source: 'bills', icon: FileText },
];

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function loanAmount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function isLoanOverdue(loan: LoanRecord, today = new Date()): boolean {
  const [year, month, day] = String(loan.maturity_date || '').slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return false;
  const graceDays = Math.max(0, loanAmount(loan.grace_period_days));
  const dueDate = new Date(Date.UTC(year, month - 1, day + graceDays)).toISOString().slice(0, 10);
  const status = String(loan.loan_status || '').toLowerCase();
  return ['active', 'suspended'].includes(status)
    && loan.release_status !== 'Released'
    && loanAmount(loan.outstanding_principal ?? loan.principal_amount) > 0
    && dueDate < localDateKey(today);
}

function statusColors(status: string): { background: string; foreground: string } {
  const normalized = status.toLowerCase();
  if (['completed', 'paid', 'released', 'delivered'].some(value => normalized.includes(value))) {
    return { background: '#E8F5EC', foreground: '#247447' };
  }
  if (['cancel', 'overdue', 'failed'].some(value => normalized.includes(value))) {
    return { background: '#FFF0ED', foreground: '#B54A37' };
  }
  return { background: '#FFF6E5', foreground: '#A56A00' };
}

function CustomerDetails({ customer }: { customer: Customer }) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [loanState, setLoanState] = useState<{
    key: string;
    loans: LoanRecord[];
    loading: boolean;
    error: string;
  }>({ key: '', loans: [], loading: false, error: '' });
  const loanCustomerIds = useMemo(
    () => [...new Set((customer.sources.loans || [])
      .map(entry => entry.customerId)
      .filter((id): id is string | number => id !== undefined && id !== null)
      .map(String))],
    [customer],
  );
  const loanKey = loanCustomerIds.join(',');
  const currentLoanState = loanState.key === loanKey ? loanState : null;
  const loans = currentLoanState?.loans || [];
  const loanLoading = Boolean(loanKey && (!currentLoanState || currentLoanState.loading));
  const loanError = currentLoanState?.error || '';

  useEffect(() => {
    let active = true;
    if (!loanKey) {
      setLoanState({ key: '', loans: [], loading: false, error: '' });
      return () => {
        active = false;
      };
    }

    setLoanState({ key: loanKey, loans: [], loading: true, error: '' });
    Promise.all(loanCustomerIds.map(async id => {
      const response = await api.get<unknown>(`/customers/${encodeURIComponent(id)}/loans`);
      if (!Array.isArray(response.data) || !response.data.every(isObject)) {
        throw new Error('Invalid loan history response.');
      }
      return response.data as LoanRecord[];
    }))
      .then(results => {
        if (active) {
          setLoanState({ key: loanKey, loans: results.flat(), loading: false, error: '' });
        }
      })
      .catch(error => {
        if (active) {
          setLoanState({ key: loanKey, loans: [], loading: false, error: apiError(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [loanKey, loanCustomerIds]);

  const orders = customer.sources.orders || [];
  const bills = customer.sources.bills || [];
  const orderTotals = orders.reduce((summary, record) => ({
    total: summary.total + record.totalAmount,
    paid: summary.paid + record.paidAmount,
    due: summary.due + record.balanceDue,
  }), { total: 0, paid: 0, due: 0 });
  const billTotals = bills.reduce((summary, record) => ({
    total: summary.total + record.totalAmount,
    paid: summary.paid + record.paidAmount,
    due: summary.due + record.balanceDue,
  }), { total: 0, paid: 0, due: 0 });
  const loanTotals = loans.reduce((summary, loan) => ({
    total: summary.total + loanAmount(loan.principal_amount),
    paid: summary.paid + loanAmount(loan.amount_paid),
    due: summary.due + loanAmount(loan.outstanding_principal ?? loan.principal_amount),
    overdue: summary.overdue + Number(isLoanOverdue(loan)),
    completed: summary.completed + Number(
      loan.loan_status === 'Completed' || loan.release_status === 'Released',
    ),
  }), { total: 0, paid: 0, due: 0, overdue: 0, completed: 0 });
  const activeTabDetails = DETAIL_TABS.find(tab => tab.key === activeTab) || DETAIL_TABS[0];
  const summaryTitle = activeTab === 'orders'
    ? 'Order Summary'
    : activeTab === 'bills'
      ? 'Billing Summary'
      : 'Loan Summary';
  const summaryMetrics = activeTab === 'orders'
    ? [
      { id: 'customer-order-value', label: 'Order Value', value: formatAmount(orderTotals.total), icon: CircleDollarSign, palette: 'today_collection' as const, trend: `${orders.length} orders` },
      { id: 'customer-order-paid', label: 'Amount Paid', value: formatAmount(orderTotals.paid), icon: CheckCircle2, palette: 'total_customers' as const, trend: 'Collected' },
      { id: 'customer-order-due', label: 'Balance Due', value: formatAmount(orderTotals.due), icon: Clock3, palette: 'low_stock_products' as const, trend: 'Outstanding' },
      { id: 'customer-order-complete', label: 'Completed Orders', value: orders.filter(record => record.status.toLowerCase() === 'completed').length, icon: CheckCircle2, palette: 'completed_loans' as const, trend: 'Orders completed' },
    ]
    : activeTab === 'bills'
      ? [
        { id: 'customer-bill-value', label: 'Total Billed', value: formatAmount(billTotals.total), icon: CircleDollarSign, palette: 'gold_stock_value' as const, trend: `${bills.length} bills` },
        { id: 'customer-bill-paid', label: 'Amount Paid', value: formatAmount(billTotals.paid), icon: CheckCircle2, palette: 'total_customers' as const, trend: 'Collected' },
        { id: 'customer-bill-due', label: 'Balance Due', value: formatAmount(billTotals.due), icon: Clock3, palette: 'low_stock_products' as const, trend: 'Outstanding' },
        { id: 'customer-bill-complete', label: 'Paid Bills', value: bills.filter(record => record.balanceDue <= 0).length, icon: CheckCircle2, palette: 'completed_loans' as const, trend: 'Bills paid' },
      ]
      : [
        { id: 'customer-loan-paid', label: 'Amount Paid', value: loanLoading ? 'Loading…' : loanError ? 'Unavailable' : formatAmount(loanTotals.paid), icon: CircleDollarSign, palette: 'total_customers' as const, trend: 'Loan repayments' },
        { id: 'customer-loan-due', label: 'Pending Amount', value: loanLoading ? 'Loading…' : loanError ? 'Unavailable' : formatAmount(loanTotals.due), icon: Clock3, palette: 'active_gold_loans' as const, trend: 'Outstanding' },
        { id: 'customer-loan-overdue', label: 'Overdue Loans', value: loanLoading ? '…' : loanError ? '—' : loanTotals.overdue, icon: CircleAlert, palette: 'low_stock_products' as const, trend: 'Past maturity' },
        { id: 'customer-loan-complete', label: 'Completed Loans', value: loanLoading ? '…' : loanError ? '—' : loanTotals.completed, icon: CheckCircle2, palette: 'completed_loans' as const, trend: 'Loans released or completed' },
      ];

  const renderRecords = (records: RecordEntry[], source: 'orders' | 'bills') => {
    const Icon = source === 'orders' ? ShoppingBag : ReceiptText;
    const accent = source === 'orders' ? '#9B2F72' : '#087C82';
    const softAccent = source === 'orders' ? '#FFF4FA' : '#EFFAFA';
    const paidLabel = source === 'orders' ? 'Paid so far' : 'Amount paid';
    return records.length ? records.map((record, index) => {
      const stateColors = statusColors(record.status);
      const paidPercent = record.totalAmount > 0
        ? Math.min(100, Math.max(0, record.paidAmount / record.totalAmount * 100))
        : 0;
      return (
        <View
          key={`${record.record}-${index}`}
          className="mb-3 overflow-hidden rounded-[22px] border border-[#E5EAE5] bg-white">
          <View className="p-4">
            <View className="flex-row items-center">
              <View
                className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
                style={{ backgroundColor: softAccent }}>
                <Icon size={20} color={accent} strokeWidth={2.2} />
              </View>
              <View className="mr-2 flex-1">
                <Text numberOfLines={1} className="text-sm font-extrabold text-[#173F35]">{record.record}</Text>
                <View className="mt-1 flex-row items-center">
                  <CalendarDays size={12} color="#82918B" />
                  <Text className="ml-1 text-xs text-[#718078]">{formatDate(record.date)}</Text>
                </View>
              </View>
              <View className="max-w-[108px] rounded-full px-2.5 py-1" style={{ backgroundColor: stateColors.background }}>
                <Text numberOfLines={1} className="text-[10px] font-extrabold" style={{ color: stateColors.foreground }}>
                  {record.status}
                </Text>
              </View>
            </View>

            <View className="mt-4 rounded-2xl px-3.5 py-3" style={{ backgroundColor: softAccent }}>
              <Text className="text-[10px] font-bold uppercase tracking-wide text-[#718078]">
                {source === 'orders' ? 'Order total' : 'Invoice total'}
              </Text>
              <Text className="mt-1 text-xl font-black text-[#173F35]">{formatAmount(record.totalAmount)}</Text>
            </View>

            <View className="mt-3 flex-row">
              <View className="mr-2 flex-1 rounded-xl bg-[#F3F8F4] p-3">
                <Text className="text-[10px] font-semibold text-[#718078]">{paidLabel}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 text-sm font-extrabold text-[#247447]">
                  {formatAmount(record.paidAmount)}
                </Text>
              </View>
              <View className="flex-1 rounded-xl bg-[#FFF7EC] p-3">
                <Text className="text-[10px] font-semibold text-[#718078]">Balance due</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 text-sm font-extrabold text-[#A56A00]">
                  {formatAmount(record.balanceDue)}
                </Text>
              </View>
            </View>

            <View className="mt-3">
              <View className="mb-1.5 flex-row items-center justify-between">
                <Text className="text-[10px] font-semibold text-[#718078]">Payment progress</Text>
                <Text className="text-[10px] font-extrabold" style={{ color: accent }}>{Math.round(paidPercent)}%</Text>
              </View>
              <View className="h-1.5 overflow-hidden rounded-full bg-[#E9EEEA]">
                <View
                  className="h-full rounded-full"
                  style={{ width: `${paidPercent}%`, backgroundColor: accent }}
                />
              </View>
            </View>
            {source === 'bills' && record.paymentType ? (
              <View className="mt-3 flex-row items-center self-start rounded-full bg-[#F3F6F4] px-2.5 py-1.5">
                <CreditCard size={12} color="#52645F" />
                <Text className="ml-1.5 text-[10px] font-semibold text-[#52645F]">{record.paymentType}</Text>
              </View>
            ) : null}
          </View>
        </View>
      );
    }) : (
      <View className="items-center rounded-[22px] border border-dashed border-[#CDD7D0] bg-white px-5 py-7">
        <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: softAccent }}>
          <Icon size={21} color={accent} />
        </View>
        <Text className="text-center text-sm font-bold text-[#173F35]">
          No {source === 'orders' ? 'take orders' : 'bills'} yet
        </Text>
        <Text className="mt-1 text-center text-xs text-[#718078]">
          Customer {source === 'orders' ? 'orders' : 'billing'} will appear here.
        </Text>
      </View>
    );
  };

  return (
    <ScrollView className="flex-1" contentContainerClassName="px-4 pb-8 pt-3">
      <View className="mb-2 flex-row items-center justify-between">
        <View>
          <Text className="text-base font-extrabold text-[#173F35]">{summaryTitle}</Text>
          <Text className="mt-0.5 text-xs text-[#6B7E76]">
            {activeTab === 'orders' ? 'Take order activity' : activeTab === 'bills' ? 'Billing activity' : 'Customer loan activity'}
          </Text>
        </View>
        {loanError && (activeTab === 'overview' || activeTab === 'loans') ? (
          <Text className="ml-2 text-right text-[10px] text-[#A13D32]">Loan summary unavailable</Text>
        ) : null}
      </View>
      <DashboardMetricGrid metrics={summaryMetrics} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-4"
        contentContainerClassName="gap-2">
        {DETAIL_TABS.map(tab => {
          const Icon = tab.icon;
          const count = tab.source === 'loans'
            ? loanLoading ? '…' : String((customer.sources.loans || []).length)
            : tab.source
              ? String((customer.sources[tab.source] || []).length)
              : '';
          const selected = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              testID={`admin-user-management-detail-tab-${tab.key}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setActiveTab(tab.key)}
              className={`flex-row items-center rounded-full border px-3 py-2.5 ${selected ? 'border-[#07564B] bg-[#07564B]' : 'border-[#DDE5DE] bg-white'}`}>
              <Icon size={15} color={selected ? '#F5D76E' : '#52645F'} />
              <Text className={`ml-1.5 text-xs font-bold ${selected ? 'text-white' : 'text-[#52645F]'}`}>{tab.label}</Text>
              {count ? (
                <Text className={`ml-1.5 text-[10px] font-extrabold ${selected ? 'text-[#F5D76E]' : 'text-[#07564B]'}`}>{count}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {activeTab === 'overview' ? (
        <>
          <View className="mb-3 rounded-[22px] border border-[#E3EAE4] bg-white p-4 shadow-sm">
            <View className="flex-row items-center">
              <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F5EC]">
                <UsersRound size={20} color="#247447" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-extrabold text-[#173F35]">Contact Information</Text>
                <Text className="mt-0.5 text-xs text-[#718078]">{customer.name || 'Customer profile'}</Text>
              </View>
              <View className="rounded-full bg-[#F0F6F1] px-2.5 py-1">
                <Text className="text-[9px] font-extrabold uppercase text-[#247447]">Customer</Text>
              </View>
            </View>
            <View className="mt-4">
              <View className="mb-2 flex-row items-center rounded-2xl bg-[#F7F9F7] p-3">
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-white">
                  <Phone size={16} color="#08785A" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-semibold uppercase text-[#82918B]">Mobile number</Text>
                  <Text className="mt-0.5 text-sm font-bold text-[#344C43]">{customer.phone || 'Not available'}</Text>
                </View>
              </View>
              <View className="mb-2 flex-row items-center rounded-2xl bg-[#F7F9F7] p-3">
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-white">
                  <Mail size={16} color="#18729A" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-semibold uppercase text-[#82918B]">Email address</Text>
                  <Text numberOfLines={1} className="mt-0.5 text-sm font-bold text-[#344C43]">{customer.email || 'Not available'}</Text>
                </View>
              </View>
              <View className="flex-row items-center rounded-2xl bg-[#F7F9F7] p-3">
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-white">
                  <CalendarDays size={16} color="#9B2F72" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-semibold uppercase text-[#82918B]">Latest activity</Text>
                  <Text className="mt-0.5 text-sm font-bold text-[#344C43]">{formatDate(customer.date)}</Text>
                </View>
              </View>
            </View>
          </View>
          {customer.sources.users?.length ? (
            <View className="mb-3 rounded-[22px] border border-[#E3EAE4] bg-white p-4 shadow-sm">
              <View className="mb-4 flex-row items-center">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF6E5]">
                  <History size={19} color="#A56A00" />
                </View>
                <View>
                  <Text className="text-base font-extrabold text-[#173F35]">Account Activity</Text>
                  <Text className="mt-0.5 text-xs text-[#718078]">Registration and profile updates</Text>
                </View>
              </View>
              {customer.sources.users.map((record, index) => (
                <View key={`${record.record}-${index}`} className="flex-row">
                  <View className="mr-3 items-center">
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-[#E8F5EC]">
                      <BadgeCheck size={17} color="#247447" />
                    </View>
                    {index < customer.sources.users!.length - 1 ? (
                      <View className="my-1 min-h-5 w-px flex-1 bg-[#DDE9E0]" />
                    ) : null}
                  </View>
                  <View className="flex-1 pb-4">
                    <Text className="text-sm font-bold text-[#344C43]">
                      {record.createdBy ? `Created by ${record.createdBy}` : 'Registered account'}
                    </Text>
                    {record.updatedBy ? (
                      <Text className="mt-1 text-xs text-[#718078]">Last updated by {record.updatedBy}</Text>
                    ) : null}
                    <Text className="mt-1 text-[10px] font-medium text-[#82918B]">{formatDate(record.date)}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          <View className="rounded-[22px] border border-[#E3EAE4] bg-white p-4 shadow-sm">
            <View className="mb-3 flex-row items-center">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-2xl bg-[#F0F3FA]">
                <FileText size={18} color="#53638A" />
              </View>
              <View>
                <Text className="text-base font-extrabold text-[#173F35]">Connected Records</Text>
                <Text className="mt-0.5 text-xs text-[#718078]">Open a section to see customer activity</Text>
              </View>
            </View>
            {DETAIL_TABS.filter(tab => tab.source).map(tab => {
              const count = tab.source === 'loans'
                ? (customer.sources.loans || []).length
                : (customer.sources[tab.source!] || []).length;
              const Icon = tab.icon;
              const colors = tab.key === 'loans'
                ? { background: '#FFF8E8', foreground: '#A56A00' }
                : tab.key === 'orders'
                  ? { background: '#FFF4FA', foreground: '#9B2F72' }
                  : { background: '#EFFAFA', foreground: '#087C82' };
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${tab.label}, ${count} records`}
                  onPress={() => setActiveTab(tab.key)}
                  className="mb-2 flex-row items-center rounded-2xl border border-[#EEF1ED] bg-[#FBFCFA] p-3">
                  <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: colors.background }}>
                    <Icon size={17} color={colors.foreground} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-[#344C43]">{tab.label}</Text>
                    <Text className="mt-0.5 text-[10px] text-[#82918B]">
                      {count ? `${count} linked ${count === 1 ? 'record' : 'records'}` : 'No records yet'}
                    </Text>
                  </View>
                  <View className="mr-2 rounded-full bg-white px-2.5 py-1">
                    <Text className="text-xs font-extrabold text-[#344C43]">{count}</Text>
                  </View>
                  <ArrowRight size={16} color="#82918B" />
                </Pressable>
              );
            })}
          </View>
        </>
      ) : activeTab === 'loans' ? (
        loanLoading ? (
          <AdminLoadingSkeleton variant="list" count={3} className="w-full" />
        ) : loanError ? (
          <View className="rounded-[22px] border border-[#F0D0CC] bg-[#FFF6F4] p-5">
            <View className="mb-2 h-10 w-10 items-center justify-center rounded-2xl bg-[#FFE8E3]">
              <CircleAlert size={20} color="#A13D32" />
            </View>
            <Text className="text-sm font-extrabold text-[#A13D32]">Could not load loan history</Text>
            <Text className="mt-1 text-xs leading-5 text-[#7D514B]">{loanError}</Text>
          </View>
        ) : !loanCustomerIds.length ? (
          <View className="items-center rounded-[22px] border border-dashed border-[#CDD7D0] bg-white px-5 py-7">
            <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF8E8]">
              <Gem size={21} color="#A56A00" />
            </View>
            <Text className="text-center text-sm font-bold text-[#173F35]">No loan profile linked</Text>
            <Text className="mt-1 text-center text-xs leading-5 text-[#718078]">
              A loan customer profile for this customer will appear here.
            </Text>
          </View>
        ) : loans.length ? loans.map((loan, index) => {
          const loanPrincipal = loanAmount(loan.principal_amount);
          const loanPaid = loanAmount(loan.amount_paid);
          const loanPending = loanAmount(loan.outstanding_principal ?? loan.principal_amount);
          const paidPercent = loanPrincipal > 0 ? Math.min(100, loanPaid / loanPrincipal * 100) : 0;
          const loanStatus = loan.loan_status || loan.release_status || 'Active';
          const stateColors = statusColors(loanStatus);
          return (
            <View key={String(loan.id ?? index)} className="mb-3 overflow-hidden rounded-[22px] border border-[#E5EAE5] bg-white shadow-sm">
              <View className="p-4">
                <View className="flex-row items-center">
                  <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF8E8]">
                    <Gem size={20} color="#A56A00" />
                  </View>
                  <View className="mr-2 flex-1">
                    <Text numberOfLines={1} className="text-sm font-extrabold text-[#173F35]">{loan.loan_number || `Loan ${index + 1}`}</Text>
                    <View className="mt-1 flex-row items-center">
                      <CalendarDays size={12} color="#82918B" />
                      <Text className="ml-1 text-xs text-[#718078]">Maturity {formatDate(loan.maturity_date || '')}</Text>
                    </View>
                  </View>
                  <View className="max-w-[108px] rounded-full px-2.5 py-1" style={{ backgroundColor: stateColors.background }}>
                    <Text numberOfLines={1} className="text-[10px] font-extrabold" style={{ color: stateColors.foreground }}>
                      {loanStatus}
                    </Text>
                  </View>
                </View>

                <View className="mt-4 rounded-2xl bg-[#FFF9E9] p-3.5">
                  <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8C8061]">Principal amount</Text>
                  <Text className="mt-1 text-xl font-black text-[#5D430A]">{formatAmount(loanPrincipal)}</Text>
                </View>

                <View className="mt-3">
                  <View className="mb-1.5 flex-row items-center justify-between">
                    <Text className="text-[10px] font-semibold text-[#718078]">Repayment progress</Text>
                    <Text className="text-[10px] font-extrabold text-[#A56A00]">{Math.round(paidPercent)}% paid</Text>
                  </View>
                  <View className="h-1.5 overflow-hidden rounded-full bg-[#F1EBD9]">
                    <View className="h-full rounded-full bg-[#D3A62B]" style={{ width: `${paidPercent}%` }} />
                  </View>
                </View>

                <View className="mt-3 flex-row">
                  <View className="mr-2 flex-1 rounded-xl bg-[#F3F8F4] p-3">
                    <Text className="text-[10px] font-semibold text-[#718078]">Paid</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 text-sm font-extrabold text-[#247447]">{formatAmount(loanPaid)}</Text>
                  </View>
                  <View className="flex-1 rounded-xl bg-[#FFF7EC] p-3">
                    <Text className="text-[10px] font-semibold text-[#718078]">Pending</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 text-sm font-extrabold text-[#A56A00]">{formatAmount(loanPending)}</Text>
                  </View>
                </View>
              </View>
            </View>
          );
        }) : (
          <View className="items-center rounded-[22px] border border-dashed border-[#CDD7D0] bg-white px-5 py-7">
            <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF8E8]">
              <Gem size={21} color="#A56A00" />
            </View>
            <Text className="text-center text-sm font-bold text-[#173F35]">No loan history yet</Text>
            <Text className="mt-1 text-center text-xs text-[#718078]">Loan records will appear here.</Text>
          </View>
        )
      ) : renderRecords(activeTabDetails.source === 'bills' ? bills : orders, activeTabDetails.source === 'bills' ? 'bills' : 'orders')}
    </ScrollView>
  );
}
