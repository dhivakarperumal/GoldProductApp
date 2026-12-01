import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import LoanDateRangeFilter from '../src/Admin/Loans/LoanDateRangeFilter';

type DateRange = { startDate: string; endDate: string };

function LoanDateRangeHarness() {
  const [visible, setVisible] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: '',
    endDate: '',
  });
  const [appliedPreset, setAppliedPreset] = useState('all');

  return (
    <View>
      <Pressable
        testID="toggle-date-filter"
        onPress={() => setVisible(current => !current)}>
        <Text>Toggle date filter</Text>
      </Pressable>
      {visible ? (
        <LoanDateRangeFilter
          dateRange={dateRange}
          appliedPreset={appliedPreset}
          onAppliedPresetChange={setAppliedPreset}
          onApply={setDateRange}
        />
      ) : null}
    </View>
  );
}

test('retains the applied date preset after the filter sheet is reopened', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<LoanDateRangeHarness />);
  });

  act(() => {
    renderer.root
      .findByProps({ testID: 'toggle-date-filter' })
      .props.onPress();
  });
  const todayLabel = renderer.root
    .findAllByType(Text)
    .find(text => text.props.children === 'Today');
  expect(todayLabel?.parent).toBeTruthy();
  let todayButton = todayLabel?.parent;
  while (todayButton && typeof todayButton.props.onPress !== 'function') {
    todayButton = todayButton.parent;
  }
  expect(todayButton).toBeTruthy();
  act(() => todayButton?.props.onPress());
  const selectedTodayLabel = renderer.root
    .findAllByType(Text)
    .find(text => text.props.children === 'Today');
  let selectedTodayButton = selectedTodayLabel?.parent;
  while (
    selectedTodayButton &&
    typeof selectedTodayButton.props.onPress !== 'function'
  ) {
    selectedTodayButton = selectedTodayButton.parent;
  }
  expect(
    selectedTodayButton?.props.accessibilityState.selected,
  ).toBe(true);

  act(() => {
    renderer.root
      .findByProps({ testID: 'toggle-date-filter' })
      .props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({ testID: 'toggle-date-filter' })
      .props.onPress();
  });

  const reopenedTodayLabel = renderer.root
    .findAllByType(Text)
    .find(text => text.props.children === 'Today');
  let reopenedTodayButton = reopenedTodayLabel?.parent;
  while (
    reopenedTodayButton &&
    typeof reopenedTodayButton.props.onPress !== 'function'
  ) {
    reopenedTodayButton = reopenedTodayButton.parent;
  }
  expect(
    reopenedTodayButton?.props.accessibilityState.selected,
  ).toBe(true);
});
