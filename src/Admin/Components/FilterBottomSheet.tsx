import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type FilterOption = { value: string; label: string };

export function FilterSearchBar({
  search,
  onSearchChange,
  searchAccessibilityLabel,
  searchPlaceholder,
  onOpenFilters,
  activeFilterCount,
  testIDPrefix,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchAccessibilityLabel: string;
  searchPlaceholder: string;
  onOpenFilters: () => void;
  activeFilterCount: number;
  testIDPrefix: string;
}) {
  return (
    <View className="mb-3 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4 shadow-sm">
      <Search size={18} color="#A77B15" />
      <TextInput
        accessibilityLabel={searchAccessibilityLabel}
        value={search}
        onChangeText={onSearchChange}
        placeholder={searchPlaceholder}
        placeholderTextColor="#9AA6A1"
        className="min-h-12 flex-1 px-3 text-sm text-[#173F35]"
      />
      {search ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onSearchChange('')}
          hitSlop={8}
        >
          <X size={18} color="#6B7E76" />
        </Pressable>
      ) : null}
      <Pressable
        testID={`${testIDPrefix}-filter-button`}
        accessibilityRole="button"
        accessibilityLabel={
          activeFilterCount > 0
            ? `Open filters, ${activeFilterCount} active`
            : 'Open filters'
        }
        onPress={onOpenFilters}
        className="ml-1 h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EF]"
      >
        <SlidersHorizontal size={19} color="#07564B" />
        {activeFilterCount > 0 ? (
          <View className="absolute -right-1 -top-1 min-w-4 items-center rounded-full bg-[#B8860B] px-1">
            <Text className="text-[9px] font-bold text-white">
              {activeFilterCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

export function FilterChipGroup({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onSelect: (value: string) => void;
}) {
  return (
    <View className="mb-5">
      <Text className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#52645F]">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map(option => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              testID={`filter-chip-${option.value}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(option.value)}
              className={`rounded-full border px-3 py-2 ${
                selected
                  ? 'border-[#07564B] bg-[#07564B]'
                  : 'border-[#DDE6E0] bg-white'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  selected ? 'text-white' : 'text-[#52645F]'
                }`}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function FilterBottomSheet({
  visible,
  title,
  description = 'Choose options, then apply to your results.',
  resetLabel = 'Reset',
  applyLabel = 'Apply filters',
  closeAccessibilityLabel = 'Close filters',
  resetAccessibilityLabel = 'Reset filters',
  applyAccessibilityLabel = 'Apply filters',
  applyDisabled = false,
  testID = 'filter-bottom-sheet',
  onClose,
  onReset,
  onApply,
  children,
}: {
  visible: boolean;
  title: string;
  description?: string;
  resetLabel?: string;
  applyLabel?: string;
  closeAccessibilityLabel?: string;
  resetAccessibilityLabel?: string;
  applyAccessibilityLabel?: string;
  applyDisabled?: boolean;
  testID?: string;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/40">
        <Pressable
          accessibilityLabel={closeAccessibilityLabel}
          onPress={onClose}
          className="flex-1"
        />
        <View
          testID={testID}
          className="max-h-[85%] overflow-hidden rounded-t-3xl bg-[#F8F7F2]"
        >
          <View
            testID="filter-sheet-header"
            className="bg-[#07564B] px-4 pb-4 pt-3"
          >
            <View className="mb-3 h-1 w-10 self-center rounded-full bg-white/40" />
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-extrabold text-white">
                  {title}
                </Text>
                <Text className="mt-0.5 text-xs text-[#D7EAE1]">
                  {description}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeAccessibilityLabel}
                onPress={onClose}
                className="h-10 w-10 items-center justify-center rounded-full bg-white"
              >
                <X size={18} color="#07564B" />
              </Pressable>
            </View>
          </View>
          <ScrollView
            className="shrink"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View className="px-4 pt-3">{children}</View>
          </ScrollView>
          <View
            testID="filter-sheet-actions"
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="mt-2 flex-row gap-3 border-t border-[#E5E1D6] bg-white px-4 pb-3 pt-3"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={resetAccessibilityLabel}
              onPress={onReset}
              className="min-h-12 flex-1 items-center justify-center rounded-xl border border-[#07564B] bg-white"
            >
              <Text className="text-sm font-bold text-[#07564B]">
                {resetLabel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={applyAccessibilityLabel}
              disabled={applyDisabled}
              onPress={onApply}
              className="min-h-12 flex-[2] items-center justify-center rounded-xl border border-[#DDE6E0] bg-white disabled:opacity-50"
            >
              <Text className="text-sm font-extrabold text-[#07564B]">
                {applyLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
