import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import {
  ChoiceChips,
  CustomDropdown,
  DatePicker,
  Field,
  SubmitButton,
  errorMessage,
} from './FormControls';
import { INDIAN_STATES_AND_UTS } from './loanOptions';

type CustomerForm = {
  full_name: string;
  mobile: string;
  email: string;
  gender: string;
  address: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  alternate_mobile: string;
  date_of_birth: string;
  guarantor_name: string;
  guarantor_mobile: string;
  guarantor_email: string;
  guarantor_relationship: string;
  guarantor_address: string;
  notes: string;
  kyc_status: string;
};

type PickedImage = {
  uri: string;
  name: string;
  type: string;
};

const DOCUMENT_TYPES = [
  { value: 'aadhaar', label: 'Aadhaar Card' },
  { value: 'pan', label: 'PAN Card' },
  { value: 'voter_id', label: 'Voter ID Card' },
  { value: 'driving_license', label: 'Driving Licence' },
  { value: 'passport', label: 'Passport' },
  { value: 'ration_card', label: 'Ration Card' },
  { value: 'other', label: 'Other Government ID' },
];

type CreateCustomerProps = {
  onBack: () => void;
  onCreated: () => void;
  customerId?: number | string;
};

function emptyCustomer(): CustomerForm {
  return {
    full_name: '',
    mobile: '',
    email: '',
    gender: '',
    address: '',
    city: 'Tirupattur',
    district: 'Tirupattur',
    state: 'Tamil Nadu',
    pincode: '635601',
    alternate_mobile: '',
    date_of_birth: '',
    guarantor_name: '',
    guarantor_mobile: '',
    guarantor_email: '',
    guarantor_relationship: '',
    guarantor_address: '',
    notes: '',
    kyc_status: 'Verified',
  };
}

