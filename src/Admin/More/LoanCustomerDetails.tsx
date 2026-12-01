import { useCallback, useEffect, useMemo, useState } from 'react';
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
  Download,
  FileText,
  HandCoins,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react-native';
import api, { API_BASE_URL } from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import { useCustomAlert } from '../../Components/CustomAlert';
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

function getPrivateResourceUrl(reference?: string | null) {
  if (!reference) return '';
  const path = reference.startsWith('/api/')
    ? reference.slice(4)
    : reference;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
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
  const { showAlert } = useCustomAlert();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [loans, setLoans] = useState<CustomerLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [authToken, setAuthToken] = useState('');
  const [viewingDocument, setViewingDocument] =
    useState<CustomerDocument | null>(null);
  const [documentError, setDocumentError] = useState('');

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
  const documentUrl = getPrivateResourceUrl(viewingDocument?.file_ref);
  const documentHeaders = { Authorization: `Bearer ${authToken}` };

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
            {customer.guarantor_photo_url && authToken ? (
              <Image
                accessibilityLabel="Guarantor photo"
                source={{
                  uri: getPrivateResourceUrl(customer.guarantor_photo_url),
                  headers: documentHeaders,
                }}
                resizeMode="cover"
                className="mb-3 h-16 w-16 rounded-xl"
              />
            ) : null}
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
                  <Pressable
                    testID={`loan-customer-document-${String(document.id)}`}
                    accessibilityRole="button"
                    onPress={() => openDocument(document)}
                    className="mt-3 self-start flex-row items-center rounded-lg bg-[#EFF9F5] px-3 py-2">
                    <Download size={13} color="#07564B" />
                    <Text className="ml-1.5 text-xs font-bold text-[#07564B]">
                      Open document
                    </Text>
                  </Pressable>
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
              loans.map(loan => {
                const status = loan.loan_status || 'Unknown';
                const statusStyle =
                  status.toLowerCase() === 'active'
                    ? 'bg-[#EFF9F5] text-[#07564B]'
                    : status.toLowerCase() === 'completed'
                      ? 'bg-[#EEF2FF] text-[#4338CA]'
                      : status.toLowerCase() === 'overdue'
                        ? 'bg-[#FEF2F2] text-[#B42332]'
                        : 'bg-[#F3F4F1] text-[#52645F]';
                const [statusBackground, statusText] = statusStyle.split(' ');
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
              <Text className="text-xs text-[#6B7E76]">No loans found for this customer.</Text>
            )}
          </View>
        </ScrollView>
      )}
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
