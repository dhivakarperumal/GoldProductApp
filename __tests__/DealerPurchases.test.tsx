import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import DealerPurchases from '../src/Admin/More/DealerPurchases';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('../src/utils/shareCsv', () => ({
  shareCsvFile: jest.fn(),
}));

jest.mock('../src/Admin/Components/DashboardMetricGrid', () => ({
  __esModule: true,
  default: () => null,
}));

test('opens date filters in a bottom sheet and always displays purchase cards', async () => {
  mockGet.mockImplementation((path: string) => {
    if (path === '/dealers/summary') return Promise.resolve({ data: {} });
    if (path === '/dealers') {
      return Promise.resolve({ data: { dealers: [] } });
    }
    return Promise.resolve({
      data: {
        purchases: [{
          id: 5,
          dealer_id: 2,
          dealer_name: 'Dealer',
          document_number: 'PUR-005',
          document_type: 'invoice',
          document_date: '2026-11-30',
          due_date: '2026-12-30',
          total: 2500,
          paid_amount: 0,
          outstanding: 2500,
        }],
      },
    });
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <DealerPurchases onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(
    renderer.root.findByProps({ testID: 'dealer-purchase-card-5' }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({
      accessibilityLabel: 'Show purchases as a list',
    }),
  ).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({
      accessibilityLabel: 'Show purchases as cards',
    }),
  ).toHaveLength(0);

  act(() => {
    renderer.root
      .findByProps({ testID: 'dealer-purchases-filter-button' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'filter-bottom-sheet' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'From' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'To' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Apply filters' }),
  ).toBeDefined();

  act(() => renderer.unmount());
}, 15000);
