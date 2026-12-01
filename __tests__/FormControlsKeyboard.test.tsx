import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type KeyboardEvent,
} from 'react-native';
import { CustomDropdown } from '../src/Admin/Loans/FormControls';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

test(
  'keeps searchable dropdown results scrollable above the keyboard',
  async () => {
    let onKeyboardShow: ((event: KeyboardEvent) => void) | undefined;
    jest.spyOn(Keyboard, 'addListener').mockImplementation((eventName, listener) => {
      if (eventName === 'keyboardDidShow') {
        onKeyboardShow = listener;
      }

      return { remove: jest.fn() };
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;

    try {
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

      const scrollView = () => renderer.root.findByType(ScrollView);
      expect(renderer.root.findByType(KeyboardAvoidingView).props.behavior).toBe(
        Platform.OS === 'ios' ? 'padding' : 'height',
      );
      expect(scrollView().props.className).toBe('shrink');
      expect(scrollView().props.automaticallyAdjustKeyboardInsets).toBe(true);

      await act(async () => {
        onKeyboardShow?.({
          duration: 0,
          easing: 'keyboard',
          endCoordinates: { width: 0, height: 300, screenX: 0, screenY: 500 },
        });
      });

      expect(scrollView().props.style).toMatchObject({ flexShrink: 1 });
      expect(
        StyleSheet.flatten(scrollView().props.contentContainerStyle),
      ).toMatchObject({ paddingBottom: 316 });
    } finally {
      if (renderer) {
        act(() => renderer.unmount());
      }
      jest.restoreAllMocks();
    }
  },
  30000,
);
