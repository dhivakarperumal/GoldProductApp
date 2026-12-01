import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import { errorMessage } from '../Loans/FormControls';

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
};

type Props = { onBack: () => void };

export default function LoanCustomers({ onBack }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');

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
    void loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return customers;
    return customers.filter(customer =>
      [
        customer.full_name,
        customer.mobile,
        customer.customer_code,
        customer.email,
        customer.city,
        customer.district,
      ].some(value => String(value || '').toLowerCase().includes(search)),
    );
  }, [customers, query]);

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
              void loadCustomers();
            }}
            tintColor="#07564B"
          />
        }>
        <View className="mb-4 rounded-2xl bg-[#173F35] p-4">
          <Text className="text-xs font-bold uppercase tracking-wider text-[#EAD78A]">
            Customer directory
          </Text>
          <Text className="mt-1 text-xl font-extrabold text-white">
            Added customers
          </Text>
          <Text className="mt-1 text-xs text-[#DCE8E4]">
            Browse the customers registered for your shop.
          </Text>
        </View>

        <View className="mb-3 flex-row items-center rounded-xl border border-[#E6E9E3] bg-white px-3">
          <TextInput
            accessibilityLabel="Search added customers"
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, mobile or code"
            placeholderTextColor="#9AA6A1"
            className="min-h-12 flex-1 text-sm text-[#173F35]"
          />
        </View>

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
                void loadCustomers();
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
              const initials = customer.full_name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part[0] || '')
                .join('')
                .toUpperCase();
              const location = [customer.city, customer.district, customer.state]
                .filter(Boolean)
                .filter((value, index, list) => list.indexOf(value) === index)
                .join(', ');
              return (
                <View
                  key={String(customer.id)}
                  testID={`loan-customer-${String(customer.id)}`}
                  className="mb-3 rounded-2xl border border-[#E6E9E3] bg-white p-4">
                  <View className="flex-row items-center">
                    <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-[#EAF3EF]">
                      <Text className="text-sm font-extrabold text-[#07564B]">
                        {initials || '?'}
                      </Text>
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-sm font-extrabold text-[#173F35]">
                        {customer.full_name}
                      </Text>
                      <Text className="mt-1 text-xs font-semibold text-[#52645F]">
                        {customer.mobile}
                      </Text>
                    </View>
                    {customer.kyc_status ? (
                      <View className="ml-2 rounded-full bg-[#EAF3EF] px-2.5 py-1">
                        <Text className="text-[10px] font-bold text-[#07564B]">
                          {customer.kyc_status}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View className="mt-3 border-t border-[#EEF0EC] pt-3">
                    <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A9892]">
                      {customer.customer_code || `Customer #${customer.id}`}
                    </Text>
                    {customer.email ? (
                      <Text numberOfLines={1} className="mt-1 text-xs text-[#52645F]">
                        {customer.email}
                      </Text>
                    ) : null}
                    {location ? (
                      <Text numberOfLines={1} className="mt-1 text-xs text-[#52645F]">
                        {location}
                      </Text>
                    ) : null}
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
