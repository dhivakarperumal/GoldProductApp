import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Pdf from 'react-native-pdf';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Download,
  DollarSign,
  FileText,
  HandCoins,
  Layers,
  MapPin,
  Menu,
  Phone,
  ShoppingBag,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import api, { API_BASE_URL } from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import { useCustomAlert } from '../../Components/CustomAlert';
import DashboardMetricCard, {
  dashboardMetricPalettes,
} from '../Components/DashboardMetricCard';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import { errorMessage } from '../Loans/FormControls';

const styles = StyleSheet.create({
  documentViewer: { flex: 1, width: '100%' },
});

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
  photo_url?: string | null;
  guarantor_photo_url?: string | null;
  guarantor_name?: string | null;
  guarantor_mobile?: string | null;
  guarantor_email?: string | null;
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
  file_ref?: string | null;
  mime_type?: string | null;
};

type CustomerLoan = {
  id: number | string;
  loan_number?: string | null;
  gold_pledge_number?: string | null;
  jewellery_type?: string | null;
  metal_type?: string | null;
  gold_purity?: string | null;
  rate_unit?: string | null;
  gross_weight?: number | string | null;
  stone_weight?: number | string | null;
  net_gold_weight?: number | string | null;
  gold_valuation?: number | string | null;
  gold_rate_per_gram?: number | string | null;
  gold_rate_date?: string | null;
  principal_amount?: number | string | null;
  outstanding_principal?: number | string | null;
  interest_type?: string | null;
  interest_rate?: number | string | null;
  fixed_interest_amount?: number | string | null;
  interest_frequency?: string | null;
  processing_fee?: number | string | null;
  other_charges?: number | string | null;
  payment_frequency?: string | null;
  loan_date?: string | null;
  interest_calculation_start_date?: string | null;
  maturity_date?: string | null;
  loan_status?: string | null;
  paid_amount?: number | string | null;
  release_status?: string | null;
  gold_released_to?: string | null;
  gold_released_at?: string | null;
  created_at?: string | null;
  notes?: string | null;
};

type CustomerOrder = {
  id: number | string;
  order_no?: string | null;
  created_at?: string | null;
  total_amount?: number | string | null;
  order_status?: string | null;
  payment_status?: string | null;
  items?: unknown;
};

type CustomerBill = {
  id: number | string;
  invoice_no?: string | null;
  created_at?: string | null;
  total_amount?: number | string | null;
  payment_status?: string | null;
  products?: unknown;
};

type Props = {
  customerId: number | string;
  refreshKey: number;
  onBack: () => void;
  onEdit: () => void;
  onViewLoan?: (loanId: number | string) => void;
};

type CustomerDetailsTab = 'personal' | 'guarantor' | 'kyc' | 'loans' | 'orders' | 'billing';

const CUSTOMER_DETAIL_TABS: {
  id: CustomerDetailsTab;
  label: string;
  icon: typeof UserRound;
}[] = [
  { id: 'personal', label: 'Personal & Contact', icon: UserRound },
  { id: 'guarantor', label: 'Guarantor / Surety', icon: ShieldCheck },
  { id: 'kyc', label: 'KYC Documents', icon: FileText },
  { id: 'loans', label: 'Loan History', icon: MapPin },
  { id: 'orders', label: 'Take Order History', icon: ShoppingBag },
  { id: 'billing', label: 'Billing History', icon: CreditCard },
];

function formatDate(value?: string | null, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? '—'
    : date.toLocaleString('en-IN', includeTime ? undefined : { dateStyle: 'medium' });
}

function formatCurrency(value?: number | string | null) {
  if (value == null || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : '—';
}

function getPrivateResourceUrl(reference?: string | null) {
  if (!reference) return '';
  const path = reference.startsWith('/api/')
    ? reference.slice(4)
    : reference;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

function parseArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null && !Array.isArray(item),
    );
  }
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is Record<string, unknown> =>
            typeof item === 'object' && item !== null && !Array.isArray(item),
        )
      : [];
  } catch {
    return [];
  }
}

function Detail({
  label,
  value,
  className = '',
}: {
  label: string;
  value?: unknown;
  className?: string;
}) {
  const displayValue = value == null || value === '' ? '—' : String(value);
  return (
    <View
      className={`min-w-0 rounded-xl border border-[#E6E9E3] bg-white p-3 ${className}`}>
      <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A8F8B]">
        {label}
      </Text>
      <Text className="mt-1 text-sm font-bold text-[#173F35]">
        {displayValue.trim() || '—'}
      </Text>
    </View>
  );
}

function SectionCard({
  icon: Icon,
  eyebrow,
  title,
  badge,
  testID,
  children,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  badge?: string | number;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View
      testID={testID}
      className="mb-4 overflow-hidden rounded-[24px] border border-[#E8D596] bg-white shadow-sm">
      <View className="flex-row items-center bg-[#07564B] px-4 py-4">
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
          <Icon size={21} color="#EAD78A" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#EAD78A]">
            {eyebrow}
          </Text>
          <Text className="mt-1 text-base font-extrabold text-white">{title}</Text>
        </View>
        {badge != null ? (
          <View className="ml-2 min-w-8 items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-1">
            <Text className="text-xs font-extrabold text-white">{badge}</Text>
          </View>
        ) : null}
      </View>
      <View className="p-4">{children}</View>
    </View>
  );
}

