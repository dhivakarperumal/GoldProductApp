import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Pencil, Plus, Search, Tag, X } from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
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
  const [productNames, setProductNames] = useState<ProductName[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | string | null>(null);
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
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Product Names"
        sectionLabel="Product Setup"
        onBack={onBack}
        backAccessibilityLabel="Back to products"
      />
      {loading ? (
        <ScrollView contentContainerClassName="p-4">
          <AdminLoadingSkeleton variant="list" />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerClassName="p-4 pb-8"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor="#07564B"
            />
          }>
          <View className="mb-4 rounded-2xl bg-[#07564B] p-5">
            <Text className="text-xs font-extrabold uppercase tracking-[2px] text-[#DDE9A4]">
              Product setup
            </Text>
            <Text className="mt-1 text-xl font-extrabold text-white">
              English and Tamil names
            </Text>
            <Text className="mt-2 text-sm leading-5 text-white/80">
              Saved names are available when creating manual bills.
            </Text>
          </View>

          <View className="mb-4 rounded-2xl border border-[#ECE7D8] bg-white p-4">
            <View className="mb-4 flex-row items-center">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EF]">
                <Tag size={19} color="#07564B" />
              </View>
              <Text className="flex-1 text-base font-extrabold text-[#173F35]">
                {editingId !== null ? 'Edit Product Name' : 'Add Product Name'}
              </Text>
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
              className="mb-3 min-h-12 rounded-xl border border-[#DDE6E0] bg-white px-3 text-sm text-[#173F35]"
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
              className="mb-4 min-h-12 rounded-xl border border-[#DDE6E0] bg-white px-3 text-sm text-[#173F35]"
            />
            <View className="flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={editingId !== null ? 'Save product name changes' : 'Add product name'}
                disabled={saving}
                onPress={saveProductName}
                className="min-h-12 flex-1 flex-row items-center justify-center rounded-xl bg-[#07564B] px-4">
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
              {editingId !== null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel editing product name"
                  onPress={resetForm}
                  className="min-h-12 flex-row items-center justify-center rounded-xl border border-[#DDE6E0] px-4">
                  <X size={17} color="#52645F" />
                  <Text className="ml-1 text-sm font-bold text-[#52645F]">Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View className="mb-3 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4">
            <Search size={18} color="#A77B15" />
            <TextInput
              accessibilityLabel="Search product names"
              value={search}
              onChangeText={setSearch}
              placeholder="Search product names"
              placeholderTextColor="#9AA6A1"
              className="min-h-12 flex-1 px-3 text-sm text-[#173F35]"
            />
          </View>

          {error ? (
            <Text accessibilityRole="alert" className="mb-3 rounded-xl bg-[#FFF1F0] p-3 text-sm text-[#B42332]">
              {error}
            </Text>
          ) : null}

          <View className="mb-3 flex-row items-center justify-between">
            <View>
              <Text className="text-base font-extrabold text-[#173F35]">
                Saved Product Names
              </Text>
              <Text className="mt-1 text-xs text-[#6B7E76]">
                Inactive names remain on existing bills.
              </Text>
            </View>
            <Text className="rounded-full bg-[#EAF3EF] px-3 py-2 text-xs font-bold text-[#07564B]">
              {productNames.length} total
            </Text>
          </View>

          {visibleProductNames.map(item => (
            <View
              key={String(item.id)}
              className="mb-3 rounded-2xl border border-[#ECE7D8] bg-white p-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-2">
                  <Text className="font-extrabold text-[#173F35]">
                    {item.name_english}
                  </Text>
                  <Text className="mt-1 text-base text-[#52645F]">
                    {item.name_tamil}
                  </Text>
                  <Text
                    className={`mt-2 self-start rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      (item.status || 'Active') === 'Active'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-[#F3F4F1] text-[#6B7E76]'
                    }`}>
                    {item.status || 'Active'}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${item.name_english}`}
                  onPress={() => editProductName(item)}
                  className="h-10 w-10 items-center justify-center rounded-xl border border-[#E8D596]">
                  <Pencil size={18} color="#07564B" />
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  (item.status || 'Active') === 'Active'
                    ? `Deactivate ${item.name_english}`
                    : `Activate ${item.name_english}`
                }
                onPress={() => toggleProductNameStatus(item)}
                className="mt-3 min-h-10 items-center justify-center rounded-xl bg-[#F4F7F4]">
                <Text
                  className={`text-xs font-bold ${
                    (item.status || 'Active') === 'Active'
                      ? 'text-[#B42332]'
                      : 'text-[#07564B]'
                  }`}>
                  {(item.status || 'Active') === 'Active' ? 'Deactivate' : 'Activate'}
                </Text>
              </Pressable>
            </View>
          ))}
          {!error && visibleProductNames.length === 0 ? (
            <View className="items-center rounded-2xl bg-white p-8">
              <Text className="font-bold text-[#173F35]">
                {productNames.length
                  ? 'No product names match your search'
                  : 'No product names saved yet'}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
