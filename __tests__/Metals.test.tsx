import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import Metals from '../src/Admin/Products/Metals';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('../src/Components/CustomAlert', () => ({
  useCustomAlert: () => ({ showAlert: jest.fn() }),
}));

jest.mock('../src/Components/InnerHeader', () => () => null);
jest.mock('../src/Admin/Products/MetalForm', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');
  return ({ visible, metal, onClose }: {
    visible: boolean;
    metal: unknown;
    onClose: () => void;
  }) => ReactModule.createElement(View, {
    testID: 'metal-form',
    visible,
    metal,
    onClose,
  });
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  mockGet.mockResolvedValue({ data: [] });
});

test('opens the add-metal form for a daily-rate request and waits for a new request after dismissal', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const onRequestHandled = jest.fn();

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <Metals
        onBack={jest.fn()}
        openAddMetal
        onAddMetalRequestHandled={onRequestHandled}
      />,
    );
    await Promise.resolve();
  });

  let form = renderer.root.findByProps({ testID: 'metal-form' });
  expect(form.props.visible).toBe(true);
  expect(form.props.metal).toBeNull();
  expect(onRequestHandled).toHaveBeenCalledTimes(1);

  act(() => form.props.onClose());
  expect(renderer.root.findByProps({ testID: 'metal-form' }).props.visible).toBe(false);

  act(() => {
    renderer.update(
      <Metals
        onBack={jest.fn()}
        openAddMetal
        onAddMetalRequestHandled={onRequestHandled}
      />,
    );
  });
  expect(renderer.root.findByProps({ testID: 'metal-form' }).props.visible).toBe(false);

  act(() => {
    renderer.update(<Metals onBack={jest.fn()} openAddMetal={false} />);
  });
  act(() => {
    renderer.update(
      <Metals
        onBack={jest.fn()}
        openAddMetal
        onAddMetalRequestHandled={onRequestHandled}
      />,
    );
  });
  expect(renderer.root.findByProps({ testID: 'metal-form' }).props.visible).toBe(true);
  expect(onRequestHandled).toHaveBeenCalledTimes(2);
});
