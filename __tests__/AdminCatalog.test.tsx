import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import { generatePDF } from 'react-native-html-to-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import { CustomAlertProvider } from '../src/Components/CustomAlert';
import Catalog from '../src/Admin/More/Catalog';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
  API_BASE_URL: 'http://192.168.1.3:5000/api',
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');

  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, null, children),
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: jest.fn(),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    media: { copyToMediaStore: jest.fn() },
  },
}));

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: { open: jest.fn() },
}));

beforeEach(() => {
  mockGet.mockReset().mockImplementation((path: unknown, config?: {
    params?: { page?: number };
  }) => {
    if (path === '/receipt-settings') {
      return Promise.resolve({
        data: { shopName: 'Test Golds', logoUrl: '/images/logo.png' },
      });
    }
    const page = config?.params?.page || 1;
    return Promise.resolve({
      data: {
        products:
          page === 1
            ? [
                {
                  id: 1,
                  name: 'Gold Necklace',
                  product_code: 'GN-001',
                  category: 'Necklaces',
                  status: 'Active',
                  total_stock: 3,
                  description: 'Traditional necklace',
                  mrp: 50000,
                  offer_price: 45000,
                  metal_type: 'Gold',
                  purity: '22K',
                },
                {
                  id: 2,
                  name: 'Silver Ring',
                  product_code: 'SR-002',
                  category: 'Rings',
                  status: 'Active',
                  total_stock: 1,
                },
              ]
            : [],
        pagination: { totalPages: 1 },
        stats: { total: 20, lowStock: 2, outOfStock: 3 },
        filters: {
          categories: ['Necklaces', 'Rings'],
          purities: ['22K', '24K'],
        },
      },
    });
  });
});

test('renders a separate web-style product catalog with category filtering', async () => {
  jest.mocked(generatePDF).mockReset();
  jest.mocked(Share.open).mockReset();
  jest.mocked(ReactNativeBlobUtil.media.copyToMediaStore).mockReset();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <Catalog onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 300));
  });

  expect(
    renderer.root.findAllByProps({ children: 'Product Catalog' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findByProps({ testID: 'catalog-product-card-1' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'catalog-product-card-2' }),
  ).toBeDefined();
  expect(mockGet).toHaveBeenCalledWith(
    '/products/mine',
    expect.objectContaining({
      params: expect.objectContaining({
        page: 1,
        limit: 100,
        status: 'All',
        sortBy: 'created_at',
        sortOrder: 'desc',
      }),
    }),
  );
  expect(
    renderer.root.findAllByProps({ children: 'Total Products' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findByProps({ testID: 'catalog-download-pdf' }).props.disabled,
  ).toBe(false);

  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Search catalog products' })
      .props.onChangeText('Gold Necklace');
  });
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 300));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/products/mine',
    expect.objectContaining({
      params: expect.objectContaining({ search: 'Gold Necklace' }),
    }),
  );

  jest.mocked(generatePDF).mockResolvedValue({
    filePath: '/data/user/0/app/cache/catalog.pdf',
  });
  jest.mocked(Share.open).mockResolvedValue({
    success: true,
    message: 'Shared',
  });
  jest.mocked(ReactNativeBlobUtil.media.copyToMediaStore).mockResolvedValue(
    'content://downloads/catalog.pdf',
  );
  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'catalog-download-pdf' })
      .props.onPress();
  });
  expect(generatePDF).toHaveBeenCalledWith(
    expect.objectContaining({ html: expect.stringContaining('Gold Necklace') }),
  );
  const pdfHtml = String(jest.mocked(generatePDF).mock.calls[0][0].html);
  expect(pdfHtml.match(/<article class="product-page">/g)).toHaveLength(2);
  expect(pdfHtml.match(/<header class="brand-header">/g)).toHaveLength(2);
  expect(pdfHtml).toContain('class="brand-logo"');
  expect(pdfHtml).toContain('http://192.168.1.3:5000/images/logo.png');
  expect(pdfHtml).toContain('page-break-after:always');
  expect(generatePDF).toHaveBeenCalledWith(
    expect.objectContaining({ width: 595, height: 842 }),
  );
  expect(generatePDF).not.toHaveBeenCalledWith(
    expect.objectContaining({ directory: expect.anything() }),
  );
  if (Platform.OS === 'android') {
    expect(ReactNativeBlobUtil.media.copyToMediaStore).toHaveBeenCalledWith(
      expect.objectContaining({ name: expect.stringMatching(/\.pdf$/) }),
      'Download',
      '/data/user/0/app/cache/catalog.pdf',
    );
    expect(Share.open).not.toHaveBeenCalled();
  } else {
    expect(Share.open).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'file:///data/user/0/app/cache/catalog.pdf',
        saveToFiles: true,
      }),
    );
  }
  jest.mocked(Share.open).mockClear();

  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'catalog-share-pdf' })
      .props.onPress();
  });
  expect(Share.open).toHaveBeenCalledWith(
    expect.objectContaining({
      url: 'file:///data/user/0/app/cache/catalog.pdf',
      type: 'application/pdf',
    }),
  );

  act(() => {
    renderer.root
      .findByProps({ testID: 'catalog-filter-button' })
      .props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'filter-bottom-sheet' })).toBeDefined();
  act(() => {
    renderer.root
      .findByProps({ testID: 'filter-chip-Rings' })
      .props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Apply filters' })
      .props.onPress();
  });
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 300));
  });
  expect(mockGet).toHaveBeenLastCalledWith(
    '/products/mine',
    expect.objectContaining({
      params: expect.objectContaining({
        category: 'Rings',
        search: 'Gold Necklace',
        sortBy: 'created_at',
        sortOrder: 'desc',
      }),
    }),
  );
  act(() => renderer.unmount());
});
