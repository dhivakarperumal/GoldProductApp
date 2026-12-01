import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  CalendarDays,
  FileText,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import { errorMessage } from '../Loans/FormControls';

type Customer = {
  id: number | string;
  customer_code?: string | null;
  full_name?: string | null;
  customer_type?: string | null;
  mobile?: string | null;
  alternate_mobile?: string | null;
  email?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  occupation?: string | null;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  kyc_status?: string | null;
  guarantor_name?: string | null;
  guarantor_mobile?: string | null;
  guarantor_relationship?: string | null;
  guarantor_address?: string | null;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type CustomerDocument = {
  id: number | string;
  document_type?: string | null;
  document_side?: string | null;
  original_name?: string | null;
};

type CustomerLoan = {
  id: number | string;
  loan_number?: string | null;
  gold_pledge_number?: string | null;
  principal_amount?: number | string | null;
  maturity_date?: string | null;
  loan_status?: string | null;
};

type Props = {
  customerId: number | string;
  refreshKey: number;
  onBack: () => void;
  onEdit: () => void;
};

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? '—'
    : date.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

function formatCurrency(value?: number | string | null) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : '—';
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <View className="min-w-0 flex-1 rounded-xl border border-[#E6E9E3] bg-white p-3">
      <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A8F8B]">
        {label}
      </Text>
      <Text className="mt-1 text-sm font-bold text-[#173F35]">
        {value?.trim() || '—'}
      </Text>
    </View>
  );
}

