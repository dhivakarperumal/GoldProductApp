import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Power,
  Search,
  Tag,
  XCircle,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react-native';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  types,
} from '@react-native-documents/picker';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import { useCustomAlert } from '../../Components/CustomAlert';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import { inventoryError } from './inventory';
import {
  createProductNamesWorkbookBase64,
  parseProductNamesWorkbook,
  type ProductNameSpreadsheetRow,
} from './productNamesSpreadsheet';
import {
  isDocumentSaveCancelled,
  saveFileToDevice,
} from '../../utils/saveFileToDevice';

type ProductName = {
  id: number | string;
  name_english: string;
  name_tamil: string;
  status?: string;
};

type Props = {
  onBack: () => void;
  sectionLabel?: string;
  backAccessibilityLabel?: string;
};

const EMPTY_FORM = { name_english: '', name_tamil: '' };
const PAGE_SIZE = 20;
const MAX_IMPORT_SIZE = 8 * 1024 * 1024;
const EXCEL_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export default function ProductNames({
  onBack,
  sectionLabel = 'Product Setup',
  backAccessibilityLabel = 'Back to products',
}: Props) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [productNames, setProductNames] = useState<ProductName[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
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
    return productNames.filter(item => {
      const matchesSearch =
        !query ||
        `${item.name_english} ${item.name_tamil} ${item.status || 'Active'}`
          .toLocaleLowerCase()
          .includes(query);
      const matchesStatus =
        statusFilter === 'all' ||
        (item.status || 'Active').toLowerCase() === statusFilter.toLowerCase();
      return matchesSearch && matchesStatus;
    });
  }, [productNames, search, statusFilter]);
  const activeNames = productNames.filter(
    item => (item.status || 'Active').toLowerCase() === 'active',
  ).length;
  const inactiveNames = productNames.filter(
    item => (item.status || 'Active').toLowerCase() === 'inactive',
  ).length;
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
  const pageStart =
    visibleProductNames.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, visibleProductNames.length);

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

  const exportProductNames = async (includeSavedNames: boolean) => {
    setExporting(true);
    try {
      const contents = createProductNamesWorkbookBase64(
        includeSavedNames ? productNames : [],
      );
      const fileName = includeSavedNames
        ? 'product-names.xlsx'
        : 'product-names-template.xlsx';
      const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${fileName}`;
      await ReactNativeBlobUtil.fs.writeFile(path, contents, 'base64');
      const savedFileName = await saveFileToDevice(
        path,
        fileName,
        EXCEL_CONTENT_TYPE,
      );
      showAlert(
        'Excel file saved',
        `${savedFileName} was saved to your selected location.`,
        { variant: 'success' },
      );
    } catch (exportError) {
      if (!isDocumentSaveCancelled(exportError)) {
        showAlert(
          'Could not save Excel file',
          inventoryError(exportError),
          { variant: 'error' },
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const importProductNames = async () => {
    setImporting(true);
    try {
      const [document] = await pick({
        type: [types.xlsx],
        allowMultiSelection: false,
        mode: 'import',
      });
      if (!document) return;
      const fileName = document.name || 'product-names.xlsx';
      if (
        !document.hasRequestedType ||
        !fileName.toLowerCase().endsWith('.xlsx')
      ) {
        showAlert(
          'Unsupported file',
          'Choose an Excel workbook with the .xlsx extension.',
          { variant: 'warning' },
        );
        return;
      }
      if (document.size !== null && document.size > MAX_IMPORT_SIZE) {
        throw new Error('Excel files must be 8 MB or smaller.');
      }

      const [copy] = await keepLocalCopy({
        files: [{ uri: document.uri, fileName }],
        destination: 'cachesDirectory',
      });
      if (copy.status !== 'success') {
        throw new Error(copy.copyError || 'Could not read the selected file.');
      }
      const localPath = decodeURIComponent(
        copy.localUri.replace(/^file:\/\//, ''),
      );
      const fileInfo = await ReactNativeBlobUtil.fs.stat(localPath);
      if (Number(fileInfo.size) > MAX_IMPORT_SIZE) {
        throw new Error('Excel files must be 8 MB or smaller.');
      }

      const workbookBase64 = await ReactNativeBlobUtil.fs.readFile(
        localPath,
        'base64',
      );
      const parsedNames = parseProductNamesWorkbook(workbookBase64);
      const seenNames = new Set(
        productNames.map(item => item.name_english.toLocaleLowerCase()),
      );
      const uniqueNames: Array<
        Pick<ProductNameSpreadsheetRow, 'name_english' | 'name_tamil'>
      > = [];
      let skippedDuplicates = 0;
      parsedNames.forEach(item => {
        const key = item.name_english.toLocaleLowerCase();
        if (seenNames.has(key)) {
          skippedDuplicates += 1;
          return;
        }
        seenNames.add(key);
        uniqueNames.push(item);
      });

      const addedNames: ProductName[] = [];
      const failedNames: Array<{ name: string; error: unknown }> = [];
      for (let offset = 0; offset < uniqueNames.length; offset += 10) {
        const batch = uniqueNames.slice(offset, offset + 10);
        const results = await Promise.allSettled(
          batch.map(item => api.post<ProductName>('/product-names', item)),
        );
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            addedNames.push(result.value.data);
          } else if (
            typeof result.reason === 'object' &&
            result.reason !== null &&
            'response' in result.reason &&
            typeof result.reason.response === 'object' &&
            result.reason.response !== null &&
            'status' in result.reason.response &&
            result.reason.response.status === 409
          ) {
            skippedDuplicates += 1;
          } else {
            failedNames.push({
              name: batch[index].name_english,
              error: result.reason,
            });
          }
        });
      }

      if (addedNames.length) {
        setProductNames(items =>
          [...items, ...addedNames].sort((a, b) =>
            a.name_english.localeCompare(b.name_english),
          ),
        );
      }
      if (failedNames.length) {
        const failedList = failedNames
          .slice(0, 3)
          .map(({ name, error: cause }) => `${name} (${inventoryError(cause)})`)
          .join('; ');
        const remainingCount = failedNames.length - 3;
        showAlert(
          'Import completed with errors',
          `${addedNames.length} imported; ${skippedDuplicates} duplicate(s) skipped; ${failedNames.length} failed. Failed: ${failedList}${remainingCount > 0 ? `, and ${remainingCount} more` : ''}.`,
          { variant: 'error' },
        );
      } else {
        showAlert(
          'Import complete',
          `${addedNames.length} imported; ${skippedDuplicates} duplicate(s) skipped.`,
          { variant: 'success' },
        );
      }
    } catch (importError) {
      if (
        isErrorWithCode(importError) &&
        importError.code === errorCodes.OPERATION_CANCELED
      ) {
        return;
      }
      showAlert(
        'Could not import product names',
        inventoryError(importError),
        { variant: 'error' },
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title="Product Names"
        sectionLabel={sectionLabel}
        onBack={onBack}
        backAccessibilityLabel={backAccessibilityLabel}
        bottomSpacing={false}
      />
      {loading ? (
        <ScrollView
          contentContainerClassName="px-4 pt-4"
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 88,
          }}
        >
          <AdminLoadingSkeleton variant="productNames" count={4} />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerClassName="px-4 pb-8 pt-4"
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
          <DashboardMetricGrid
            metrics={[
              {
                id: 'product-names-total',
                label: 'Total Names',
                value: productNames.length,
                icon: Tag,
                palette: 'total_products',
                trend: 'Saved product names',
              },
              {
                id: 'product-names-active',
                label: 'Active Names',
                value: activeNames,
                icon: CheckCircle2,
                palette: 'total_customers',
                trend: 'Available for billing',
              },
              {
                id: 'product-names-inactive',
                label: 'Inactive Names',
                value: inactiveNames,
                icon: XCircle,
                palette: 'low_stock_products',
                trend: 'Hidden from new billing',
                trendUp: false,
              },
              {
                id: 'product-names-matching',
                label: 'Matching Names',
                value: visibleProductNames.length,
                icon: Search,
                palette: 'gold_stock_value',
                trend: 'Current search and filters',
              },
            ]}
            containerClassName="mb-2"
          />

          <View className="mt-2">
            <FilterSearchBar
              search={search}
              onSearchChange={value => {
                setSearch(value);
                setPage(1);
              }}
              searchAccessibilityLabel="Search product names"
              searchPlaceholder="Search English or Tamil name"
              activeFilterCount={statusFilter === 'all' ? 0 : 1}
              onOpenFilters={() => setFilterSheetVisible(true)}
              testIDPrefix="product-names"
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
                  Product Names
                </Text>
                <Text className="mt-0.5 text-sm text-[#4E4C45]">
                  Inactive names remain on existing bills.
                </Text>
              </View>
              <Text
                accessibilityLabel={`${paginatedProductNames.length} product names showing out of ${visibleProductNames.length}`}
                numberOfLines={1}
                className="ml-2 rounded-full bg-[#F5DB8C] px-2.5 py-2 text-[10px] font-bold text-[#173F20]"
              >
                Showing {paginatedProductNames.length} of {visibleProductNames.length}
              </Text>
            </View>
            <View className="flex-row gap-2">
              <Pressable
                testID="product-names-import"
                accessibilityRole="button"
                accessibilityLabel="Import product names from Excel"
                accessibilityState={{ disabled: importing }}
                disabled={importing}
                onPress={importProductNames}
                className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl border border-[#D5E4DC] bg-white px-2"
              >
                <Download size={15} color="#07564B" />
                <Text className="ml-1 text-[10px] font-bold text-[#173F35]">
                  {importing ? 'Importing...' : 'Import Excel'}
                </Text>
              </Pressable>
              <Pressable
                testID="product-names-export"
                accessibilityRole="button"
                accessibilityLabel="Export product names to Excel"
                accessibilityState={{
                  disabled: exporting || productNames.length === 0,
                }}
                disabled={exporting || productNames.length === 0}
                onPress={() => exportProductNames(true)}
                className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl border border-[#C7E0F5] bg-[#F0F8FF] px-2 disabled:opacity-50"
              >
                <Upload size={15} color="#075B90" />
                <Text className="ml-1 text-[10px] font-bold text-[#075B90]">
                  {exporting ? 'Preparing...' : 'Export Excel'}
                </Text>
              </Pressable>
              <Pressable
                testID="product-names-template"
                accessibilityRole="button"
                accessibilityLabel="Share product names Excel template"
                accessibilityState={{ disabled: exporting }}
                disabled={exporting}
                onPress={() => exportProductNames(false)}
                className="min-h-10 flex-1 flex-row items-center justify-center rounded-xl border border-[#D5E4DC] bg-white px-2 disabled:opacity-50"
              >
                <FileSpreadsheet size={15} color="#07564B" />
                <Text className="ml-1 text-[10px] font-bold text-[#173F35]">
                  Template
                </Text>
              </Pressable>
            </View>
          </View>

          {paginatedProductNames.map(item => {
            const isActive = (item.status || 'Active') === 'Active';
            return (
              <View
                key={String(item.id)}
                className="mb-3 flex-row rounded-2xl border border-[#E6E9E3] bg-white p-3 shadow-sm"
              >
                <View className="min-w-0 flex-1 justify-center pr-2">
                  <Text
                    numberOfLines={2}
                    className="text-[15px] font-extrabold leading-5 text-[#173F35]"
                  >
                    {item.name_english}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="mt-1 text-xs leading-4 text-[#6B7E76]"
                  >
                    {item.name_tamil}
                  </Text>
                  <View
                    className={`mt-2 self-start flex-row items-center rounded-full border px-2 py-1 ${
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
                <View className="ml-2 w-[104px] shrink-0 items-end justify-between py-0.5">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name_english}`}
                    onPress={() => editProductName(item)}
                    className="h-8 w-8 items-center justify-center rounded-lg border border-[#E8D596] bg-white"
                  >
                    <Pencil size={16} color="#07564B" />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isActive
                        ? `Deactivate ${item.name_english}`
                        : `Activate ${item.name_english}`
                    }
                    onPress={() => toggleProductNameStatus(item)}
                    className={`mt-2 min-h-8 w-full flex-row items-center justify-center rounded-lg border border-[#E8D596] px-1.5 ${
                      isActive ? 'bg-[#FFE0D9]' : 'bg-[#E3F8E3]'
                    }`}
                  >
                    <Power size={14} color={isActive ? '#B61918' : '#08782C'} />
                    <Text
                      numberOfLines={1}
                      className={`ml-1 text-[10px] font-extrabold ${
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
                className="h-10 w-10 items-center justify-center rounded-full border border-[#E8D596] bg-white disabled:opacity-40"
              >
                <ChevronLeft size={18} color="#07564B" />
              </Pressable>
              <Text
                accessibilityLabel={`Page ${currentPage} of ${totalPages}`}
                className="mx-2 text-xs font-bold text-[#52645F]"
              >
                Page {currentPage} of {totalPages} · {pageStart}-{pageEnd} of{' '}
                {visibleProductNames.length}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next product names page"
                accessibilityState={{ disabled: currentPage === totalPages }}
                disabled={currentPage === totalPages}
                onPress={() => setPage(currentPage + 1)}
                className="h-10 w-10 items-center justify-center rounded-full border border-[#E8D596] bg-white disabled:opacity-40"
              >
                <ChevronRight size={18} color="#07564B" />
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
      <FilterBottomSheet
        visible={formVisible}
        testID="product-name-form-sheet"
        title={editingId !== null ? 'Edit Product Name' : 'Add Product Name'}
        description="Enter the English and Tamil names for this product."
        closeAccessibilityLabel="Close product name form"
        resetLabel="Cancel"
        applyLabel={saving ? 'Saving...' : 'Save Name'}
        resetAccessibilityLabel="Cancel product name changes"
        applyAccessibilityLabel={
          editingId !== null ? 'Save product name changes' : 'Add product name'
        }
        applyDisabled={saving}
        onClose={resetForm}
        onReset={resetForm}
        onApply={saveProductName}
      >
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
      </FilterBottomSheet>
      <FilterBottomSheet
        visible={filterSheetVisible}
        testID="product-name-filter-sheet"
        title="Product Name Filters"
        description="Choose which saved names to show."
        closeAccessibilityLabel="Close product name filters"
        onClose={() => setFilterSheetVisible(false)}
        onReset={() => {
          setStatusFilter('all');
          setPage(1);
        }}
        onApply={() => setFilterSheetVisible(false)}
      >
        <FilterChipGroup
          label="Status"
          value={statusFilter}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ]}
          onSelect={value => {
            setStatusFilter(value);
            setPage(1);
          }}
        />
      </FilterBottomSheet>
    </View>
  );
}
