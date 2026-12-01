import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  CheckCircle2,
  Clock3,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import { useCustomAlert } from '../../Components/CustomAlert';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import { errorMessage } from '../Loans/FormControls';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';

type Customer = {
  id: number | string;
  customer_code?: string | null;
  full_name: string;
  mobile: string;
  email?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  kyc_status?: string | null;
  created_at?: string | null;
};

type Props = {
  onBack: () => void;
  refreshKey: number;
  onViewCustomer: (customerId: number | string) => void;
  onEditCustomer: (customerId: number | string) => void;
};

export default function LoanCustomers({
  onBack,
  refreshKey,
  onViewCustomer,
  onEditCustomer,
}: Props) {
  const { showAlert } = useCustomAlert();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [kycFilter, setKycFilter] = useState('all');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [draftKycFilter, setDraftKycFilter] = useState('all');
  const [deletingCustomerId, setDeletingCustomerId] = useState<string | null>(
    null,
  );

  const loadCustomers = useCallback(async () => {
    setLoadError('');
    try {
      const response = await api.get('/loan-customers');
      if (!Array.isArray(response.data)) {
        throw new Error('The server returned an invalid customer list.');
      }
      setCustomers(response.data as Customer[]);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers, refreshKey]);

  const deleteCustomer = async (customer: Customer) => {
    const customerId = String(customer.id);
    setDeletingCustomerId(customerId);
    try {
      await api.delete(`/loan-customers/${customer.id}`);
      setCustomers(current =>
        current.filter(item => String(item.id) !== customerId),
      );
      showAlert(
        'Customer deleted',
        `${customer.full_name} was deleted successfully.`,
        { variant: 'success' },
      );
    } catch (error) {
      showAlert(
        'Could not delete customer',
        errorMessage(error),
        { variant: 'error' },
      );
    } finally {
      setDeletingCustomerId(null);
    }
  };

  const confirmDelete = (customer: Customer) => {
    showAlert(
      'Delete customer?',
      `Delete ${customer.full_name}? This cannot be undone.`,
      {
        variant: 'warning',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void deleteCustomer(customer);
            },
          },
        ],
      },
    );
  };

  const filteredCustomers = useMemo(() => {
    const search = query.trim().toLowerCase();
    return customers.filter(customer =>
      (kycFilter === 'all' ||
        String(customer.kyc_status || 'Pending').toLowerCase() === kycFilter) &&
      (!search ||
        [
          customer.full_name,
          customer.mobile,
          customer.customer_code,
          customer.email,
          customer.city,
          customer.district,
        ].some(value => String(value || '').toLowerCase().includes(search))),
    );
  }, [customers, kycFilter, query]);

  const verifiedCount = customers.filter(
    customer => customer.kyc_status?.toLowerCase() === 'verified',
  ).length;
  const pendingCount = customers.filter(
    customer => !customer.kyc_status || customer.kyc_status.toLowerCase() === 'pending',
  ).length;
  const rejectedCount = customers.filter(
    customer => customer.kyc_status?.toLowerCase() === 'rejected',
  ).length;

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Customers"
        sectionLabel="More"
        onBack={onBack}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-6 pt-4"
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
            {
              id: 'loan-customers-total',
              label: 'Total Customers',
              value: loading || loadError ? '—' : customers.length,
              icon: Users,
              palette: 'total_customers',
              trend: 'Registered customers',
            },
            {
              id: 'loan-customers-verified',
              label: 'KYC Verified',
              value: loading || loadError ? '—' : verifiedCount,
              icon: CheckCircle2,
              palette: 'active_gold_loans',
              trend: 'Verified profiles',
            },
            {
              id: 'loan-customers-pending',
              label: 'KYC Pending',
              value: loading || loadError ? '—' : pendingCount,
              icon: Clock3,
              palette: 'gold_stock_value',
              trend: 'Awaiting verification',
            },
            {
              id: 'loan-customers-rejected',
              label: 'KYC Rejected',
              value: loading || loadError ? '—' : rejectedCount,
              icon: XCircle,
              palette: 'low_stock_products',
              trend: 'Rejected profiles',
              trendUp: false,
            },
          ]}
        />
        <FilterSearchBar
          search={query}
          onSearchChange={setQuery}
          searchAccessibilityLabel="Search added customers"
          searchPlaceholder="Search name, mobile or code..."
          activeFilterCount={kycFilter === 'all' ? 0 : 1}
          onOpenFilters={() => {
            setDraftKycFilter(kycFilter);
            setFilterSheetVisible(true);
          }}
          testIDPrefix="loan-customers"
        />
        <FilterBottomSheet
          visible={filterSheetVisible}
          title="Customer filters"
          onClose={() => setFilterSheetVisible(false)}
          onReset={() => setDraftKycFilter('all')}
          onApply={() => {
            setKycFilter(draftKycFilter);
            setFilterSheetVisible(false);
          }}>
          <FilterChipGroup
            label="KYC status"
            value={draftKycFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'verified', label: 'Verified' },
              { value: 'pending', label: 'Pending' },
              { value: 'rejected', label: 'Rejected' },
            ]}
            onSelect={setDraftKycFilter}
          />
        </FilterBottomSheet>

        {loading ? (
          <AdminLoadingSkeleton variant="list" count={3} />
        ) : loadError ? (
          <View className="items-center rounded-2xl border border-rose-100 bg-white px-5 py-8">
            <Text className="text-center text-sm font-bold text-rose-700">
              Could not load customers
            </Text>
            <Text className="mt-2 text-center text-xs leading-5 text-[#6B7E76]">
              {loadError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLoading(true);
                loadCustomers();
              }}
              className="mt-4 rounded-lg bg-[#07564B] px-4 py-2">
              <Text className="text-xs font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : filteredCustomers.length === 0 ? (
          <View className="items-center rounded-2xl border border-[#E6E9E3] bg-white px-5 py-10">
            <Text className="text-base font-extrabold text-[#173F35]">
              {customers.length === 0 ? 'No customers added yet' : 'No matches found'}
            </Text>
            <Text className="mt-2 text-center text-xs leading-5 text-[#6B7E76]">
              {customers.length === 0
                ? 'Customers you add will appear here.'
                : 'Try a different name, mobile number or customer code.'}
            </Text>
          </View>
        ) : (
          <>
            <Text className="mb-2 ml-1 text-xs font-bold text-[#6B7E76]">
              {filteredCustomers.length} customer{filteredCustomers.length === 1 ? '' : 's'}
            </Text>
            {filteredCustomers.map(customer => {
              const location = [customer.city, customer.district, customer.state]
                .filter(Boolean)
                .filter((value, index, list) => list.indexOf(value) === index)
                .join(', ');
              const status = customer.kyc_status || 'Pending';
              const statusClasses =
                status.toLowerCase() === 'verified'
                  ? 'border-[#CFE6D5] bg-[#EFF9F5] text-[#07564B]'
                  : status.toLowerCase() === 'rejected'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B42332]'
                    : 'border-[#F2D98B] bg-[#FFF8E7] text-[#8A5A00]';
              const statusClassParts = statusClasses.split(' ');
              return (
                <View
                  key={String(customer.id)}
                  testID={`loan-customer-${String(customer.id)}`}
                  className="mb-3 rounded-2xl border border-[#DDBB57] bg-white p-4 shadow-sm">
                  <View className="flex-row items-start">
                    <View className="mr-3 mt-1 h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#E2B94F] bg-[#07564B] shadow-sm">
                      <Users size={21} color="#FFE08A" strokeWidth={2.2} />
                    </View>
                    <View className="flex-1 pr-2">
                      <View className="self-start rounded-full border border-[#F2D98B] bg-[#FFF3C4] px-3 py-1">
                        <Text className="text-[11px] font-bold uppercase tracking-wide text-[#8A5A00]">
                          {customer.customer_code || `Customer ${customer.id}`}
                        </Text>
                      </View>
                      <Text numberOfLines={1} className="mt-1 text-base font-extrabold text-[#173F35]">
                        {customer.full_name}
                      </Text>
                      <Text className="mt-0.5 text-xs text-[#6B7280]">
                        {customer.mobile}
                      </Text>
                    </View>
                    <View className={`rounded-full border px-2.5 py-1.5 ${statusClassParts.slice(0, 2).join(' ')}`}>
                      <Text className={`text-[10px] font-bold ${statusClassParts[2]}`}>
                        {status}
                      </Text>
                    </View>
                  </View>
                  <View className="mt-4 flex-row border-t border-[#E8D596] pt-3">
                    <View className="min-w-0 flex-1 flex-row items-center border-r border-[#E8D596] pr-2">
                      <MapPin size={18} color="#07564B" />
                      <View className="ml-1.5 min-w-0 flex-1">
                        <Text numberOfLines={1} className="text-[9px] font-semibold text-[#8A8F8B]">
                          LOCATION
                        </Text>
                        <Text numberOfLines={2} className="mt-1 text-[10px] font-bold text-[#52645F]">
                          {location || 'Not provided'}
                        </Text>
                      </View>
                    </View>
                    <View className="min-w-0 flex-1 flex-row items-center pl-2">
                      <Mail size={18} color="#A77B15" />
                      <View className="ml-1.5 min-w-0 flex-1">
                        <Text numberOfLines={1} className="text-[9px] font-semibold text-[#8A8F8B]">
                          EMAIL
                        </Text>
                        <Text numberOfLines={2} className="mt-1 text-[10px] font-bold text-[#52645F]">
                          {customer.email || 'Not provided'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View className="mt-3 flex-row border-t border-[#E8D596] pt-3">
                    <Pressable
                      testID={`loan-customer-view-${String(customer.id)}`}
                      accessibilityRole="button"
                      accessibilityLabel={`View ${customer.full_name}`}
                      onPress={() => onViewCustomer(customer.id)}
                      className="mr-2 min-h-10 flex-1 flex-row items-center justify-center rounded-xl bg-[#EFF9F5]">
                      <Eye size={15} color="#07564B" />
                      <Text className="ml-1.5 text-xs font-bold text-[#07564B]">
                        View
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`loan-customer-edit-${String(customer.id)}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${customer.full_name}`}
                      onPress={() => onEditCustomer(customer.id)}
                      className="mr-2 min-h-10 flex-1 flex-row items-center justify-center rounded-xl bg-[#F8F3E4]">
                      <Pencil size={14} color="#A77B15" />
                      <Text className="ml-1.5 text-xs font-bold text-[#8A5A00]">
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`loan-customer-delete-${String(customer.id)}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${customer.full_name}`}
                      accessibilityState={{
                        disabled: deletingCustomerId === String(customer.id),
                      }}
                      disabled={deletingCustomerId === String(customer.id)}
                      onPress={() => confirmDelete(customer)}
                      className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl bg-[#FEF2F2] disabled:opacity-60">
                      <Trash2 size={14} color="#B42332" />
                      <Text className="ml-1.5 text-xs font-bold text-[#B42332]">
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}
