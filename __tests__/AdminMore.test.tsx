import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import More from '../src/Admin/More/More';

test('shows Admin Profile first in More and keeps its navigation', () => {
  const onNavigate = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<More onNavigate={onNavigate} />);
  });

  const firstOption = renderer.root.findAllByProps({
    accessibilityRole: 'button',
  })[0];
  expect(firstOption.findAllByType(Text)[0].props.children).toBe(
    'Admin Profile',
  );

  act(() => {
    firstOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenCalledWith('profile');
});
