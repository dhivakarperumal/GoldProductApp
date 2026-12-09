import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import DailyGoldRate from '../src/Admin/More/DailyGoldRate';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockShowAlert = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

jest.mock('../src/Components/CustomAlert', () => ({
  useCustomAlert: () => ({ showAlert: mockShowAlert }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('../src/Auth/useKeyboardScroll', () => ({
  __esModule: true,
  default: () => ({
    scrollViewRef: { current: null },
    onScroll: jest.fn(),
    isKeyboardVisible: false,
  }),
}));

jest.mock('../src/Components/InnerHeader', () => () => null);
jest.mock('../src/Admin/Components/AdminLoadingSkeleton', () => () => null);
jest.mock('../src/Admin/More/FundManagement', () => ({
  TimePickerField: () => null,
}));
jest.mock('../src/Admin/Loans/FormControls', () => {
  const ReactModule = require('react');
  const { Pressable: RNPressable, Text: RNText, TextInput: RNTextInput } = require('react-native');
  return {
    CustomDropdown: ({ label, options, onSelect }: {
      label: string;
      options: Array<{ value: string; label: string }>;
      onSelect: (value: string) => void;
    }) => ReactModule.createElement(
      RNPressable,
      { accessibilityRole: 'button', accessibilityLabel: label, onPress: () => onSelect(options[0].value) },
      ReactModule.createElement(RNText, null, label),
    ),
    DatePicker: () => null,
    Field: ({ label, value, onChangeText }: {
      label: string;
      value: string;
      onChangeText: (value: string) => void;
    }) => ReactModule.createElement(RNTextInput, {
      accessibilityLabel: label,
      value,
      onChangeText,
    }),
  };
});

jest.setTimeout(20000);

const configuredMetals = [
  {
    name: 'Gold',
    status: 'Active',
    purity_options: '[{"purity":"916","price":"6400"},{"purity":"750","price":"5200"}]',
  },
  { name: 'Silver', status: 'Active', purity_options: [{ purity: '925', price: '85' }] },
  { name: 'Platinum', status: 'Active', purity: '950' },
  { name: 'Inactive metal', status: 'Inactive', purity_options: [{ purity: '999' }] },
];

function rateBatch() {
  return {
    id: 17,
    batch_id: 'batch-17',
    version: 1,
    status: 'Draft' as const,
    rate_date: '2026-03-10',
    effective_from: '2026-03-10T12:00:00.000Z',
    making_charge_type: 'Percentage',
    making_charge_value: 0,
    wastage_percentage: 0,
    rates: [{
      metal_type: 'Gold',
      purity: '916',
      rate_per_gram: 6400,
      rate_per_unit: 6400,
      rate_unit: 'gram',
    }],
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation(async (path: string) => {
    if (path === '/gold-rates/current') return { data: null };
    if (path === '/gold-rates/history') return { data: { batches: [], history: [] } };
    if (path === '/metals/manage') return { data: configuredMetals };
    throw new Error(`Unexpected GET ${path}`);
  });
});

test('builds rate inputs from active configured purities and submits only entered rates in backend shape', async () => {
  mockPost.mockImplementation(async (path: string) => {
    if (path === '/gold-rates') return { data: rateBatch() };
    if (path === '/gold-rates/17/activate') {
      return { data: { ...rateBatch(), price_recalculation: { updated: 1 } } };
    }
    throw new Error(`Unexpected POST ${path}`);
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(<DailyGoldRate onBack={jest.fn()} />);
    await Promise.resolve();
  });

  act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Create new rate set' }).props.onPress();
  });

  const inputs = renderer.root.findAllByType(TextInput);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Gold 916 (₹ / g)')).toBe(true);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Gold 750 (₹ / g)')).toBe(true);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Silver 925 (₹ / g)')).toBe(true);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Platinum 950 (₹ / g)')).toBe(true);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Gold 999 (₹ / g)')).toBe(false);
  expect(inputs.some(input => input.props.accessibilityLabel === 'Inactive metal 999 (₹ / g)')).toBe(false);

  act(() => {
    inputs.find(input => input.props.accessibilityLabel === 'Gold 916 (₹ / g)')?.props.onChangeText('6450');
    inputs.find(input => input.props.accessibilityLabel === 'Gold 750 (₹ / g)')?.props.onChangeText('');
    inputs.find(input => input.props.accessibilityLabel === 'Silver 925 (₹ / g)')?.props.onChangeText('');
    renderer.root.findByProps({ accessibilityLabel: 'Reason for change' }).props.onPress();
  });

  await act(async () => {
    renderer.root.findByProps({ testID: 'daily-rate-save-activate' }).props.onPress();
  });
  expect(mockShowAlert).toHaveBeenLastCalledWith(
    'Invalid making charge',
    expect.any(String),
    { variant: 'warning' },
  );
  expect(mockPost).not.toHaveBeenCalled();

  act(() => {
    renderer.root.findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === 'Default Making Charge (%)')?.props.onChangeText('0');
    renderer.root.findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === 'Wastage Percentage')?.props.onChangeText('0');
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'daily-rate-save-activate' }).props.onPress();
  });
  const confirmation = mockShowAlert.mock.calls[mockShowAlert.mock.calls.length - 1][2];
  await act(async () => {
    await confirmation.buttons[1].onPress();
    await Promise.resolve();
  });

  expect(mockPost).toHaveBeenCalledWith('/gold-rates', expect.objectContaining({
    rates: [{
      metal_type: 'Gold',
      purity: '916',
      rate_unit: 'gram',
      rate_per_unit: 6450,
    }],
  }));
  expect(mockPost).toHaveBeenCalledWith('/gold-rates/17/activate', {
    reason: 'Daily market price update',
  });
  expect(mockShowAlert).toHaveBeenCalledWith(
    'Rates activated',
    expect.any(String),
    { variant: 'success' },
  );
});
