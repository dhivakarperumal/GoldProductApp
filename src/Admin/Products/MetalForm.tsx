import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useKeyboardScroll from '../../Auth/useKeyboardScroll';
import { CustomDropdown, Field } from '../Loans/FormControls';
import { inventoryError, mediaUrl, type Metal } from './inventory';

type Props = {
  visible: boolean;
  metal?: Metal | null;
  onClose: () => void;
  onSaved: () => void;
};

type LocalImage = { uri: string; name: string; type: string; size?: number };
type PurityOption = { purity: string; price: string };

function getPurityOptions(metal?: Metal | null): PurityOption[] {
  if (metal?.purity_options) {
    try {
      const options = typeof metal.purity_options === 'string'
        ? JSON.parse(metal.purity_options) as unknown
        : metal.purity_options;
      if (Array.isArray(options)) {
        const parsed = options
          .filter((option): option is Record<string, unknown> =>
            typeof option === 'object' && option !== null && !Array.isArray(option),
          )
          .map(option => ({
            purity: typeof option.purity === 'string' ? option.purity : '',
            price: option.price == null ? '' : String(option.price),
          }));
        return parsed.length ? parsed : [{ purity: '', price: '' }];
      }
    } catch (error) {
      if (__DEV__) console.warn('[Metals] Could not read purity options:', error);
    }
  }
  return [{ purity: metal?.purity || '', price: '' }];
}

