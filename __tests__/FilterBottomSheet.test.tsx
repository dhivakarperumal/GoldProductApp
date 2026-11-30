import React, { useState } from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { FilterChipGroup, FilterSearchBar } from '../src/Admin/Components/FilterBottomSheet';
import FilterBottomSheet from '../src/Admin/Components/FilterBottomSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

const onReset = jest.fn();
const onApply = jest.fn();

function FilterSheetHarness() {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <FilterSearchBar
        search=""
        onSearchChange={jest.fn()}
        searchAccessibilityLabel="Search items"
        searchPlaceholder="Search items"
        onOpenFilters={() => setVisible(true)}
        activeFilterCount={0}
        testIDPrefix="test"
      />
      <FilterBottomSheet
        visible={visible}
        title="Test filters"
        onClose={() => setVisible(false)}
        onReset={onReset}
        onApply={() => {
          onApply();
          setVisible(false);
        }}>
        <FilterChipGroup
          label="Status"
          value="all"
          options={[
            { value: 'all', label: 'All' },
            { value: 'active', label: 'Active' },
          ]}
          onSelect={jest.fn()}
        />
      </FilterBottomSheet>
    </>
  );
}

beforeEach(() => {
  onReset.mockClear();
  onApply.mockClear();
});

test('opens the filter sheet with safe-area-aware reset and apply actions', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<FilterSheetHarness />);
  });
  act(() => {
    renderer.root.findByProps({ testID: 'test-filter-button' }).props.onPress();
  });

  expect(renderer.root.findByProps({ testID: 'filter-bottom-sheet' })).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'filter-sheet-header' }).props.className,
  ).toContain('bg-[#07564B]');
  expect(
    renderer.root.findByProps({ testID: 'filter-sheet-actions' }).props.className,
  )
    .toContain('bg-[#F8F7F2]');
  expect(
    renderer.root.findByProps({ testID: 'filter-sheet-actions' }).props.style,
  ).toEqual({ paddingBottom: 24 });

  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Reset filters' }).props.onPress();
  });
  expect(onReset).toHaveBeenCalledTimes(1);

  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Apply filters' }).props.onPress();
  });
  expect(onApply).toHaveBeenCalledTimes(1);
});
