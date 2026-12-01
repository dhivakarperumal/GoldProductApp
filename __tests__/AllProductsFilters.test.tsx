import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AllProducts from '../src/Admin/Products/AllProducts';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('../src/Admin/Components/DashboardMetricGrid', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

test('shows a loading skeleton shaped like the All Products page', () => {
  mockGet.mockImplementation(() => new Promise(() => {}));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <AllProducts onNavigate={jest.fn()} />
      </CustomAlertProvider>,
    );
  });

  expect(
    renderer.root.findByProps({ testID: 'products-loading-skeleton' }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ testID: 'products-loading-metric' }).length,
  ).toBeGreaterThanOrEqual(4);
  expect(
    renderer.root.findByProps({ testID: 'products-loading-search' }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ testID: 'products-loading-card' }).length,
  ).toBeGreaterThanOrEqual(3);
  expect(
    renderer.root.findByProps({ testID: 'products-loading-pagination' }),
  ).toBeDefined();
  act(() => renderer.unmount());
});

test(
  'opens product filters from search and applies selected filter chips',
  async () => {
    mockGet.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/categories/manage'
          ? { data: [{ catId: 'rings', name: 'Rings' }] }
          : {
              data: {
                products: [{ id: 1, name: 'Gold Ring', category: 'Rings' }],
                pagination: { totalPages: 1, total: 1 },
                stats: { total: 1 },
                filters: { purities: ['22K'] },
              },
            },
      ),
    );
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    act(() => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <AllProducts onNavigate={jest.fn()} />
        </CustomAlertProvider>,
      );
    });
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 300));
    });

    act(() => {
      renderer.root
        .findByProps({ testID: 'products-filter-button' })
        .props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'product-filters-sheet' }),
    ).toBeDefined();
    expect(
      renderer.root.findByProps({ testID: 'products-filter-header' }).props
        .className,
    ).toContain('bg-[#07564B]');
    expect(
      renderer.root.findByProps({ testID: 'products-filter-actions' }).props
        .className,
    ).toContain('bg-white');
    expect(
      renderer.root.findByProps({ testID: 'products-filter-actions' }).props
        .style,
    ).toEqual({ paddingBottom: 24 });

    act(() => {
      renderer.root
        .findByProps({ testID: 'product-filter-option-stock-in-stock' })
        .props.onPress();
    });
    act(() => {
      renderer.root
        .findByProps({ testID: 'products-apply-filters' })
        .props.onPress();
    });
    expect(
      renderer.root.findByProps({
        testID: 'products-filter-button',
      }).props.accessibilityLabel,
    ).toBe('Open product filters, 1 active');
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 300));
    });
    expect(mockGet).toHaveBeenLastCalledWith('/products/mine', {
      params: expect.objectContaining({ stockStatus: 'in-stock' }),
    });
  },
  15000,
);
