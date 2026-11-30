import { useState } from 'react';
import LoanDateRangeFilter from './LoanDateRangeFilter';
import FilterBottomSheet, {
  FilterChipGroup,
  FilterSearchBar,
  type FilterOption,
} from '../Components/FilterBottomSheet';

type DateRange = { startDate: string; endDate: string };

type LoanListFiltersProps = {
  search: string;
  onSearchChange: (value: string) => void;
  searchAccessibilityLabel: string;
  searchPlaceholder: string;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  statusLabel: string;
  statusValue: string;
  statusOptions: FilterOption[];
  onStatusChange: (value: string) => void;
  onReset: () => void;
};

export default function LoanListFilters({
  search,
  onSearchChange,
  searchAccessibilityLabel,
  searchPlaceholder,
  dateRange,
  onDateRangeChange,
  statusLabel,
  statusValue,
  statusOptions,
  onStatusChange,
  onReset,
}: LoanListFiltersProps) {
  const [visible, setVisible] = useState(false);
  const [dateFilterResetKey, setDateFilterResetKey] = useState(0);
  const [datePreset, setDatePreset] = useState('all');
  const activeFilterCount =
    Number(statusValue !== statusOptions[0]?.value) +
    Number(Boolean(dateRange.startDate || dateRange.endDate));

  const resetFilters = () => {
    setDatePreset('all');
    setDateFilterResetKey(current => current + 1);
    onReset();
  };

  return (
    <>
      <FilterSearchBar
        search={search}
        onSearchChange={onSearchChange}
        searchAccessibilityLabel={searchAccessibilityLabel}
        searchPlaceholder={searchPlaceholder}
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setVisible(true)}
        testIDPrefix="loan-list"
      />
      <FilterBottomSheet
        visible={visible}
        title="Loan filters"
        onClose={() => setVisible(false)}
        onReset={resetFilters}
        onApply={() => setVisible(false)}>
        <LoanDateRangeFilter
          key={dateFilterResetKey}
          dateRange={dateRange}
          appliedPreset={datePreset}
          onAppliedPresetChange={setDatePreset}
          onApply={onDateRangeChange}
        />
        <FilterChipGroup
          label={statusLabel}
          value={statusValue}
          options={statusOptions}
          onSelect={onStatusChange}
        />
      </FilterBottomSheet>
    </>
  );
}
