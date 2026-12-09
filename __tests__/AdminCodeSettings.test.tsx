import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import CodeSettingsScreen from '../src/Admin/More/CodeSettings';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();
const mockPut = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const settings = {
  shopPrefix: 'SR',
  separator: '-',
  codes: {
    product: { prefix: 'PR', digits: 3 },
    tackOrder: { prefix: 'TO', digits: 3 },
    billing: { prefix: 'BILL', digits: 3 },
    loan: { prefix: 'LOAN', digits: 3 },
    customer: { prefix: 'CUST', digits: 3 },
    category: { prefix: 'CAT', digits: 3 },
    metal: { prefix: 'MET', digits: 3 },
  },
};

test('loads code settings, previews generated values, and saves normalized settings', async () => {
  mockGet.mockResolvedValue({ data: settings });
  mockPut.mockImplementation(async (_path: string, payload: typeof settings) => ({
    data: payload,
  }));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CodeSettingsScreen onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
    await Promise.resolve();
  });

  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'SR-PR-001')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'MS-YYYYMMDD-001')).toBe(false);
  expect(renderer.root.findAllByType(TextInput)
    .some(input => input.props.accessibilityLabel === 'Product type code')).toBe(true);

  act(() => {
    renderer.root.findByProps({ testID: 'admin-code-settings-toggle-billing' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'MS-YYYYMMDD-001')).toBe(true);
  expect(renderer.root.findAllByType(TextInput)
    .some(input => input.props.accessibilityLabel === 'Product type code')).toBe(false);

  act(() => {
    renderer.root.findByProps({ testID: 'admin-code-settings-toggle-customer' }).props.onPress();
  });
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'MS-YYYYMMDD-001')).toBe(false);
  expect(renderer.root.findAllByType(TextInput)
    .some(input => input.props.accessibilityLabel === 'Customer type code')).toBe(true);

  act(() => {
    renderer.root.findByProps({ testID: 'admin-code-settings-toggle-product' }).props.onPress();
  });
  act(() => {
    renderer.root.findByProps({ testID: 'admin-code-settings-toggle-product' }).props.onPress();
  });
  expect(renderer.root.findAllByType(TextInput)
    .some(input => input.props.accessibilityLabel === 'Product type code')).toBe(false);
  act(() => {
    renderer.root.findByProps({ testID: 'admin-code-settings-toggle-product' }).props.onPress();
  });

  act(() => {
    renderer.root.findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === 'Shop prefix')!
      .props.onChangeText('ab');
  });
  const saveButton = renderer.root.findByProps({ testID: 'admin-code-settings-save' });
  expect(renderer.root.findAllByType(TextInput)
    .find(input => input.props.accessibilityLabel === 'Shop prefix')?.props.value).toBe('AB');
  expect(saveButton?.props.disabled).toBeFalsy();
  expect(saveButton?.props.onPress).toEqual(expect.any(Function));

  await act(async () => {
    await saveButton?.props.onPress();
  });

  expect(mockPut).toHaveBeenCalledWith('/code-settings', {
    ...settings,
    shopPrefix: 'AB',
  });
});