export default function LoanCustomerDetails({
  customerId,
  refreshKey,
  onBack,
  onEdit,
  onViewLoan,
}: Props) {
  const { showAlert } = useCustomAlert();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [loans, setLoans] = useState<CustomerLoan[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [billings, setBillings] = useState<CustomerBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState('');
  const [activeTab, setActiveTab] = useState<CustomerDetailsTab>('personal');
  const [sectionDrawerVisible, setSectionDrawerVisible] = useState(false);
  const [expandedLoanIds, setExpandedLoanIds] = useState<Set<string>>(() => new Set());
  const [authToken, setAuthToken] = useState('');
  const [viewingDocument, setViewingDocument] =
    useState<CustomerDocument | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [unavailableGuarantorPhoto, setUnavailableGuarantorPhoto] = useState('');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('userToken')
      .then(token => {
        if (active) setAuthToken(token || '');
      })
      .catch(error => {
        if (active) {
          showAlert('Could not access customer files', errorMessage(error), {
            variant: 'error',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [showAlert]);

  const openDocument = async (document: CustomerDocument) => {
    if (!document.file_ref) {
      showAlert('Document unavailable', 'This document has no file reference.', {
        variant: 'warning',
      });
      return;
    }
    try {
      const token = authToken || (await AsyncStorage.getItem('userToken'));
      if (!token) {
        throw new Error('Your session has expired. Sign in again to view documents.');
      }
      setAuthToken(token);
      setDocumentError('');
      setViewingDocument(document);
    } catch (error) {
      showAlert('Could not open document', errorMessage(error), {
        variant: 'error',
      });
    }
  };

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

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      const [ordersResponse, billingsResponse] = await Promise.all([
        api.get('/tack-orders', { params: { customer_id: customerId } }),
        api.get('/billings', { params: { customer_id: customerId } }),
      ]);
      if (!Array.isArray(ordersResponse.data) || !Array.isArray(billingsResponse.data)) {
        throw new Error('The server returned invalid order or billing history.');
      }
      setOrders(ordersResponse.data as CustomerOrder[]);
      setBillings(billingsResponse.data as CustomerBill[]);
    } catch (error) {
      setActivityError(errorMessage(error));
    } finally {
      setActivityLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadDetails();
    loadActivity();
  }, [loadActivity, loadDetails, refreshKey]);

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
  const documentUrl = getPrivateResourceUrl(viewingDocument?.file_ref);
  const documentHeaders = { Authorization: `Bearer ${authToken}` };
  const activeLoans = loans.filter(
    loan => loan.loan_status?.toLowerCase() !== 'completed',
  );
  const loanSummary = loans.reduce(
    (summary, loan) => {
      summary.loanAmountCents += Math.round((Number(loan.principal_amount) || 0) * 100);
      summary.paidAmountCents += Math.round((Number(loan.paid_amount) || 0) * 100);
      if (loan.loan_status?.toLowerCase() === 'pending') summary.pendingLoanCount += 1;
      return summary;
    },
    { loanAmountCents: 0, paidAmountCents: 0, pendingLoanCount: 0 },
  );
  const tabCounts: Partial<Record<CustomerDetailsTab, number>> = {
    kyc: documents.length,
    loans: loans.length,
    orders: orders.length,
    billing: billings.length,
  };
  const loanMetrics = [
    {
      id: 'total-loan-amount',
      label: 'Total Loan Amount',
      value: formatCurrency(loanSummary.loanAmountCents / 100),
      description: 'Original principal across loans',
      icon: DollarSign,
      palette: 'active_gold_loans',
    },
    {
      id: 'amount-paid',
      label: 'Amount Paid',
      value: formatCurrency(loanSummary.paidAmountCents / 100),
      description: 'Collected from loan payments',
      icon: CheckCircle2,
      palette: 'today_collection',
    },
    {
      id: 'pending-loans',
      label: 'Pending Loans',
      value: String(loanSummary.pendingLoanCount),
      description: 'Awaiting approval or processing',
      icon: Clock3,
      palette: 'completed_loans',
    },
    {
      id: 'loan-count',
      label: 'Loan Count',
      value: String(loans.length),
      description: 'All recorded loans',
      icon: Layers,
      palette: 'total_customers',
    },
  ];

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader title="Customer Details" sectionLabel="Customers" onBack={onBack} />
      {loading ? (
        <ScrollView
          testID="loan-customer-details-loading"
          className="flex-1"
          contentContainerClassName="px-4 pb-6 pt-4">
          <AdminLoadingSkeleton variant="customerDetails" />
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
        <View className="flex-1">
          <Pressable
            testID="customer-details-open-sections"
            accessibilityRole="button"
            accessibilityLabel={`Open customer sections. Current section: ${
              CUSTOMER_DETAIL_TABS.find(tab => tab.id === activeTab)?.label
            }`}
            onPress={() => setSectionDrawerVisible(true)}
            className="mx-4 mb-4 mt-4 min-h-14 flex-row items-center rounded-2xl border border-[#07564B] bg-[#07564B] px-4 shadow-sm">
            <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Menu size={19} color="#FFFFFF" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-[#EAD78A]">
                Customer Sections
              </Text>
              <Text className="mt-0.5 text-sm font-extrabold text-white">
                {CUSTOMER_DETAIL_TABS.find(tab => tab.id === activeTab)?.label}
              </Text>
            </View>
            <ChevronDown size={18} color="#FFFFFF" />
          </Pressable>

          <ScrollView
            testID="loan-customer-details-content"
            className="flex-1"
            contentContainerClassName="px-4 pb-6 pt-0">
          <View
            accessibilityLabel="Customer loan summary"
            className="mb-4 flex-row flex-wrap justify-between">
            {loanMetrics.map(({ id, label, value, description, icon, palette }) => (
              <DashboardMetricCard
                key={id}
                id={`customer-${id}`}
                testID={`customer-loan-metric-${id}`}
                label={label}
                value={value}
                icon={icon}
                palette={dashboardMetricPalettes[palette]}
                trend={description}
                className="mb-3 w-[48%] grow-0 basis-[48%]"
              />
            ))}
          </View>

          <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-4 shadow-sm">
            <View className="flex-row items-center">
              {customer.photo_url && authToken ? (
                <Image
                  accessibilityLabel={`${customer.full_name || 'Customer'} profile photo`}
                  source={{
                    uri: getPrivateResourceUrl(customer.photo_url),
                    headers: documentHeaders,
                  }}
                  resizeMode="cover"
                  className="mr-3 h-14 w-14 rounded-2xl"
                />
              ) : (
                <View className="mr-3 h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3EF]">
                  <UserRound size={25} color="#07564B" />
                </View>
              )}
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

          {activeTab === 'personal' ? (
            <SectionCard
              testID="customer-personal-details-section"
              icon={UserRound}
              eyebrow="Customer Profile"
              title="Personal & Contact Details">
              <View className="flex-row flex-wrap justify-between">
                <Detail label="Full Name" value={customer.full_name} className="mb-2 w-[48%]" />
                <Detail label="Customer Type" value={customer.customer_type} className="mb-2 w-[48%]" />
                <Detail label="Primary Mobile" value={customer.mobile} className="mb-2 w-[48%]" />
                <Detail label="Alternate Mobile" value={customer.alternate_mobile} className="mb-2 w-[48%]" />
                <Detail label="Email" value={customer.email} className="mb-2 w-[48%]" />
                <Detail label="Date of Birth" value={formatDate(customer.date_of_birth)} className="mb-2 w-[48%]" />
                <Detail label="Gender" value={customer.gender} className="mb-2 w-[48%]" />
                <Detail label="Occupation" value={customer.occupation} className="mb-2 w-[48%]" />
                <Detail
                  label="Residential Address"
                  value={address || 'Address not provided'}
                  className="mb-2 w-full"
                />
                <Detail label="Internal Notes" value={customer.notes} className="mb-2 w-full" />
                <Detail label="Customer Since" value={formatDate(customer.created_at)} className="mb-2 w-[48%]" />
                <Detail label="Last Updated" value={formatDate(customer.updated_at)} className="mb-2 w-[48%]" />
              </View>
            </SectionCard>
          ) : null}

          {activeTab === 'guarantor' ? (
            <View
              testID="guarantor-details-section"
              className="mb-4 overflow-hidden rounded-[24px] border border-[#E8D596] bg-white shadow-sm">
              <View className="flex-row items-center bg-[#07564B] px-4 py-4">
                <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                  <ShieldCheck size={21} color="#EAD78A" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-[#EAD78A]">
                    Guarantor Profile
                  </Text>
                  <Text className="mt-1 text-base font-extrabold text-white">
                    Guarantor / Surety Details
                  </Text>
                </View>
              </View>

              <View className="p-4">
                <View className="mb-4 flex-row items-center rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-3">
                  {customer.guarantor_photo_url &&
                  authToken &&
                  unavailableGuarantorPhoto !== customer.guarantor_photo_url ? (
                    <Image
                      accessibilityLabel="Guarantor photo"
                      source={{
                        uri: getPrivateResourceUrl(customer.guarantor_photo_url),
                        headers: documentHeaders,
                      }}
                      resizeMode="cover"
                      onError={() =>
                        setUnavailableGuarantorPhoto(
                          customer.guarantor_photo_url || '',
                        )
                      }
                      className="mr-3 h-14 w-14 rounded-2xl"
                    />
                  ) : (
                    <View className="mr-3 h-14 w-14 items-center justify-center rounded-2xl bg-[#E1F0EA]">
                      {customer.guarantor_name?.trim() ? (
                        <Text className="text-xl font-extrabold text-[#07564B]">
                          {customer.guarantor_name.trim().charAt(0).toUpperCase()}
                        </Text>
                      ) : (
                        <UserRound size={24} color="#07564B" />
                      )}
                    </View>
                  )}
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-bold text-[#173F35]">
                      {customer.guarantor_name?.trim() || 'Guarantor photo'}
                    </Text>
                    <Text className="mt-1 text-xs leading-5 text-[#6B7E76]">
                      {customer.guarantor_photo_url
                        ? unavailableGuarantorPhoto === customer.guarantor_photo_url
                          ? 'Photo could not be loaded'
                          : 'Profile photo on file'
                        : 'No profile photo provided'}
                    </Text>
                  </View>
                </View>

                <View className="mb-3 flex-row items-center">
                  <View className="mr-2 h-1.5 w-1.5 rounded-full bg-[#C49A36]" />
                  <Text className="text-[10px] font-extrabold uppercase tracking-widest text-[#6B7E76]">
                    Contact & relationship
                  </Text>
                </View>
                <View className="flex-row flex-wrap justify-between">
                  <Detail
                    label="Guarantor Name"
                    value={customer.guarantor_name}
                    className="mb-2 w-[48%]"
                  />
                  <Detail
                    label="Mobile Number"
                    value={customer.guarantor_mobile}
                    className="mb-2 w-[48%]"
                  />
                  <Detail
                    label="Email Address"
                    value={customer.guarantor_email}
                    className="mb-2 w-[48%]"
                  />
                  <Detail
                    label="Relationship"
                    value={customer.guarantor_relationship}
                    className="mb-2 w-[48%]"
                  />
                  <Detail
                    label="Guarantor Address"
                    value={customer.guarantor_address}
                    className="w-full"
                  />
                </View>
              </View>
            </View>
          ) : null}

          {activeTab === 'kyc' ? (
            <SectionCard
              testID="customer-kyc-documents-section"
              icon={FileText}
              eyebrow="Identity verification"
              title="KYC Documents"
              badge={documents.length}>
              {documents.length ? (
                documents.map(document => (
                  <View
                    key={String(document.id)}
                    className="mb-3 overflow-hidden rounded-2xl border border-[#E6E9E3] bg-[#F8F7F2] p-3">
                    <View className="flex-row items-center">
                      <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-[#E1F0EA]">
                        <FileText size={20} color="#07564B" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-extrabold capitalize text-[#173F35]">
                          {(document.document_type || 'Document').replaceAll('_', ' ')}
                        </Text>
                        <Text numberOfLines={1} className="mt-1 text-xs text-[#6B7E76]">
                          {document.original_name || 'Uploaded document'}
                        </Text>
                      </View>
                      {document.document_side ? (
                        <View className="ml-2 rounded-full bg-white px-2.5 py-1">
                          <Text className="text-[10px] font-bold capitalize text-[#52645F]">
                            {document.document_side}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Pressable
                      testID={`loan-customer-document-${String(document.id)}`}
                      accessibilityRole="button"
                      onPress={() => openDocument(document)}
                      className="mt-3 flex-row items-center justify-center rounded-xl bg-[#07564B] px-3 py-2.5">
                      <Download size={14} color="#FFFFFF" />
                      <Text className="ml-2 text-xs font-bold text-white">
                        View document
                      </Text>
                    </Pressable>
                  </View>
                ))
              ) : (
                <View className="items-center rounded-2xl border border-dashed border-[#D5DDD6] bg-[#F8F7F2] px-4 py-8">
                  <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F0EA]">
                    <FileText size={22} color="#07564B" />
                  </View>
                  <Text className="text-sm font-bold text-[#173F35]">
                    No KYC documents yet
                  </Text>
                  <Text className="mt-1 text-center text-xs leading-5 text-[#6B7E76]">
                    Uploaded identity documents will appear here.
                  </Text>
                </View>
              )}
            </SectionCard>
          ) : null}

          {activeTab === 'loans' ? (
            <SectionCard
              testID="customer-loan-history-section"
              icon={HandCoins}
              eyebrow="Repayment overview"
              title="Loan History"
              badge={loans.length}>
              <View className="mb-4 flex-row gap-3">
                <View className="flex-1 rounded-2xl border border-[#DDEBE3] bg-[#F1F8F3] p-3">
                  <Text className="text-[10px] font-bold uppercase tracking-wide text-[#6B7E76]">
                    Unfinished loans
                  </Text>
                  <Text className="mt-1 text-xl font-black text-[#07564B]">
                    {activeLoans.length}
                  </Text>
                </View>
                <View className="flex-1 rounded-2xl border border-[#F0E4BE] bg-[#FFFAED] p-3">
                  <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A6B25]">
                    Total loans
                  </Text>
                  <Text className="mt-1 text-xl font-black text-[#8A6B25]">
                    {loans.length}
                  </Text>
                </View>
              </View>
            {loans.length ? (
              loans.map(loan => {
                const status = loan.loan_status || 'Unknown';
                const isExpanded = expandedLoanIds.has(String(loan.id));
                const weightUnit = loan.rate_unit === 'carat' ? 'ct' : 'g';
                const statusStyle =
                  status.toLowerCase() === 'active'
                    ? 'bg-[#EFF9F5] text-[#07564B]'
                    : status.toLowerCase() === 'completed'
                      ? 'bg-[#EEF2FF] text-[#4338CA]'
                      : status.toLowerCase() === 'overdue'
                        ? 'bg-[#FEF2F2] text-[#B42332]'
                        : 'bg-[#F3F4F1] text-[#52645F]';
                const [statusBackground, statusText] = statusStyle.split(' ');
                const goldDetails: [string, unknown][] = [
                  ['Jewellery / Item', loan.jewellery_type],
                  ['Metal', loan.metal_type],
                  ['Purity', loan.gold_purity],
                  ['Gross Weight', loan.gross_weight == null ? '—' : `${loan.gross_weight} ${weightUnit}`],
                  ['Stone Weight', loan.stone_weight == null ? '—' : `${loan.stone_weight} ${weightUnit}`],
                  ['Net Pledged Weight', loan.net_gold_weight == null ? '—' : `${loan.net_gold_weight} ${weightUnit}`],
                  ['Gold Valuation', formatCurrency(loan.gold_valuation)],
                  ['Rate at Loan Date', loan.gold_rate_per_gram == null
                    ? '—'
                    : `${formatCurrency(loan.gold_rate_per_gram)} / ${weightUnit}`],
                  ['Rate Date', formatDate(loan.gold_rate_date)],
                ];
                const financeDetails: [string, unknown][] = [
                  ['Loan Amount', formatCurrency(loan.principal_amount)],
                  ['Outstanding Principal', formatCurrency(loan.outstanding_principal)],
                  ['Interest Method', loan.interest_type],
                  ['Interest Rate', loan.interest_rate == null ? '—' : `${loan.interest_rate}%`],
                  ['Fixed Interest Amount', formatCurrency(loan.fixed_interest_amount)],
                  ['Interest Frequency', loan.interest_frequency?.replaceAll('_', ' ')],
                  ['Processing Fee', formatCurrency(loan.processing_fee)],
                  ['Other Charges', formatCurrency(loan.other_charges)],
                  ['Payment Frequency', loan.payment_frequency],
                  ['Loan Date', formatDate(loan.loan_date)],
                  ['Interest Starts', formatDate(loan.interest_calculation_start_date)],
                  ['Maturity Date', formatDate(loan.maturity_date)],
                  ['Amount Paid', formatCurrency(loan.paid_amount)],
                ];
                const releaseDetails: [string, unknown][] = [
                  ['Release Status', loan.release_status],
                  ['Gold Released To', loan.gold_released_to],
                  ['Released At', formatDate(loan.gold_released_at, true)],
                  ['Created At', formatDate(loan.created_at, true)],
                ];
                const detailGroups = [
                  { title: 'Pledged Gold / Item', details: goldDetails },
                  { title: 'Loan & Repayment', details: financeDetails },
                  { title: 'Release & Record', details: releaseDetails },
                ];
                return (
                  <View
                    key={String(loan.id)}
                    testID={`loan-history-card-${String(loan.id)}`}
                    className="mb-3 overflow-hidden rounded-2xl border border-[#E3E9E3] bg-white shadow-sm">
                    <View className="flex-row items-center justify-between border-b border-[#EDF0EC] px-3 py-3">
                      <View className="min-w-0 flex-1 flex-row items-center">
                        <View className="mr-2.5 h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EF]">
                          <HandCoins size={19} color="#07564B" />
                        </View>
                        <View className="min-w-0 flex-1">
                          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#8A8F8B]">
                            Loan number
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="mt-0.5 text-xs font-extrabold text-[#173F35]">
                            {loan.loan_number || `Loan ${loan.id}`}
                          </Text>
                        </View>
                      </View>
                      <View className={`ml-2 rounded-full px-2.5 py-1 ${statusBackground}`}>
                        <Text className={`text-[10px] font-bold ${statusText}`}>
                          {status}
                        </Text>
                      </View>
                      <Pressable
                        testID={`loan-history-expand-${String(loan.id)}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${isExpanded ? 'Hide' : 'Show'} details for loan ${loan.loan_number || loan.id}`}
                        accessibilityState={{ expanded: isExpanded }}
                        onPress={() => setExpandedLoanIds(current => {
                          const next = new Set(current);
                          if (isExpanded) next.delete(String(loan.id));
                          else next.add(String(loan.id));
                          return next;
                        })}
                        className="ml-2 h-9 w-9 items-center justify-center rounded-lg border border-[#E6E9E3]">
                        <ChevronDown
                          size={18}
                          color="#07564B"
                          style={{ transform: [{ rotate: isExpanded ? '180deg' : '0deg' }] }}
                        />
                      </Pressable>
                      {onViewLoan ? (
                        <Pressable
                          testID={`loan-history-open-${String(loan.id)}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Open loan ${loan.loan_number || loan.id}`}
                          onPress={() => onViewLoan(loan.id)}
                          className="ml-2 rounded-lg bg-[#07564B] px-3 py-2">
                          <Text className="text-[10px] font-bold text-white">Open Loan</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <View className="p-3">
                      <View className="flex-row items-center rounded-xl bg-[#F7F9F6] px-3 py-2.5">
                        <View className="min-w-0 flex-1">
                          <Text className="text-[9px] font-bold uppercase tracking-wide text-[#8A8F8B]">
                            Principal amount
                          </Text>
                          <Text className="mt-1 text-base font-extrabold text-[#07564B]">
                            {formatCurrency(loan.principal_amount)}
                          </Text>
                        </View>
                        <View className="mx-3 h-9 w-px bg-[#DDE5DE]" />
                        <View className="min-w-0 flex-1">
                          <Text className="text-[9px] font-bold uppercase tracking-wide text-[#8A8F8B]">
                            Maturity date
                          </Text>
                          <View className="mt-1 flex-row items-center">
                            <CalendarDays size={13} color="#A77B15" />
                            <Text
                              numberOfLines={1}
                              className="ml-1.5 flex-1 text-xs font-bold text-[#52645F]">
                              {formatDate(loan.maturity_date)}
                            </Text>
                          </View>
                        </View>
                      </View>
                      {isExpanded ? (
                        <View className="mt-3 border-t border-[#EDF0EC] pt-3">
                          {detailGroups.map(group => (
                            <View key={group.title} className="mb-3">
                              <Text className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-[#6B7E76]">
                                {group.title}
                              </Text>
                              <View className="gap-2">
                                {group.details.map(([label, value]) => (
                                  <Detail key={label} label={label} value={value} />
                                ))}
                              </View>
                            </View>
                          ))}
                          {loan.notes ? <Detail label="Loan Notes" value={loan.notes} /> : null}
                        </View>
                      ) : null}
                      <View className="mt-3 flex-row items-center">
                        <FileText size={14} color="#A77B15" />
                        <Text className="ml-2 text-[10px] font-bold uppercase tracking-wide text-[#8A8F8B]">
                          Pledge number
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="ml-2 flex-1 text-xs font-semibold text-[#52645F]">
                          {loan.gold_pledge_number || '—'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View className="items-center rounded-2xl border border-dashed border-[#D5DDD6] bg-[#F8F7F2] px-4 py-8">
                <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F0EA]">
                  <HandCoins size={22} color="#07564B" />
                </View>
                <Text className="text-sm font-bold text-[#173F35]">No loans yet</Text>
                <Text className="mt-1 text-center text-xs leading-5 text-[#6B7E76]">
                  Customer loan records will appear here.
                </Text>
              </View>
            )}
            </SectionCard>
          ) : null}

          {activeTab === 'orders' ? (
            <SectionCard
              testID="customer-order-history-section"
              icon={ShoppingBag}
              eyebrow="Purchase activity"
              title="Take Order History"
              badge={orders.length}>
              {activityLoading ? (
                <Text className="rounded-2xl border border-[#E6E9E3] bg-[#F8F7F2] p-4 text-xs text-[#6B7E76]">
                  Loading purchase history...
                </Text>
              ) : activityError ? (
                <View className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                  <Text accessibilityRole="alert" className="text-xs text-rose-700">
                    {activityError}
                  </Text>
                  <Pressable
                    testID="customer-activity-retry"
                    accessibilityRole="button"
                    onPress={loadActivity}
                    className="mt-3 self-start rounded-lg bg-[#07564B] px-3 py-2">
                    <Text className="text-xs font-bold text-white">Try again</Text>
                  </Pressable>
                </View>
              ) : orders.length === 0 ? (
                <View className="items-center rounded-2xl border border-dashed border-[#D5DDD6] bg-[#F8F7F2] px-4 py-8">
                  <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F0EA]">
                    <ShoppingBag size={22} color="#07564B" />
                  </View>
                  <Text className="text-sm font-bold text-[#173F35]">No take orders yet</Text>
                  <Text className="mt-1 text-center text-xs leading-5 text-[#6B7E76]">
                    Customer purchase orders will appear here.
                  </Text>
                </View>
              ) : (
                orders.map(order => (
                  <View
                    key={String(order.id)}
                    testID={`customer-order-${String(order.id)}`}
                    className="mb-3 overflow-hidden rounded-2xl border border-[#E8D596] bg-white shadow-sm">
                    <View className="flex-row items-center bg-[#F4F7F4] p-3">
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#E1F0EA]">
                        <ShoppingBag size={18} color="#07564B" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-[9px] font-bold uppercase tracking-widest text-[#8A8F8B]">
                          Take order
                        </Text>
                        <Text className="mt-0.5 text-sm font-extrabold text-[#173F35]">
                          {order.order_no || `Order #${order.id}`}
                        </Text>
                        <Text className="mt-1 text-[10px] text-[#6B7E76]">
                          {formatDate(order.created_at, true)}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className="text-base font-black text-[#07564B]">
                          {formatCurrency(order.total_amount)}
                        </Text>
                      </View>
                    </View>
                    <View className="flex-row flex-wrap gap-2 border-b border-[#EDF0EC] px-3 py-2">
                      <View className="rounded-full bg-[#EAF3EF] px-2.5 py-1">
                        <Text className="text-[10px] font-bold text-[#07564B]">
                          {order.order_status || 'Status unavailable'}
                        </Text>
                      </View>
                      <View className="rounded-full bg-[#FFF6DF] px-2.5 py-1">
                        <Text className="text-[10px] font-bold text-[#8A6B25]">
                          Payment: {order.payment_status || '—'}
                        </Text>
                      </View>
                    </View>
                    <View className="divide-y divide-[#F1F2EE] px-3">
                      {parseArray(order.items).map((item, index) => {
                        const quantity = Number(item.quantity) || 1;
                        const total = item.total_price == null
                          ? (Number(item.price) || 0) * quantity
                          : Number(item.total_price);
                        const variants = [
                          item.variant_color,
                          item.variant_size,
                          item.net_gold_weight ? `${item.net_gold_weight} g` : '',
                        ].map(value => value == null ? '' : String(value)).filter(Boolean);
                        return (
                          <View
                            key={`${String(item.product_id || item.product_name || 'product')}-${index}`}
                            className="flex-row flex-wrap items-center justify-between gap-2 py-3">
                            <View className="min-w-0 flex-1">
                              <Text className="text-xs font-bold text-[#52645F]">
                                {String(item.product_name || 'Product')}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#6B7E76]">
                                Qty {quantity}{variants.length ? ` · ${variants.join(' · ')}` : ''}
                              </Text>
                            </View>
                            <View className="rounded-lg bg-[#F4F7F4] px-2.5 py-1.5">
                              <Text className="text-xs font-extrabold text-[#173F35]">
                                {formatCurrency(total)}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </SectionCard>
          ) : null}

          {activeTab === 'billing' ? (
            <SectionCard
              testID="customer-billing-history-section"
              icon={CreditCard}
              eyebrow="Invoice activity"
              title="Billing History"
              badge={billings.length}>
              {activityLoading ? (
                <Text className="rounded-2xl border border-[#E6E9E3] bg-[#F8F7F2] p-4 text-xs text-[#6B7E76]">
                  Loading billing history...
                </Text>
              ) : activityError ? (
                <View className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                  <Text accessibilityRole="alert" className="text-xs text-rose-700">
                    {activityError}
                  </Text>
                  <Pressable
                    testID="customer-activity-retry"
                    accessibilityRole="button"
                    onPress={loadActivity}
                    className="mt-3 self-start rounded-lg bg-[#07564B] px-3 py-2">
                    <Text className="text-xs font-bold text-white">Try again</Text>
                  </Pressable>
                </View>
              ) : billings.length === 0 ? (
                <View className="items-center rounded-2xl border border-dashed border-[#D5DDD6] bg-[#F8F7F2] px-4 py-8">
                  <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F0EA]">
                    <CreditCard size={22} color="#07564B" />
                  </View>
                  <Text className="text-sm font-bold text-[#173F35]">No bills yet</Text>
                  <Text className="mt-1 text-center text-xs leading-5 text-[#6B7E76]">
                    Customer invoices will appear here.
                  </Text>
                </View>
              ) : (
                billings.map(bill => (
                  <View
                    key={String(bill.id)}
                    testID={`customer-billing-${String(bill.id)}`}
                    className="mb-3 overflow-hidden rounded-2xl border border-[#E8D596] bg-white shadow-sm">
                    <View className="flex-row items-center bg-[#F4F7F4] p-3">
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#E1F0EA]">
                        <CreditCard size={18} color="#07564B" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-[9px] font-bold uppercase tracking-widest text-[#8A8F8B]">
                          Invoice
                        </Text>
                        <Text className="mt-0.5 text-sm font-extrabold text-[#173F35]">
                          {bill.invoice_no || `Bill #${bill.id}`}
                        </Text>
                        <Text className="mt-1 text-[10px] text-[#6B7E76]">
                          {formatDate(bill.created_at, true)}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className="text-base font-black text-[#07564B]">
                          {formatCurrency(bill.total_amount)}
                        </Text>
                      </View>
                    </View>
                    <View className="border-b border-[#EDF0EC] px-3 py-2">
                      <View className="self-start rounded-full bg-[#FFF6DF] px-2.5 py-1">
                        <Text className="text-[10px] font-bold text-[#8A6B25]">
                          Payment: {bill.payment_status || '—'}
                        </Text>
                      </View>
                    </View>
                    <View className="divide-y divide-[#F1F2EE] px-3">
                      {parseArray(bill.products).map((product, index) => {
                        const quantity = Number(product.quantity) || 1;
                        const total = product.total_price == null
                          ? (Number(product.price) || 0) * quantity
                          : Number(product.total_price);
                        const details = [
                          product.purity,
                          product.net_gold_weight ? `${product.net_gold_weight} g` : '',
                        ].map(value => value == null ? '' : String(value)).filter(Boolean);
                        return (
                          <View
                            key={`${String(product.product_id || product.product_name || 'product')}-${index}`}
                            className="flex-row flex-wrap items-center justify-between gap-2 py-3">
                            <View className="min-w-0 flex-1">
                              <Text className="text-xs font-bold text-[#52645F]">
                                {String(product.product_name || 'Product')}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#6B7E76]">
                                Qty {quantity}{details.length ? ` · ${details.join(' · ')}` : ''}
                              </Text>
                            </View>
                            <View className="rounded-lg bg-[#F4F7F4] px-2.5 py-1.5">
                              <Text className="text-xs font-extrabold text-[#173F35]">
                                {formatCurrency(total)}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </SectionCard>
          ) : null}
          </ScrollView>
        </View>
      )}
      <Modal
        visible={sectionDrawerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSectionDrawerVisible(false)}>
        <View
          testID="customer-details-sections-drawer"
          className="flex-1 flex-row bg-black/50">
          <View className="h-full w-[82%] max-w-[340px] bg-white">
            <View className="flex-row items-center bg-[#064A41] px-4 pb-5 pt-12">
              <View className="min-w-0 flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#EAD78A]">
                  Customer Details
                </Text>
                <Text className="mt-1 text-lg font-extrabold text-white">
                  Sections
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close customer sections"
                testID="customer-details-close-sections"
                onPress={() => setSectionDrawerVisible(false)}
                className="ml-3 h-10 w-10 items-center justify-center rounded-full bg-white/15">
                <X size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            <ScrollView
              accessibilityRole="tablist"
              accessibilityLabel="Customer detail sections"
              className="flex-1 px-3 py-4">
              {CUSTOMER_DETAIL_TABS.map(({ id, label, icon: Icon }) => {
                const selected = id === activeTab;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setActiveTab(id);
                      setSectionDrawerVisible(false);
                    }}
                    testID={`customer-detail-tab-${id}`}
                    className={`mb-2 min-h-12 flex-row items-center rounded-xl px-3 ${
                      selected ? 'bg-[#07564B]' : 'bg-white'
                    }`}>
                    <Icon size={18} color={selected ? '#FFFFFF' : '#52645F'} />
                    <Text
                      className={`ml-3 min-w-0 flex-1 text-sm font-bold ${
                        selected ? 'text-white' : 'text-[#52645F]'
                      }`}>
                      {label}
                    </Text>
                    {tabCounts[id] != null ? (
                      <Text
                        className={`ml-2 min-w-6 rounded-full px-2 py-1 text-center text-[10px] font-bold ${
                          selected
                            ? 'bg-white/15 text-white'
                            : 'bg-[#F1F4F1] text-[#52645F]'
                        }`}>
                        {tabCounts[id]}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close customer sections"
            testID="customer-details-sections-backdrop"
            onPress={() => setSectionDrawerVisible(false)}
            className="flex-1"
          />
        </View>
      </Modal>
      <Modal
        visible={viewingDocument !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setViewingDocument(null);
          setDocumentError('');
        }}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="h-[88%] rounded-t-3xl bg-[#F8F7F2]">
            <View className="flex-row items-center rounded-t-3xl bg-[#064A41] px-4 py-4">
              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#EAD78A]">
                  Private KYC Document
                </Text>
                <Text numberOfLines={1} className="mt-1 text-base font-extrabold text-white">
                  {viewingDocument?.original_name ||
                    viewingDocument?.document_type ||
                    'Customer document'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close document"
                onPress={() => {
                  setViewingDocument(null);
                  setDocumentError('');
                }}
                className="ml-3 h-10 w-10 items-center justify-center rounded-full bg-white/15">
                <X size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            {documentError ? (
              <View className="m-3 rounded-xl bg-[#FEF2F2] p-3">
                <Text className="text-sm text-[#991B1B]">{documentError}</Text>
              </View>
            ) : null}
            {viewingDocument?.mime_type === 'application/pdf' ? (
              <Pdf
                source={{
                  uri: documentUrl,
                  headers: documentHeaders,
                  cache: false,
                }}
                trustAllCerts={false}
                onError={error => setDocumentError(errorMessage(error))}
                onLoadComplete={() => setDocumentError('')}
                style={styles.documentViewer}
              />
            ) : viewingDocument ? (
              <Image
                source={{
                  uri: documentUrl,
                  headers: documentHeaders,
                  cache: 'reload',
                }}
                resizeMode="contain"
                onError={() =>
                  setDocumentError('Unable to load this private image document.')
                }
                className="flex-1"
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}
