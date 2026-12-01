import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import CustomerViewProducts from '../src/Admin/More/CustomerViewProducts';
import CustomerViewProductDetail from '../src/Admin/More/CustomerViewProductDetail';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

test('shows the customer catalog skeleton while products load', () => {
  mockGet.mockImplementation(() => new Promise(() => {}));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomerViewProducts
        onBack={jest.fn()}
        onProductPress={jest.fn()}
      />,
    );
  });

  expect(
    renderer.root.findByProps({
      testID: 'customer-products-loading-skeleton',
    }),
  ).toBeDefined();
  for (let index = 0; index < 4; index += 1) {
    expect(
      renderer.root.findByProps({
        testID: `customer-products-loading-card-${index}`,
      }),
    ).toBeDefined();
  }
  expect(
    renderer.root.findByProps({
      testID: 'customer-products-loading-search',
    }),
  ).toBeDefined();
  act(() => renderer.unmount());
});

test('shows ten catalog products per page', async () => {
  mockGet.mockResolvedValue({
    data: {
      products: Array.from({ length: 11 }, (_, index) => ({
        id: index + 1,
        name: `Product ${index + 1}`,
        total_stock: 1,
      })),
      pagination: { totalPages: 1 },
    },
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomerViewProducts
        onBack={jest.fn()}
        onProductPress={jest.fn()}
      />,
    );
  });

  const visibleProductIds = () =>
    Array.from({ length: 11 }, (_, index) => index + 1).filter(
      id =>
        renderer.root.findAllByProps({
          testID: `customer-product-card-${id}`,
        }).length > 0,
    );
  expect(visibleProductIds()).toHaveLength(10);

  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Next products page' })
      .props.onPress();
  });
  expect(visibleProductIds()).toHaveLength(1);
  expect(
    renderer.root.findAllByType(Text).some(text => {
      const children = text.props.children;
      const value = Array.isArray(children) ? children.join('') : String(children);
      return value.includes('Page 2 of 2');
    }),
  ).toBe(true);
  act(() => renderer.unmount());
});

test('loads the catalog and opens the selected product detail', async () => {
  mockGet.mockResolvedValue({
    data: {
      products: [
        {
          id: 7,
          name: 'Gold Necklace',
          product_code: 'GN-007',
          category: 'Necklaces',
          metal_type: 'Gold',
          total_stock: 2,
          mrp: 50000,
          offer_price: 45000,
          discount: 4992,
        },
      ],
      pagination: { totalPages: 1 },
    },
  });
  const onProductPress = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomerViewProducts onBack={jest.fn()} onProductPress={onProductPress} />,
    );
  });

  expect(mockGet).toHaveBeenCalledWith('/products/mine', {
    params: { page: 1, limit: 100, status: 'All' },
  });
  const searchInput = renderer.root.findByProps({
    accessibilityLabel: 'Search name or product code',
  });
  expect(searchInput?.props.placeholder).toBe('Search name or product code');
  const card = renderer.root.findByProps({
    testID: 'customer-product-card-7',
  });
  const productTitle = card
    .findAllByType(Text)
    .find(text => text.props.children === 'Gold Necklace');
  expect(productTitle?.props.numberOfLines).toBe(1);
  expect(
    renderer.root.findByProps({ testID: 'customer-product-details-7' }).props
      .style.height,
  ).toBe(76);
  const cardText = renderer.root
    .findAllByType(Text)
    .map(text => text.props.children)
    .map(children => (Array.isArray(children) ? children.join('') : children))
    .filter((value): value is string => typeof value === 'string');
  expect(cardText).not.toContain('1 product found');
  expect(cardText).toContain('Save 10%');
  expect(cardText).not.toContain('10% OFF');
  expect(cardText.indexOf('Save 10%')).toBeLessThan(
    cardText.indexOf('₹45,000'),
  );
  expect(card.props.className).toContain('self-start');
  act(() => card.props.onPress());
  expect(onProductPress).toHaveBeenCalledWith(7);
  expect(
    renderer.root.findAllByProps({
      testID: 'customer-products-sort-price-low',
    }),
  ).toHaveLength(0);
  act(() => {
    renderer.root
      .findByProps({ testID: 'customer-products-filter-button' })
      .props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'filter-sheet-header' })).toBeDefined();
  expect(
    renderer.root.findAllByProps({ children: 'Price: low to high' }).length,
  ).toBeGreaterThan(0);
  act(() => renderer.unmount());
});

test('shows the customer product detail skeleton while details load', () => {
  mockGet.mockImplementation(() => new Promise(() => {}));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomerViewProductDetail productId={7} onBack={jest.fn()} />,
    );
  });

  expect(
    renderer.root.findByProps({
      testID: 'customer-product-detail-loading-skeleton',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({
      testID: 'customer-product-detail-loading-content',
    }),
  ).toBeDefined();
  act(() => renderer.unmount());
});

test('loads a catalog product detail by id and provides a back action', async () => {
  mockGet.mockResolvedValue({
    data: {
      id: 7,
      name: 'Gold Necklace',
      product_code: 'GN-007',
      category: 'Necklaces',
      metal_type: 'Gold',
      purity: '22K',
      gross_weight: 12.5,
      total_stock: 2,
      mrp: 50000,
      offer_price: 45000,
      description: 'Handcrafted gold necklace.',
    },
  });
  const onBack = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomerViewProductDetail productId={7} onBack={onBack} />,
    );
  });

  expect(mockGet).toHaveBeenCalledWith('/products/mine/7', {
    signal: expect.anything(),
  });
  expect(renderer.root.findAllByProps({ children: 'Gold Necklace' }).length)
    .toBeGreaterThan(0);
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Back to customer view products' })
      .props.onPress();
  });
  expect(onBack).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});
