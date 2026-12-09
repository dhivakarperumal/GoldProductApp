import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, ChevronLeft, Pencil, Plus, Power, Search, Tag, X } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import { inventoryError } from './inventory';

type ProductName = {
  id: number | string;
  name_english: string;
  name_tamil: string;
  status?: string;
};

type Props = { onBack: () => void };

const EMPTY_FORM = { name_english: '', name_tamil: '' };

export default function ProductNames({ onBack }: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [productNames, setProductNames] = useState<ProductName[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<ProductName[]>('/product-names');
      if (!Array.isArray(response.data)) {
        throw new Error('The server returned an invalid product name list.');
      }
      setProductNames(response.data);
    } catch (requestError) {
      setError(inventoryError(requestError));
      if (__DEV__) console.warn('[ProductNames] Could not load product names:', requestError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleProductNames = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return productNames;
    return productNames.filter(item =>
      `${item.name_english} ${item.name_tamil} ${item.status || 'Active'}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [productNames, search]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormVisible(false);
  };

  const saveProductName = async () => {
    const payload = {
      name_english: form.name_english.trim(),
      name_tamil: form.name_tamil.trim(),
    };
    if (!payload.name_english || !payload.name_tamil) {
      showAlert('Names required', 'Enter both the English and Tamil product names.', {
        variant: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingId !== null) {
        const { data } = await api.put<ProductName>(
          `/product-names/${encodeURIComponent(String(editingId))}`,
          {
            ...payload,
            status:
              productNames.find(item => item.id === editingId)?.status || 'Active',
          },
        );
        setProductNames(items =>
          items
            .map(item => (item.id === editingId ? data : item))
            .sort((a, b) => a.name_english.localeCompare(b.name_english)),
        );
        showAlert('Product name updated', `${data.name_english} was updated.`, {
          variant: 'success',
        });
      } else {
        const { data } = await api.post<ProductName>('/product-names', payload);
        setProductNames(items =>
          [...items, data].sort((a, b) => a.name_english.localeCompare(b.name_english)),
        );
        showAlert('Product name added', `${data.name_english} was saved.`, {
          variant: 'success',
        });
      }
      resetForm();
    } catch (saveError) {
      showAlert('Could not save product name', inventoryError(saveError), {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const editProductName = (item: ProductName) => {
    setEditingId(item.id);
    setForm({
      name_english: item.name_english,
      name_tamil: item.name_tamil,
    });
    setFormVisible(true);
  };

  const toggleProductNameStatus = async (item: ProductName) => {
    const status = item.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const { data } = await api.put<ProductName>(
        `/product-names/${encodeURIComponent(String(item.id))}`,
        {
          name_english: item.name_english,
          name_tamil: item.name_tamil,
          status,
        },
      );
      setProductNames(items =>
        items.map(saved => (saved.id === item.id ? data : saved)),
      );
    } catch (statusError) {
      showAlert('Could not update product name', inventoryError(statusError), {
        variant: 'error',
      });
    }
  };

  return (
    <View className="flex-1 bg-[#FFF5DE]">
      <View
        style={{ height: insets.top + 156, paddingTop: insets.top + 10 }}
        className="relative justify-center bg-[#043D1C] px-5">
        <View className="absolute -right-10 -top-20 h-52 w-52 rounded-full bg-[#075329]" />
        <View className="absolute right-24 top-0 h-32 w-32 rounded-full bg-[#064821]" />
        <View className="z-10 flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to products"
            onPress={onBack}
            className="mr-4 h-14 w-14 items-center justify-center rounded-full border border-[#E6B52C] bg-[#06451F]">
            <ChevronLeft size={29} color="#F1C232" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-xs font-extrabold uppercase tracking-[1.5px] text-[#F2C21B]">
              Product Setup
            </Text>
            <Text className="mt-1 font-serif text-[25px] font-bold text-white">
              Product Names
            </Text>
          </View>
          <View className="rounded-full border border-[#E9BB38] bg-[#F5DB8C] px-4 py-2.5">
            <Text className="text-base font-extrabold text-[#173F20]">
              {productNames.length} Total
            </Text>
          </View>
        </View>
        <Svg
          width="100%"
          height={43}
          viewBox="0 0 400 43"
          preserveAspectRatio="none"
          pointerEvents="none"
          className="absolute bottom-0 left-0">
          <Path
            d="M0 26 C52 5 93 11 143 22 C202 35 257 1 312 8 C353 13 374 34 400 20 L400 43 L0 43 Z"
            fill="#FFF5DE"
            stroke="#E8B529"
            strokeWidth={3}
          />
        </Svg>
      </View>
      {loading ? (
        <ScrollView contentContainerClassName="p-4">
          <AdminLoadingSkeleton variant="list" />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerClassName="px-4 pb-8 pt-2"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor="#075329"
            />
          }>
          {error ? (
            <Text accessibilityRole="alert" className="mb-3 rounded-xl bg-[#FFF1F0] p-3 text-sm text-[#B42332]">
              {error}
            </Text>
          ) : null}

          <View className="mb-4 rounded-[26px] border border-[#F2E6CB] bg-[#FFFAED] px-4 pb-4 pt-4">
            <View className="mb-4 flex-row items-center">
              <View className="mr-3 h-12 w-1.5 rounded-full bg-[#075329]" />
              <View className="flex-1">
                <Text className="font-serif text-[20px] font-bold text-[#123B20]">
                Saved Product Names
                </Text>
                <Text className="mt-0.5 text-sm text-[#4E4C45]">
                  Inactive names remain on existing bills.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open add product name form"
                onPress={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                  setFormVisible(true);
                }}
                className="h-11 w-11 items-center justify-center rounded-full border border-[#E8B529] bg-[#FFF4D8]">
                <Plus size={22} color="#075329" />
              </Pressable>
            </View>

            <View className="mb-3 flex-row items-center rounded-2xl border border-[#E8D7B5] bg-white/80 px-3">
              <Search size={17} color="#A77B15" />
              <TextInput
                accessibilityLabel="Search product names"
                value={search}
                onChangeText={setSearch}
                placeholder="Search product names"
                placeholderTextColor="#8B887F"
                className="min-h-11 flex-1 px-3 text-sm text-[#173F35]"
              />
            </View>

            {visibleProductNames.map(item => {
              const isActive = (item.status || 'Active') === 'Active';
              return (
                <View
                  key={String(item.id)}
                  className="mb-3 flex-row rounded-[24px] border border-[#E8AA2B] bg-[#FFFCF4] px-4 py-3 shadow-sm">
                  <View className="min-w-0 flex-1 justify-center pr-3">
                    <Text
                      numberOfLines={2}
                      className="font-serif text-[21px] font-bold leading-7 text-[#103A20]">
                      {item.name_english}
                    </Text>
                    <Text
                      numberOfLines={2}
                      className="mt-1 text-[17px] leading-6 text-[#4D4B47]">
                      {item.name_tamil}
                    </Text>
                    <View
                      className={`mt-2 self-start flex-row items-center rounded-full border px-2.5 py-1 ${
                        isActive
                          ? 'border-[#7BE57C] bg-[#E5FFE0]'
                          : 'border-[#D9D3C7] bg-[#F0EDE7]'
                      }`}>
                      <View
                        className={`mr-1.5 h-2.5 w-2.5 rounded-full ${
                          isActive ? 'bg-[#09A33A]' : 'bg-[#88857D]'
                        }`}
                      />
                      <Text
                        className={`text-xs font-bold ${
                          isActive ? 'text-[#075D24]' : 'text-[#666259]'
                        }`}>
                        {item.status || 'Active'}
                      </Text>
                    </View>
                  </View>
                  <View className="my-1 mr-3 w-px bg-[#E8C982]" />
                  <View className="w-[116px] shrink-0 items-center justify-between py-0.5">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${item.name_english}`}
                      onPress={() => editProductName(item)}
                      className="h-12 w-12 items-center justify-center rounded-[17px] border border-[#E8AA2B] bg-[#FFFCF4]">
                      <Pencil size={23} color="#064523" />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        isActive
                          ? `Deactivate ${item.name_english}`
                          : `Activate ${item.name_english}`
                      }
                      onPress={() => toggleProductNameStatus(item)}
                      className={`mt-2 min-h-11 w-full flex-row items-center justify-center rounded-full px-2 ${
                        isActive ? 'bg-[#FFE0D9]' : 'bg-[#E3F8E3]'
                      }`}>
                      <Power
                        size={17}
                        color={isActive ? '#B61918' : '#08782C'}
                      />
                      <Text
                        numberOfLines={1}
                        className={`ml-1 text-xs font-extrabold ${
                          isActive ? 'text-[#A61414]' : 'text-[#08702A]'
                        }`}>
                        {isActive ? 'Deactivate' : 'Activate'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
            {!error && visibleProductNames.length === 0 ? (
              <View className="items-center rounded-2xl bg-white/80 p-8">
                <Text className="font-bold text-[#173F35]">
                  {productNames.length
                    ? 'No product names match your search'
                    : 'No product names saved yet'}
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
      <Modal
        visible={formVisible}
        transparent
        animationType="slide"
        onRequestClose={resetForm}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/45">
          <Pressable
            accessibilityLabel="Close product name form"
            onPress={resetForm}
            className="flex-1"
          />
          <View className="rounded-t-[28px] border-t border-[#E8AA2B] bg-[#FFF8E8] px-5 pb-8 pt-4">
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-row items-center">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#E7F1E5]">
                  <Tag size={19} color="#075329" />
                </View>
                <Text className="font-serif text-lg font-bold text-[#103A20]">
                  {editingId !== null ? 'Edit Product Name' : 'Add Product Name'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close product name form"
                onPress={resetForm}
                className="h-10 w-10 items-center justify-center rounded-full bg-[#F2E8D1]">
                <X size={20} color="#173F35" />
              </Pressable>
            </View>
            <Text className="mb-1 text-xs font-semibold text-[#52645F]">
              Product Name (English)
            </Text>
            <TextInput
              accessibilityLabel="Product name in English"
              value={form.name_english}
              onChangeText={value =>
                setForm(current => ({ ...current, name_english: value }))
              }
              placeholder="Example: Gold Necklace"
              placeholderTextColor="#9AA6A1"
              maxLength={150}
              className="mb-3 min-h-12 rounded-xl border border-[#E4D6B8] bg-white px-3 text-sm text-[#173F35]"
            />
            <Text className="mb-1 text-xs font-semibold text-[#52645F]">
              Product Name (Tamil)
            </Text>
            <TextInput
              accessibilityLabel="Product name in Tamil"
              value={form.name_tamil}
              onChangeText={value =>
                setForm(current => ({ ...current, name_tamil: value }))
              }
              placeholder="Enter the Tamil product name"
              placeholderTextColor="#9AA6A1"
              maxLength={150}
              className="mb-4 min-h-12 rounded-xl border border-[#E4D6B8] bg-white px-3 text-sm text-[#173F35]"
            />
            <View className="flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={editingId !== null ? 'Save product name changes' : 'Add product name'}
                disabled={saving}
                onPress={saveProductName}
                className="min-h-12 flex-1 flex-row items-center justify-center rounded-xl bg-[#075329] px-4">
                {editingId !== null ? (
                  <Check size={18} color="white" />
                ) : (
                  <Plus size={18} color="white" />
                )}
                <Text className="ml-2 text-sm font-bold text-white">
                  {saving
                    ? 'Saving...'
                    : editingId !== null
                      ? 'Save Changes'
                      : 'Add Name'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel editing product name"
                onPress={resetForm}
                className="min-h-12 flex-row items-center justify-center rounded-xl border border-[#D7C8A8] px-4">
                <X size={17} color="#52645F" />
                <Text className="ml-1 text-sm font-bold text-[#52645F]">Cancel</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
