import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import MetalForm from '../src/Admin/Products/MetalForm';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockPost = jest.fn();
const mockPut = jest.fn();
jest.setTimeout(20000);

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

test('adds multiple purity and price rows and saves them as purityOptions', async () => {
  mockPost.mockResolvedValue({ data: { id: 1 } });
  const onSaved = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <MetalForm visible metal={null} onClose={jest.fn()} onSaved={onSaved} />
      </CustomAlertProvider>,
    );
    await Promise.resolve();
  });

  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Metal name' }).props.onChangeText('Gold');
    renderer.root.findByProps({ testID: 'metal-purity-0' }).props.onChangeText('22K');
    renderer.root.findByProps({ testID: 'metal-purity-price-0' }).props.onChangeText('6500');
  });
  act(() => {
    renderer.root.findByProps({ testID: 'metal-add-purity' }).props.onPress();
  });
  act(() => {
    renderer.root.findByProps({ testID: 'metal-purity-1' }).props.onChangeText('18K');
    renderer.root.findByProps({ testID: 'metal-purity-price-1' }).props.onChangeText('5200');
  });

  await act(async () => {
    await renderer.root.findByProps({ testID: 'metal-save' }).props.onPress();
  });

  expect(mockPost).toHaveBeenCalledWith('/metals', {
    name: 'Gold',
    purityOptions: [
      { purity: '22K', price: '6500' },
      { purity: '18K', price: '5200' },
    ],
    description: '',
    image: '',
    status: 'Active',
  });
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test('restores legacy purity and blocks a price without its purity', async () => {
  const onSaved = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <MetalForm
          visible
          metal={{ id: 3, name: 'Silver', purity: '925' }}
          onClose={jest.fn()}
          onSaved={onSaved}
        />
      </CustomAlertProvider>,
    );
    await Promise.resolve();
  });

  expect(renderer.root.findByProps({ testID: 'metal-purity-0' }).props.value).toBe('925');
  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Metal name' }).props.onChangeText('Silver');
    renderer.root.findByProps({ testID: 'metal-purity-0' }).props.onChangeText('');
    renderer.root.findByProps({ testID: 'metal-purity-price-0' }).props.onChangeText('100');
  });
  await act(async () => {
    await renderer.root.findByProps({ testID: 'metal-save' }).props.onPress();
  });

  expect(mockPut).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(Text).some(text =>
    text.props.children === 'Enter a purity for each price, or clear the price.',
  )).toBe(true);
});
