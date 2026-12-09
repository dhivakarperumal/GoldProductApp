import { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Gem,
  Pencil,
  Plus,
  Shapes,
  Trash2,
  XCircle,
} from 'lucide-react-native';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import InnerHeader from '../../Components/InnerHeader';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import MetalForm from './MetalForm';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import { inventoryError, mediaUrl, type Metal } from './inventory';

type Props = {
  onBack: () => void;
  openAddMetal?: boolean;
  onAddMetalRequestHandled?: () => void;
};

function getPurityOptions(
  metal: Metal,
): Array<{ purity?: string; price?: string | number | null }> {
  if (metal.purity_options) {
    try {
      const options = typeof metal.purity_options === 'string'
        ? JSON.parse(metal.purity_options) as unknown
        : metal.purity_options;
      if (Array.isArray(options)) return options;
    } catch (parseError) {
      if (__DEV__) console.warn('[Metals] Could not read metal purity options:', parseError);
    }
  }
  return metal.purity ? [{ purity: metal.purity }] : [];
}

function getPuritySummary(metal: Metal): string {
  return getPurityOptions(metal)
    .map(option => {
      const purity = typeof option.purity === 'string' ? option.purity.trim() : '';
      const price = option.price == null ? '' : String(option.price);
      return purity && price ? `${purity} · ${price}/g` : purity;
    })
    .filter(Boolean)
    .join(', ');
}

export default function Metals({
  onBack,
  openAddMetal = false,
  onAddMetalRequestHandled,
}: Props) {
  const { showAlert } = useCustomAlert();
  const [metals, setMetals] = useState<Metal[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [selected, setSelected] = useState<Metal | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<Metal[]>('/metals/manage');
      if (!Array.isArray(response.data)) {
        throw new Error('The server returned an invalid metal list.');
      }
      setMetals(response.data);
    } catch (requestError) {
      setError(inventoryError(requestError));
      if (__DEV__) console.warn('[Metals] Could not load metals:', requestError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!openAddMetal) return;
    setSelected(null);
    setFormVisible(true);
    onAddMetalRequestHandled?.();
  }, [openAddMetal, onAddMetalRequestHandled]);

  const visible = metals.filter(metal => {
    const matchesText = `${metal.name} ${metal.purity || ''}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = status === 'all' || metal.status === status;
    return matchesText && matchesStatus;
  });
  const activeMetals = metals.filter(
    metal => (metal.status || 'Active').toLowerCase() === 'active',
  ).length;
  const inactiveMetals = metals.filter(
    metal => (metal.status || 'Active').toLowerCase() === 'inactive',
  ).length;
  const purityGrades = new Set(
    metals
      .flatMap(metal => getPurityOptions(metal).map(option =>
        typeof option.purity === 'string' ? option.purity.trim() : '',
      ))
      .filter((purity): purity is string => Boolean(purity)),
  ).size;

  const confirmDelete = (metal: Metal) => {
    showAlert('Delete metal?', `Delete ${metal.name}? Products using it may be affected.`, {
      variant: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/metals/${metal.id}`);
              await load();
              showAlert('Metal deleted', `${metal.name} was removed.`, { variant: 'success' });
            } catch (deleteError) {
              showAlert('Could not delete metal', inventoryError(deleteError), { variant: 'error' });
            }
          },
        },
      ],
    });
  };

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader title="Metals" sectionLabel="Shop Inventory" onBack={onBack} />
      {loading ? (
        <ScrollView contentContainerClassName="p-4">
          <AdminLoadingSkeleton variant="list" />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerClassName="p-4 pb-24"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#07564B" />}
          keyboardShouldPersistTaps="handled">
          <DashboardMetricGrid
            metrics={[
              {
                id: 'metals-total',
                label: 'Total Metals',
                value: metals.length,
                icon: Gem,
                palette: 'total_products',
                trend: 'Metal types',
              },
              {
                id: 'metals-active',
                label: 'Active',
                value: activeMetals,
                icon: CheckCircle2,
                palette: 'total_customers',
                trend: 'Available metals',
              },
              {
                id: 'metals-inactive',
                label: 'Inactive',
                value: inactiveMetals,
                icon: XCircle,
                palette: 'low_stock_products',
                trend: 'Unavailable metals',
                trendUp: false,
              },
              {
                id: 'metals-purities',
                label: 'Purity Grades',
                value: purityGrades,
                icon: Shapes,
                palette: 'gold_stock_value',
                trend: 'Unique purity values',
              },
            ]}
          />
          <FilterSearchBar
            search={search}
            onSearchChange={setSearch}
            searchAccessibilityLabel="Search metals"
            searchPlaceholder="Search metals or purity"
            activeFilterCount={status === 'all' ? 0 : 1}
            onOpenFilters={() => setFilterSheetVisible(true)}
            testIDPrefix="metals"
          />
          <FilterBottomSheet
            visible={filterSheetVisible}
            title="Metal filters"
            onClose={() => setFilterSheetVisible(false)}
            onReset={() => setStatus('all')}
            onApply={() => setFilterSheetVisible(false)}>
            <FilterChipGroup
              label="Status"
              value={status}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
              ]}
              onSelect={setStatus}
            />
          </FilterBottomSheet>
          {error ? <Text className="mb-3 rounded-xl bg-[#FFF1F0] p-3 text-sm text-[#B42332]">{error}</Text> : null}
          {visible.map(metal => (
            <Pressable
              key={String(metal.id)}
              onPress={() => { setSelected(metal); setFormVisible(true); }}
              className="mb-3 flex-row items-center rounded-2xl bg-white p-3 shadow-sm">
              {metal.image ? (
                <Image source={{ uri: mediaUrl(metal.image) }} className="h-16 w-16 rounded-xl bg-[#F3F4F1]" />
              ) : (
                <View className="h-16 w-16 items-center justify-center rounded-xl bg-[#EAF3EF]">
                  <Text className="text-xs font-bold text-[#07564B]">Metal</Text>
                </View>
              )}
              <View className="ml-3 flex-1">
                <Text className="font-extrabold text-[#173F35]">{metal.name}</Text>
                <Text className="mt-1 text-xs text-[#6B7E76]">{getPuritySummary(metal) || 'Purity not set'}</Text>
                <Text className="mt-1 text-xs font-semibold text-[#07564B]">{metal.status || 'Active'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${metal.name}`}
                onPress={event => {
                  event.stopPropagation();
                  setSelected(metal);
                  setFormVisible(true);
                }}
                className="ml-2 h-9 w-9 items-center justify-center rounded-xl border border-[#E8D596] bg-white">
                <Pencil size={18} color="#07564B" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${metal.name}`}
                onPress={event => {
                  event.stopPropagation();
                  confirmDelete(metal);
                }}
                className="ml-2 h-9 w-9 items-center justify-center rounded-xl border border-[#E8D596] bg-white">
                <Trash2 size={18} color="#B42332" />
              </Pressable>
            </Pressable>
          ))}
          {!error && visible.length === 0 ? (
            <View className="items-center rounded-2xl bg-white p-8">
              <Text className="font-bold text-[#173F35]">No metals found</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add metal"
        onPress={() => { setSelected(null); setFormVisible(true); }}
        className="absolute bottom-6 right-5 h-14 w-14 items-center justify-center rounded-full bg-[#07564B] shadow-lg">
        <Plus size={24} color="white" />
      </Pressable>
      <MetalForm
        visible={formVisible}
        metal={selected}
        onClose={() => setFormVisible(false)}
        onSaved={() => {
          setFormVisible(false);
          load();
        }}
      />
    </View>
  );
}