async function uploadCustomerPhoto(image: PickedImage) {
  const photoData = new FormData();
  photoData.append('photo', image);
  const uploadResponse = await api.post('/loan-customers/photos', photoData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const photoReference = uploadResponse.data?.photo_url;
  if (typeof photoReference !== 'string' || !photoReference) {
    throw new Error('The server did not return the uploaded photo reference.');
  }
  return photoReference;
}

export default function CreateCustomer({
  onBack,
  onCreated,
  customerId,
}: CreateCustomerProps) {
  const { showAlert } = useCustomAlert();
  const [form, setForm] = useState<CustomerForm>(emptyCustomer);
  const [existingCustomer, setExistingCustomer] =
    useState<Record<string, unknown> | null>(null);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [guarantorPhoto, setGuarantorPhoto] = useState<PickedImage | null>(null);
  const [guarantorPhotoUrl, setGuarantorPhotoUrl] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [documentImages, setDocumentImages] = useState<Record<string, PickedImage | null>>({
    front: null,
    back: null,
  });
  const [saving, setSaving] = useState(false);
  const [customerLoading, setCustomerLoading] = useState(Boolean(customerId));
  const [customerLoadError, setCustomerLoadError] = useState('');
  const [customerLoadAttempt, setCustomerLoadAttempt] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, event => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!customerId) {
      setExistingCustomer(null);
      setCustomerLoading(false);
      setCustomerLoadError('');
      setForm(emptyCustomer());
      setPhoto(null);
      setPhotoUrl('');
      setGuarantorPhoto(null);
      setGuarantorPhotoUrl('');
      return () => {
        active = false;
      };
    }

    setCustomerLoading(true);
    setCustomerLoadError('');
    api
      .get(`/loan-customers/${customerId}`)
      .then(response => {
        const customer = response.data;
        if (
          !customer ||
          typeof customer !== 'object' ||
          Array.isArray(customer)
        ) {
          throw new Error('The server returned invalid customer details.');
        }
        if (!active) return;
        setExistingCustomer(customer);
        setForm({
          ...emptyCustomer(),
          full_name: String(customer.full_name || ''),
          mobile: String(customer.mobile || ''),
          email: String(customer.email || ''),
          gender: String(customer.gender || ''),
          address: String(customer.address || ''),
          city: String(customer.city || ''),
          district: String(customer.district || ''),
          state: String(customer.state || ''),
          pincode: String(customer.pincode || ''),
          alternate_mobile: String(customer.alternate_mobile || ''),
          date_of_birth: customer.date_of_birth
            ? String(customer.date_of_birth).slice(0, 10)
            : '',
          guarantor_name: String(customer.guarantor_name || ''),
          guarantor_mobile: String(customer.guarantor_mobile || ''),
          guarantor_email: String(customer.guarantor_email || ''),
          guarantor_relationship: String(
            customer.guarantor_relationship || '',
          ),
          guarantor_address: String(customer.guarantor_address || ''),
          notes: String(customer.notes || ''),
          kyc_status: String(customer.kyc_status || 'Pending'),
        });
        setPhoto(null);
        setPhotoUrl(String(customer.photo_url || ''));
        setGuarantorPhoto(null);
        setGuarantorPhotoUrl(String(customer.guarantor_photo_url || ''));
        setDocumentType('');
        setDocumentImages({ front: null, back: null });
      })
      .catch(error => {
        if (active) setCustomerLoadError(errorMessage(error));
      })
      .finally(() => {
        if (active) setCustomerLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId, customerLoadAttempt]);

  const setField = (field: keyof CustomerForm, value: string) => {
    setForm(current => ({ ...current, [field]: value }));
  };

  const pickImage = async (
    side: 'photo' | 'guarantorPhoto' | 'front' | 'back',
    camera = false,
  ) => {
    try {
      const { launchCamera, launchImageLibrary } = await import('react-native-image-picker');
      const result = await (camera ? launchCamera : launchImageLibrary)({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 1400,
        maxHeight: 1400,
        quality: 0.8,
      });
      if (result.didCancel) return;
      if (result.errorMessage) {
        showAlert('Photo unavailable', result.errorMessage, { variant: 'error' });
        return;
      }
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        showAlert('Photo unavailable', 'Choose a JPG or PNG image and try again.', { variant: 'error' });
        return;
      }
      const type = asset.type || 'image/jpeg';
      if (!['image/jpeg', 'image/png'].includes(type)) {
        showAlert('Unsupported photo', 'Customer photos must be JPG or PNG.', { variant: 'warning' });
        return;
      }
      const image = {
        uri: asset.uri,
        name: asset.fileName || `customer-photo.${type === 'image/png' ? 'png' : 'jpg'}`,
        type,
      };
      if (side === 'photo') {
        setPhoto(image);
        setPhotoUrl('');
      } else if (side === 'guarantorPhoto') {
        setGuarantorPhoto(image);
        setGuarantorPhotoUrl('');
      } else {
        setDocumentImages(current => ({ ...current, [side]: image }));
      }
    } catch (error) {
      showAlert('Photo unavailable', errorMessage(error), { variant: 'error' });
    }
  };

  const saveCustomer = async () => {
    if (customerId && (customerLoading || customerLoadError || !existingCustomer)) {
      showAlert(
        'Customer unavailable',
        customerLoadError || 'Load the customer details before saving changes.',
        { variant: 'error' },
      );
      return;
    }
    const requiredValues = [form.full_name, form.mobile];
    if (requiredValues.some(value => !value.trim())) {
      showAlert('Required information', 'Enter the customer name and mobile number.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    let customerSaved = false;
    try {
      let savedPhotoUrl = photoUrl;
      if (!savedPhotoUrl && photo) {
        savedPhotoUrl = await uploadCustomerPhoto(photo);
        setPhotoUrl(savedPhotoUrl);
      }

      let savedGuarantorPhotoUrl = guarantorPhotoUrl;
      if (!savedGuarantorPhotoUrl && guarantorPhoto) {
        savedGuarantorPhotoUrl = await uploadCustomerPhoto(guarantorPhoto);
        setGuarantorPhotoUrl(savedGuarantorPhotoUrl);
      }

      const payload = {
        ...(existingCustomer || {}),
        ...form,
        full_name: form.full_name.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        guarantor_email: form.guarantor_email.trim(),
        photo_url: savedPhotoUrl,
        guarantor_photo_url: savedGuarantorPhotoUrl,
        kyc_status: form.kyc_status,
      };
      const response = customerId
        ? await api.put(`/loan-customers/${customerId}`, payload)
        : await api.post('/loan-customers', {
            ...payload,
            password: form.mobile.trim(),
          });
      if (response.status < 200 || response.status >= 300) {
        throw new Error('Customer could not be saved.');
      }
      customerSaved = true;
      const savedCustomerId = response.data?.id ?? customerId;
      if (documentType && savedCustomerId) {
        for (const side of ['front', 'back'] as const) {
          const image = documentImages[side];
          if (!image) continue;
          const documentData = new FormData();
          documentData.append('document_type', documentType);
          documentData.append('document_side', side);
          documentData.append('documents', image);
          await api.post(
            `/loan-customers/${savedCustomerId}/documents`,
            documentData,
            { headers: { 'Content-Type': 'multipart/form-data' } },
          );
        }
      }
      showAlert(
        customerId ? 'Customer updated' : 'Customer created',
        `${form.full_name} was ${customerId ? 'updated' : 'added'} successfully.`,
        { variant: 'success', buttons: [{ text: 'Done', onPress: onCreated }] },
      );
    } catch (error) {
      if (__DEV__) console.warn('[Loans] Could not save customer:', error);
      showAlert(
        customerSaved
          ? 'Customer saved, KYC upload failed'
          : customerId
            ? 'Could not update customer'
            : 'Could not create customer',
        customerSaved
          ? `Customer was ${customerId ? 'updated' : 'created'}, but a KYC document could not be uploaded: ${errorMessage(error)}`
          : errorMessage(error),
        { variant: 'error' },
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#F8F7F2]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <InnerHeader
        title={customerId ? 'Edit Customer' : 'Create Customer'}
        onBack={onBack}
      />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-4"
        contentContainerStyle={{ paddingBottom: keyboardHeight + 20 }}
        automaticallyAdjustKeyboardInsets>
        {customerLoadError ? (
          <View className="mb-4 rounded-xl border border-rose-100 bg-white p-4">
            <Text className="text-sm font-bold text-rose-700">
              Could not load customer details
            </Text>
            <Text className="mt-1 text-xs leading-5 text-[#6B7E76]">
              {customerLoadError}
            </Text>
            <Pressable
              testID="edit-customer-retry"
              accessibilityRole="button"
              onPress={() => setCustomerLoadAttempt(attempt => attempt + 1)}
              className="mt-3 self-start rounded-lg bg-[#07564B] px-4 py-2">
              <Text className="text-xs font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : null}
        <Text className="mb-4 text-sm leading-5 text-[#6B7280]">
          {customerId
            ? 'Update the borrower’s contact, address, guarantor, and photo details.'
            : 'Add the borrower’s contact, address, guarantor, and photo details.'}
        </Text>
        <Field label="Full name" value={form.full_name} onChangeText={value => setField('full_name', value)} required />
        <Field label="Mobile" value={form.mobile} onChangeText={value => setField('mobile', value)} keyboardType="phone-pad" required />
        <Field label="Alternate mobile" value={form.alternate_mobile} onChangeText={value => setField('alternate_mobile', value)} keyboardType="phone-pad" />
        <Field label="Email" value={form.email} onChangeText={value => setField('email', value)} keyboardType="email-address" autoCapitalize="none" />
        <DatePicker
          label="Date of birth"
          value={form.date_of_birth}
          onChange={value => setField('date_of_birth', value)}
        />
        <ChoiceChips
          label="Gender"
          value={form.gender}
          options={['Male', 'Female', 'Other'].map(value => ({ value, label: value }))}
          onSelect={value => setField('gender', value)}
          required={false}
        />
        <View className="mb-5 rounded-2xl border border-[#E6E9E3] bg-white p-4">
          <Text className="mb-3 text-base font-extrabold text-[#173F35]">
            Customer photo
          </Text>
          <View className="flex-row items-center gap-3">
            {photo ? (
              <Image source={{ uri: photo.uri }} className="h-14 w-14 rounded-xl" />
            ) : null}
            <Pressable
              testID="upload-customer-photo"
              accessibilityRole="button"
              accessibilityLabel="Choose customer photo"
              onPress={() => pickImage('photo')}
              className="min-h-11 flex-1 items-center justify-center rounded-xl border border-[#A7BDB4] bg-[#F8FAF8] px-3">
              <Text className="text-xs font-bold text-[#07564B]">
                {photo ? 'Choose replacement' : 'Upload photo'}
              </Text>
            </Pressable>
            <Pressable
              testID="take-customer-photo"
              accessibilityRole="button"
              accessibilityLabel="Take customer photo"
              onPress={() => pickImage('photo', true)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl bg-[#07564B] px-3">
              <Text className="text-xs font-bold text-white">Take photo</Text>
            </Pressable>
          </View>
        </View>
        <Field label="Residential address" value={form.address} onChangeText={value => setField('address', value)} multiline />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label="Village / City" value={form.city} onChangeText={value => setField('city', value)} />
          </View>
          <View className="flex-1">
            <Field label="District" value={form.district} onChangeText={value => setField('district', value)} />
          </View>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <CustomDropdown
              label="State"
              value={form.state}
              options={INDIAN_STATES_AND_UTS.map(state => ({ value: state, label: state }))}
              onSelect={value => setField('state', value)}
              placeholder="Select state"
            />
          </View>
          <View className="flex-1">
            <Field label="PIN Code" value={form.pincode} onChangeText={value => setField('pincode', value)} keyboardType="numeric" />
          </View>
        </View>
        <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-white p-4">
          <View className="mb-3 border-b border-[#E6E9E3] pb-3">
            <Text className="text-lg font-extrabold text-[#173F35]">
              Guarantor Details
            </Text>
            <Text className="mt-1 text-xs text-[#6B7E76]">
              Optional contact and photo information
            </Text>
          </View>
          <Field label="Guarantor name" value={form.guarantor_name} onChangeText={value => setField('guarantor_name', value)} />
          <Field label="Guarantor mobile" value={form.guarantor_mobile} onChangeText={value => setField('guarantor_mobile', value)} keyboardType="phone-pad" />
          <Field label="Guarantor email" value={form.guarantor_email} onChangeText={value => setField('guarantor_email', value)} keyboardType="email-address" autoCapitalize="none" />
          <Field label="Relationship" value={form.guarantor_relationship} onChangeText={value => setField('guarantor_relationship', value)} />
          <Field label="Guarantor address" value={form.guarantor_address} onChangeText={value => setField('guarantor_address', value)} multiline />
          <Text className="mb-2 text-xs font-bold uppercase tracking-wide text-[#52645F]">
            Guarantor photo
          </Text>
          <View className="flex-row items-center gap-3">
            {guarantorPhoto ? (
              <Image source={{ uri: guarantorPhoto.uri }} className="h-14 w-14 rounded-xl" />
            ) : null}
            <Pressable
              testID="upload-guarantor-photo"
              accessibilityRole="button"
              accessibilityLabel="Upload guarantor photo"
              onPress={() => pickImage('guarantorPhoto')}
              className="min-h-11 flex-1 items-center justify-center rounded-xl border border-[#A7BDB4] bg-[#F8FAF8] px-3">
              <Text className="text-xs font-bold text-[#07564B]">
                {guarantorPhoto ? 'Choose replacement' : 'Upload photo'}
              </Text>
            </Pressable>
            <Pressable
              testID="take-guarantor-photo"
              accessibilityRole="button"
              accessibilityLabel="Take guarantor photo"
              onPress={() => pickImage('guarantorPhoto', true)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl bg-[#07564B] px-3">
              <Text className="text-xs font-bold text-white">Take photo</Text>
            </Pressable>
          </View>
        </View>
        <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-white p-4">
          <Text className="text-sm font-extrabold text-[#173F35]">KYC Documents</Text>
          <Text className="mb-3 mt-1 text-xs leading-5 text-[#6B7280]">
            Select a document type and upload both sides as images.
          </Text>
          <CustomDropdown
            label="Document type"
            value={documentType}
            options={DOCUMENT_TYPES}
            onSelect={setDocumentType}
            placeholder="Select document type"
          />
          {documentType ? (
            <View className="flex-row gap-3">
              {(['front', 'back'] as const).map(side => (
                <View
                  key={side}
                  className="min-h-24 flex-1 items-center justify-center rounded-xl border border-dashed border-[#A7BDB4] px-2 py-3">
                  <Text className="text-xs font-bold uppercase text-[#52645F]">{side} side</Text>
                  <Text numberOfLines={1} className="mt-2 text-xs text-[#07564B]">
                    {documentImages[side]?.name || 'No image selected'}
                  </Text>
                  <View className="mt-2 flex-row gap-2">
                    <Pressable
                      testID={`choose-document-${side}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${side} document image`}
                      onPress={() => pickImage(side)}
                      className="min-h-9 justify-center rounded-lg bg-[#EAF3EF] px-2">
                      <Text className="text-[10px] font-bold text-[#07564B]">Upload</Text>
                    </Pressable>
                    <Pressable
                      testID={`take-document-${side}-photo`}
                      accessibilityRole="button"
                      accessibilityLabel={`Take photo of ${side} document`}
                      onPress={() => pickImage(side, true)}
                      className="min-h-9 justify-center rounded-lg bg-[#07564B] px-2">
                      <Text className="text-[10px] font-bold text-white">Take photo</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <Field label="Internal notes" value={form.notes} onChangeText={value => setField('notes', value)} multiline />
        <CustomDropdown
          label="KYC status"
          value={form.kyc_status}
          options={['Pending', 'Verified', 'Rejected'].map(value => ({ value, label: value }))}
          onSelect={value => setField('kyc_status', value)}
        />
      </ScrollView>
      <View className="border-t border-[#E6E9E3] bg-[#F8F7F2] px-4 py-3">
        <SubmitButton
          testID="create-customer-submit"
          label={customerId ? 'Save Changes' : 'Create Customer'}
          loading={saving || customerLoading}
          onPress={saveCustomer}
          compact
        />
      </View>
    </KeyboardAvoidingView>
  );
}
