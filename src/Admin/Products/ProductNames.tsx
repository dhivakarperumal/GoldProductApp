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
import {
  Check,
  Pencil,
  Plus,
  Power,
  Search,
  Tag,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
const PAGE_SIZE = 20;

export default function ProductNames({ onBack }: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [productNames, setProductNames] = useState<ProductName[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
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
      if (__DEV__)
        console.warn(
          '[ProductNames] Could not load product names:',
          requestError,
        );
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
  const totalPages = Math.max(
    1,
    Math.ceil(visibleProductNames.length / PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedProductNames = useMemo(
    () =>
      visibleProductNames.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [currentPage, visibleProductNames],
  );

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
      showAlert(
        'Names required',
        'Enter both the English and Tamil product names.',
        {
          variant: 'warning',
        },
      );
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
              productNames.find(item => item.id === editingId)?.status ||
              'Active',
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
          [...items, data].sort((a, b) =>
            a.name_english.localeCompare(b.name_english),
          ),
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
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Product Names"
        sectionLabel="Product Setup"
        onBack={onBack}
        backAccessibilityLabel="Back to products"
      />
      {loading ? (
        <ScrollView
          contentContainerClassName="p-4"
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 88,
          }}
        >
          <AdminLoadingSkeleton variant="list" />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerClassName="p-4"
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 88,
          }}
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
          }
        >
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

          <View className="mb-3 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4">
            <Search size={18} color="#A77B15" />
            <TextInput
              accessibilityLabel="Search product names"
              value={search}
              onChangeText={value => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search product names"
              placeholderTextColor="#9AA6A1"
              className="min-h-12 flex-1 px-3 text-sm text-[#173F35]"
            />
          </View>

          {error ? (
            <Text
              accessibilityRole="alert"
              className="mb-3 rounded-xl bg-[#FFF1F0] p-3 text-sm text-[#B42332]"
            >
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
              <Text className="rounded-full bg-[#F5DB8C] px-3 py-2 text-xs font-bold text-[#173F20]">
                {productNames.length} Total
              </Text>
            </View>
          </View>

          {paginatedProductNames.map(item => {
            const isActive = (item.status || 'Active') === 'Active';
            return (
              <View
                key={String(item.id)}
                className="mb-3 flex-row rounded-[22px] border border-[#E8AA2B] bg-[#FFFCF4] px-3 py-2.5 shadow-sm"
              >
                <View className="min-w-0 flex-1 justify-center pr-2">
                  <Text
                    numberOfLines={2}
                    className="font-serif text-lg font-bold leading-6 text-[#103A20]"
                  >
                    {item.name_english}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="mt-0.5 text-sm leading-5 text-[#4D4B47]"
                  >
                    {item.name_tamil}
                  </Text>
                  <View
                    className={`mt-1.5 self-start flex-row items-center rounded-full border px-2 py-0.5 ${
                      isActive
                        ? 'border-[#7BE57C] bg-[#E5FFE0]'
                        : 'border-[#D9D3C7] bg-[#F0EDE7]'
                    }`}
                  >
                    <View
                      className={`mr-1 h-2 w-2 rounded-full ${
                        isActive ? 'bg-[#09A33A]' : 'bg-[#88857D]'
                      }`}
                    />
                    <Text
                      className={`text-xs font-bold ${
                        isActive ? 'text-[#075D24]' : 'text-[#666259]'
                      }`}
                    >
                      {item.status || 'Active'}
                    </Text>
                  </View>
                </View>
                <View className="my-1 mr-2 w-px bg-[#E8C982]" />
                <View className="w-[108px] shrink-0 items-center justify-between py-0.5">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name_english}`}
                    onPress={() => editProductName(item)}
                    className="h-10 w-10 items-center justify-center rounded-[15px] border border-[#E8AA2B] bg-[#FFFCF4]"
                  >
                    <Pencil size={20} color="#064523" />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isActive
                        ? `Deactivate ${item.name_english}`
                        : `Activate ${item.name_english}`
                    }
                    onPress={() => toggleProductNameStatus(item)}
                    className={`mt-2 min-h-9 w-full flex-row items-center justify-center rounded-full px-1.5 ${
                      isActive ? 'bg-[#FFE0D9]' : 'bg-[#E3F8E3]'
                    }`}
                  >
                    <Power size={15} color={isActive ? '#B61918' : '#08782C'} />
                    <Text
                      numberOfLines={1}
                      className={`ml-1 text-[11px] font-extrabold ${
                        isActive ? 'text-[#A61414]' : 'text-[#08702A]'
                      }`}
                    >
                      {isActive ? 'Deactivate' : 'Activate'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
          {!error && paginatedProductNames.length === 0 ? (
            <View className="items-center rounded-2xl bg-white/80 p-8">
              <Text className="font-bold text-[#173F35]">
                {productNames.length
                  ? 'No product names match your search'
                  : 'No product names saved yet'}
              </Text>
            </View>
          ) : null}
          {totalPages > 1 ? (
            <View className="mb-4 mt-1 flex-row items-center justify-between rounded-2xl border border-[#E8D596] bg-white px-3 py-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous product names page"
                accessibilityState={{ disabled: currentPage === 1 }}
                disabled={currentPage === 1}
                onPress={() => setPage(currentPage - 1)}
                className={`min-h-10 rounded-xl px-3 justify-center ${
                  currentPage === 1 ? 'bg-[#F3F4F1]' : 'bg-[#EAF3EF]'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    currentPage === 1 ? 'text-[#9AA6A1]' : 'text-[#07564B]'
                  }`}
                >
                  Previous
                </Text>
              </Pressable>
              <Text
                accessibilityLabel={`Page ${currentPage} of ${totalPages}`}
                className="mx-2 text-xs font-bold text-[#52645F]"
              >
                Page {currentPage} of {totalPages}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next product names page"
                accessibilityState={{ disabled: currentPage === totalPages }}
                disabled={currentPage === totalPages}
                onPress={() => setPage(currentPage + 1)}
                className={`min-h-10 rounded-xl px-3 justify-center ${
                  currentPage === totalPages ? 'bg-[#F3F4F1]' : 'bg-[#07564B]'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    currentPage === totalPages ? 'text-[#9AA6A1]' : 'text-white'
                  }`}
                >
                  Next
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open add product name form"
        onPress={() => {
          setEditingId(null);
          setForm(EMPTY_FORM);
          setFormVisible(true);
        }}
        className="absolute right-5 h-14 w-14 items-center justify-center rounded-full bg-[#07564B] shadow-lg"
        style={{ bottom: Math.max(insets.bottom, 16) }}
      >
        <Plus size={25} color="white" />
      </Pressable>
      <Modal
        visible={formVisible}
        transparent
        animationType="slide"
        onRequestClose={resetForm}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/45"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close product name form"
            onPress={resetForm}
            className="flex-1"
          />
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
            className="rounded-t-[28px] border-t border-[#E8AA2B] bg-[#FFF8E8] px-5 pt-4"
          >
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-row items-center">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#E7F1E5]">
                  <Tag size={19} color="#075329" />
                </View>
                <Text className="font-serif text-lg font-bold text-[#103A20]">
                  {editingId !== null
                    ? 'Edit Product Name'
                    : 'Add Product Name'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close product name form"
                onPress={resetForm}
                className="h-10 w-10 items-center justify-center rounded-full bg-[#F2E8D1]"
              >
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
            <View className="mb-4 flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  editingId !== null
                    ? 'Save product name changes'
                    : 'Add product name'
                }
                disabled={saving}
                onPress={saveProductName}
                className="min-h-12 flex-1 flex-row items-center justify-center rounded-xl bg-[#075329] px-4"
              >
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
                className="min-h-12 flex-row items-center justify-center rounded-xl border border-[#D7C8A8] px-4"
              >
                <X size={17} color="#52645F" />
                <Text className="ml-1 text-sm font-bold text-[#52645F]">
                  Cancel
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
