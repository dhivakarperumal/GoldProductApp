import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { CustomDropdown } from '../src/Admin/Loans/FormControls';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

test('keeps searchable dropdown results scrollable above the keyboard', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomDropdown
        label="State"
        value=""
        options={[{ value: 'Tamil Nadu', label: 'Tamil Nadu' }]}
        onSelect={jest.fn()}
        searchable
      />,
    );
  });

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'State' }).props.onPress();
  });

  expect(renderer.root.findByType(KeyboardAvoidingView).props.behavior).toBe(
    Platform.OS === 'ios' ? 'padding' : 'height',
  );
  expect(renderer.root.findByType(ScrollView).props.className).toBe('shrink');
  expect(
    renderer.root.findByType(ScrollView).props.automaticallyAdjustKeyboardInsets,
  ).toBe(true);
});
