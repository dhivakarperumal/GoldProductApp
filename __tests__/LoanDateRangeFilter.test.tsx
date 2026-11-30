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
  act(() => todayLabel?.parent?.props.onPress());
  const selectedTodayLabel = renderer.root
    .findAllByType(Text)
    .find(text => text.props.children === 'Today');
  expect(selectedTodayLabel?.parent?.props.accessibilityState.selected).toBe(
    true,
  );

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
  expect(
    reopenedTodayLabel?.parent?.props.accessibilityState.selected,
  ).toBe(true);
});