export default function LoanCustomerDetails({
  customerId,
  refreshKey,
  onBack,
  onEdit,
}: Props) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [loans, setLoans] = useState<CustomerLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [customerResponse, documentsResponse, loansResponse] =
        await Promise.all([
          api.get(`/loan-customers/${customerId}`),
          api.get(`/loan-customers/${customerId}/documents`),
          api.get(`/customers/${customerId}/loans`),
        ]);
      if (
        !customerResponse.data ||
        typeof customerResponse.data !== 'object' ||
        !Array.isArray(documentsResponse.data) ||
        !Array.isArray(loansResponse.data)
      ) {
        throw new Error('The server returned invalid customer details.');
      }
      setCustomer(customerResponse.data as Customer);
      setDocuments(documentsResponse.data as CustomerDocument[]);
      setLoans(loansResponse.data as CustomerLoan[]);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails, refreshKey]);

  const address = useMemo(
    () =>
      [
        customer?.address,
        customer?.city,
        customer?.district,
        customer?.state,
        customer?.pincode,
      ]
        .filter((value): value is string => Boolean(value?.trim()))
        .filter((value, index, list) => list.indexOf(value) === index)
        .join(', '),
    [customer],
  );

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader title="Customer Details" sectionLabel="Customers" onBack={onBack} />
      {loading ? (
        <ScrollView contentContainerClassName="px-4 py-4">
          <AdminLoadingSkeleton variant="list" count={3} />
        </ScrollView>
      ) : loadError || !customer ? (
        <View className="m-4 items-center rounded-2xl border border-rose-100 bg-white px-5 py-8">
          <Text className="text-center text-sm font-bold text-rose-700">
            {loadError ? 'Could not load customer details' : 'Customer not found'}
          </Text>
          {loadError ? (
            <Text className="mt-2 text-center text-xs leading-5 text-[#6B7E76]">
              {loadError}
            </Text>
          ) : null}
          <Pressable
            testID="loan-customer-details-retry"
            accessibilityRole="button"
            onPress={loadDetails}
            className="mt-4 rounded-lg bg-[#07564B] px-4 py-2">
            <Text className="text-xs font-bold text-white">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          testID="loan-customer-details-content"
          className="flex-1"
          contentContainerClassName="px-4 pb-6 pt-4">
          <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-4 shadow-sm">
            <View className="flex-row items-center">
              <View className="mr-3 h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3EF]">
                <UserRound size={25} color="#07564B" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#A77B15]">
                  Customer Profile
                </Text>
                <Text className="mt-1 text-lg font-extrabold text-[#173F35]">
                  {customer.full_name || 'Customer'}
                </Text>
                <Text className="mt-0.5 text-xs text-[#6B7E76]">
                  {customer.customer_code || `Customer ${customer.id}`} · ID {customer.id}
                </Text>
              </View>
            </View>
            <View className="mt-4 flex-row items-center justify-between border-t border-[#E8D596] pt-3">
              <View className="flex-row items-center">
                <Phone size={15} color="#07564B" />
                <Text className="ml-2 text-sm font-bold text-[#52645F]">
                  {customer.mobile || 'Mobile unavailable'}
                </Text>
              </View>
              <View className="flex-row items-center rounded-full bg-[#EFF9F5] px-2.5 py-1.5">
                <ShieldCheck size={14} color="#07564B" />
                <Text className="ml-1 text-[10px] font-bold text-[#07564B]">
                  KYC {customer.kyc_status || 'Pending'}
                </Text>
              </View>
            </View>
            <Pressable
              testID="loan-customer-details-edit"
              accessibilityRole="button"
              onPress={onEdit}
              className="mt-4 items-center rounded-xl bg-[#07564B] px-4 py-3">
              <Text className="text-sm font-bold text-white">Edit Customer</Text>
            </Pressable>
          </View>

          <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-4">
            <View className="mb-3 flex-row items-center">
              <UserRound size={18} color="#07564B" />
              <Text className="ml-2 text-sm font-extrabold text-[#173F35]">
                Personal & Contact Details
              </Text>
            </View>
            <View className="gap-2">
              <Detail label="Full Name" value={customer.full_name} />
              <Detail label="Customer Type" value={customer.customer_type} />
              <Detail label="Primary Mobile" value={customer.mobile} />
              <Detail label="Alternate Mobile" value={customer.alternate_mobile} />
              <Detail label="Email" value={customer.email} />
              <Detail label="Date of Birth" value={formatDate(customer.date_of_birth)} />
              <Detail label="Gender" value={customer.gender} />
              <Detail label="Occupation" value={customer.occupation} />
              <Detail label="Residential Address" value={address || 'Address not provided'} />
              <Detail label="Internal Notes" value={customer.notes} />
              <Detail label="Customer Since" value={formatDate(customer.created_at)} />
              <Detail label="Last Updated" value={formatDate(customer.updated_at)} />
            </View>
          </View>

          <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-4">
            <View className="mb-3 flex-row items-center">
              <ShieldCheck size={18} color="#07564B" />
              <Text className="ml-2 text-sm font-extrabold text-[#173F35]">
                Guarantor / Surety Details
              </Text>
            </View>
            <View className="gap-2">
              <Detail label="Guarantor Name" value={customer.guarantor_name} />
              <Detail label="Guarantor Mobile" value={customer.guarantor_mobile} />
              <Detail label="Relationship" value={customer.guarantor_relationship} />
              <Detail label="Guarantor Address" value={customer.guarantor_address} />
            </View>
          </View>

          <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-4">
            <View className="mb-3 flex-row items-center">
              <FileText size={18} color="#07564B" />
              <Text className="ml-2 text-sm font-extrabold text-[#173F35]">
                KYC Documents ({documents.length})
              </Text>
            </View>
            {documents.length ? (
              documents.map(document => (
                <View
                  key={String(document.id)}
                  className="mb-2 rounded-xl border border-[#E6E9E3] bg-white p-3">
                  <Text className="text-xs font-bold text-[#173F35]">
                    {(document.document_type || 'Document').replaceAll('_', ' ')}
                    {document.document_side ? ` · ${document.document_side}` : ''}
                  </Text>
                  <Text numberOfLines={1} className="mt-1 text-[10px] text-[#6B7E76]">
                    {document.original_name || 'Uploaded document'}
                  </Text>
                </View>
              ))
            ) : (
              <Text className="text-xs text-[#6B7E76]">No KYC documents uploaded.</Text>
            )}
          </View>

          <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-4">
            <View className="mb-3 flex-row items-center">
              <MapPin size={18} color="#07564B" />
              <Text className="ml-2 text-sm font-extrabold text-[#173F35]">
                Loan History
              </Text>
            </View>
            {loans.length ? (
              loans.map(loan => (
                <View
                  key={String(loan.id)}
                  className="mb-2 rounded-xl border border-[#E6E9E3] bg-white p-3">
                  <Text className="text-xs font-extrabold text-[#07564B]">
                    {loan.loan_number || `Loan ${loan.id}`}
                  </Text>
                  <Text className="mt-1 text-xs text-[#52645F]">
                    Pledge: {loan.gold_pledge_number || '—'} · {formatCurrency(loan.principal_amount)}
                  </Text>
                  <View className="mt-1 flex-row items-center">
                    <CalendarDays size={12} color="#6B7E76" />
                    <Text className="ml-1 text-[10px] text-[#6B7E76]">
                      Maturity {formatDate(loan.maturity_date)} · {loan.loan_status || 'Unknown'}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text className="text-xs text-[#6B7E76]">No loans found for this customer.</Text>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