export default function MetalForm({ visible, metal, onClose, onSaved }: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const { scrollViewRef, onScroll, isKeyboardVisible } = useKeyboardScroll();
  const [name, setName] = useState('');
  const [purityOptions, setPurityOptions] = useState<PurityOption[]>([
    { purity: '', price: '' },
  ]);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Active');
  const [image, setImage] = useState('');
  const [newImage, setNewImage] = useState<LocalImage | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(metal?.name || '');
    setPurityOptions(getPurityOptions(metal));
    setDescription(metal?.description || '');
    setStatus(metal?.status || 'Active');
    setImage(metal?.image || '');
    setNewImage(null);
  }, [metal, visible]);

  const updatePurityOption = (
    index: number,
    field: keyof PurityOption,
    value: string,
  ) => {
    setPurityOptions(current =>
      current.map((option, optionIndex) =>
        optionIndex === index ? { ...option, [field]: value } : option,
      ),
    );
  };

  const chooseImage = async () => {
    const response = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, quality: 0.8 });
    if (response.didCancel) return;
    if (response.errorCode) {
      showAlert('Could not select image', response.errorMessage || 'Please try again.', { variant: 'error' });
      return;
    }
    const asset = response.assets?.[0];
    if (!asset?.uri) return;
    if ((asset.fileSize || 0) > 5 * 1024 * 1024) {
      showAlert('Image is too large', 'Choose a PNG or JPG image no larger than 5 MB.', { variant: 'error' });
      return;
    }
    if (asset.type && !['image/png', 'image/jpeg', 'image/jpg'].includes(asset.type.toLowerCase())) {
      showAlert('Unsupported image', 'Choose a PNG or JPG image.', { variant: 'error' });
      return;
    }
    setNewImage({
      uri: asset.uri,
      name: asset.fileName || `metal-${Date.now()}.jpg`,
      type: asset.type || 'image/jpeg',
      size: asset.fileSize,
    });
  };

  const save = async () => {
    if (!name.trim()) {
      showAlert('Metal name required', 'Enter a name before saving.', { variant: 'warning' });
      return;
    }
    const normalizedPurities = purityOptions
      .map(option => ({ purity: option.purity.trim(), price: option.price.trim() }))
      .filter(option => option.purity || option.price);
    if (normalizedPurities.some(option => !option.purity)) {
      showAlert('Purity required', 'Enter a purity for each price, or clear the price.', { variant: 'warning' });
      return;
    }
    if (normalizedPurities.some(option =>
      option.price !== '' && (!Number.isFinite(Number(option.price)) || Number(option.price) < 0),
    )) {
      showAlert('Invalid purity price', 'Enter a non-negative price for each purity.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      let imagePath = image;
      if (newImage) {
        const body = new FormData();
        body.append('image', {
          uri: newImage.uri,
          name: newImage.name,
          type: newImage.type,
        });
        const upload = await api.post<{ image: string }>('/metals/images', body, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (!upload.data?.image) throw new Error('The server did not return the uploaded image path.');
        imagePath = upload.data.image;
      }
      const payload = {
        name: name.trim(),
        purityOptions: normalizedPurities.map(option => ({
          purity: option.purity,
          price: option.price,
        })),
        description: description.trim(),
        image: imagePath,
        status,
      };
      if (metal?.id) {
        await api.put(`/metals/${metal.id}`, payload);
      } else {
        await api.post('/metals', payload);
      }
      showAlert('Metal saved', `${name.trim()} was saved successfully.`, { variant: 'success' });
      onSaved();
    } catch (error) {
      showAlert('Could not save metal', inventoryError(error), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 bg-[#F8F7F2]"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={{ paddingTop: insets.top + 10 }} className="flex-row items-center justify-between bg-[#173F35] px-5 pb-4">
          <View>
            <Text className="text-xs font-bold uppercase tracking-wide text-[#EAD78A]">Shop Inventory</Text>
            <Text className="mt-1 text-lg font-extrabold text-white">{metal ? 'Edit Metal' : 'Add Metal'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close metal form" onPress={onClose}>
            <X size={22} color="#EAD78A" />
          </Pressable>
        </View>
        <ScrollView
          ref={scrollViewRef}
          className="flex-1"
          contentContainerClassName="p-[18px] pb-6"
          contentContainerStyle={
            isKeyboardVisible
              ? { paddingBottom: Math.max(insets.bottom + 280, 320) }
              : undefined
          }
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          onScroll={onScroll}
          scrollEventThrottle={16}>
          <View className="mb-4 rounded-2xl bg-white p-4">
            <Text className="mb-3 text-base font-extrabold text-[#173F35]">Metal information</Text>
            <Field label="Metal name" value={name} onChangeText={setName} required />
            <View className="mb-4">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="mr-2 flex-1">
                  <Text className="text-xs font-bold uppercase tracking-wide text-[#52645F]">Purity & price</Text>
                  <Text className="mt-1 text-[11px] leading-4 text-[#718078]">Add each available purity and its price per gram.</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add purity"
                  testID="metal-add-purity"
                  disabled={purityOptions.length >= 50 || saving}
                  onPress={() => setPurityOptions(current => [...current, { purity: '', price: '' }])}
                  className="min-h-10 flex-row items-center justify-center rounded-xl border border-[#B7D6C8] px-3 disabled:opacity-40">
                  <Plus size={15} color="#07564B" />
                  <Text className="ml-1 text-xs font-bold text-[#07564B]">Add purity</Text>
                </Pressable>
              </View>
              {purityOptions.map((option, index) => (
                <View
                  key={index}
                  className="mb-2 rounded-xl border border-[#E6E9E3] bg-[#FCFCFA] p-3">
                  <View className="mb-2 flex-row items-center justify-between">
                    <Text className="text-xs font-bold text-[#52645F]">Purity {index + 1}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove purity ${index + 1}`}
                      testID={`metal-remove-purity-${index}`}
                      disabled={purityOptions.length === 1 || saving}
                      onPress={() => setPurityOptions(current =>
                        current.filter((_, optionIndex) => optionIndex !== index),
                      )}
                      className="h-8 w-8 items-center justify-center rounded-lg disabled:opacity-30">
                      <Trash2 size={16} color="#B42332" />
                    </Pressable>
                  </View>
                  <View className="flex-row gap-2">
                    <View className="flex-1">
                      <Text className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#718078]">Purity</Text>
                      <TextInput
                        accessibilityLabel={`Purity ${index + 1}`}
                        testID={`metal-purity-${index}`}
                        value={option.purity}
                        onChangeText={value => updatePurityOption(index, 'purity', value)}
                        maxLength={50}
                        placeholder="e.g. 22K"
                        autoCapitalize="characters"
                        className="min-h-11 rounded-xl border border-[#E8D596] bg-white px-3 text-sm text-[#173F35]"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#718078]">Price / gram</Text>
                      <TextInput
                        accessibilityLabel={`Purity price ${index + 1}`}
                        testID={`metal-purity-price-${index}`}
                        value={option.price}
                        onChangeText={value => updatePurityOption(index, 'price', value)}
                        keyboardType="decimal-pad"
                        placeholder="e.g. 6500"
                        className="min-h-11 rounded-xl border border-[#E8D596] bg-white px-3 text-sm text-[#173F35]"
                      />
                    </View>
                  </View>
                </View>
              ))}
            </View>
            <Field label="Description" value={description} onChangeText={setDescription} multiline />
            <CustomDropdown
              label="Status"
              value={status}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
              ]}
              onSelect={setStatus}
              required
            />
            <Text className="mb-2 text-xs font-bold uppercase tracking-wide text-[#52645F]">Metal image</Text>
            {newImage || image ? (
              <View className="mb-3 relative self-start">
                <Image source={{ uri: newImage?.uri || mediaUrl(image) }} className="h-28 w-28 rounded-xl bg-[#F3F4F1]" />
                <Pressable
                  accessibilityLabel="Remove metal image"
                  onPress={() => { setImage(''); setNewImage(null); }}
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1">
                  <X size={14} color="white" />
                </Pressable>
              </View>
            ) : null}
            <Pressable onPress={chooseImage} className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-[#9BB6AA]">
              <ImagePlus size={18} color="#07564B" />
              <Text className="font-bold text-[#07564B]">{newImage || image ? 'Change image' : 'Choose image'}</Text>
            </Pressable>
          </View>
        </ScrollView>
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          className="border-t border-[#E6E9E3] bg-[#F8F7F2] px-4 pt-3">
          <Pressable
            accessibilityRole="button"
            testID="metal-save"
            disabled={saving}
            onPress={save}
            className="min-h-12 items-center justify-center rounded-xl bg-[#07564B] disabled:opacity-60">
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="font-extrabold text-white">
                {metal ? 'Update Metal' : 'Save Metal'}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
