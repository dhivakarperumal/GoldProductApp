import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Gem,
  ShoppingBag,
  UsersRound,
} from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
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
          {loading && uniqueCustomers.length === 0 ? (
            <View className="items-center rounded-2xl border border-[#E6E9E3] bg-white py-10">
              <ActivityIndicator color="#07564B" />
              <Text className="mt-3 text-sm text-[#6B7E76]">Loading customer directory...</Text>
            </View>
          ) : visibleCustomers.length ? (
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
        </ScrollView>
      )}
    </View>
  );
}

function CustomerDetails({ customer }: { customer: Customer }) {
  const sources = SOURCE_KEYS.filter(source => customer.sources[source]);
  return (
    <ScrollView className="flex-1" contentContainerClassName="px-4 pb-8 pt-3">
      <View className="mb-4 rounded-2xl bg-[#07564B] p-4">
        <Text className="text-xs font-bold uppercase tracking-wide text-[#EAD78A]">Customer details</Text>
        <Text className="mt-1 text-xl font-extrabold text-white">{customer.name || 'Customer'}</Text>
        <Text className="mt-2 text-sm text-[#DCE8E4]">Combined records across the management system.</Text>
      </View>
      <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-white p-4">
        <Text className="mb-3 text-base font-extrabold text-[#173F35]">Contact</Text>
        <Text className="text-sm text-[#52645F]">{customer.phone || 'Phone not available'}</Text>
        <Text className="mt-1 text-sm text-[#52645F]">{customer.email || 'Email not available'}</Text>
        <Text className="mt-1 text-xs text-[#6B7E76]">Latest activity: {formatDate(customer.date)}</Text>
      </View>
      {sources.map(source => {
        const records = customer.sources[source] || [];
        const totals = records.reduce((summary, item) => ({
          total: summary.total + item.totalAmount,
          paid: summary.paid + item.paidAmount,
          due: summary.due + item.balanceDue,
        }), { total: 0, paid: 0, due: 0 });
        return (
          <View key={source} className="mb-3 rounded-2xl border border-[#E6E9E3] bg-white p-4">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-base font-extrabold text-[#173F35]">{SOURCE_LABELS[source]}</Text>
              <Text className="rounded-full bg-[#EAF3EF] px-2.5 py-1 text-xs font-bold text-[#07564B]">
                {records.length} {records.length === 1 ? 'record' : 'records'}
              </Text>
            </View>
            {source === 'orders' || source === 'bills' ? (
              <View className="mb-3 flex-row flex-wrap">
                <Text className="mr-3 text-xs text-[#52645F]">Total {formatAmount(totals.total)}</Text>
                <Text className="mr-3 text-xs text-[#52645F]">Paid {formatAmount(totals.paid)}</Text>
                <Text className="text-xs text-[#52645F]">Due {formatAmount(totals.due)}</Text>
              </View>
            ) : null}
            {records.map((record, index) => (
              <View key={`${record.record}-${index}`} className="border-t border-[#E6E9E3] py-3">
                <View className="flex-row items-start justify-between">
                  <View className="mr-3 flex-1">
                    <Text className="text-sm font-bold text-[#173F35]">{record.record}</Text>
                    <Text className="mt-1 text-xs text-[#6B7E76]">{formatDate(record.date)}</Text>
                  </View>
                  <Text className="rounded-full bg-[#F1F4F1] px-2.5 py-1 text-[10px] font-bold text-[#52645F]">{record.status}</Text>
                </View>
                {record.totalAmount > 0 ? (
                  <Text className="mt-2 text-xs text-[#52645F]">
                    Total {formatAmount(record.totalAmount)} · Paid {formatAmount(record.paidAmount)} · Due {formatAmount(record.balanceDue)}
                  </Text>
                ) : null}
                {record.paymentType ? <Text className="mt-1 text-xs text-[#6B7E76]">{record.paymentType}</Text> : null}
                {record.createdBy || record.updatedBy ? (
                  <Text className="mt-1 text-xs text-[#6B7E76]">
                    {record.createdBy ? `Created by ${record.createdBy}` : ''}
                    {record.createdBy && record.updatedBy ? ' · ' : ''}
                    {record.updatedBy ? `Updated by ${record.updatedBy}` : ''}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}
