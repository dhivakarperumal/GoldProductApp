import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ScrollView, Text } from 'react-native';
import { Download, Upload } from 'lucide-react-native';
import { CustomAlertProvider } from '../src/Components/CustomAlert';
import Products from '../src/Admin/Products/Products';
import ProductNames from '../src/Admin/Products/ProductNames';
import { createProductNamesWorkbookBase64 } from '../src/Admin/Products/productNamesSpreadsheet';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();
const mockPick = jest.fn();
const mockKeepLocalCopy = jest.fn();
const mockReadFile = jest.fn();
const mockStat = jest.fn();
const mockSaveDocuments = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
  API_BASE_URL: 'https://example.test/api',
}));

jest.mock('@react-native-documents/picker', () => ({
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: (error: unknown) =>
    typeof error === 'object' &&
    error !== null &&
    'code' in error,
  keepLocalCopy: (...args: unknown[]) => mockKeepLocalCopy(...args),
  pick: (...args: unknown[]) => mockPick(...args),
  saveDocuments: (...args: unknown[]) => mockSaveDocuments(...args),
  types: { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { CacheDir: '/cache' },
      readFile: (...args: unknown[]) => mockReadFile(...args),
      stat: (...args: unknown[]) => mockStat(...args),
      writeFile: jest.fn(),
    },
  },
}));

jest.mock('../src/Admin/Products/AllProducts', () => ({
  __esModule: true,
  default: () => require('react').createElement(require('react-native').View),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({
    data: [
      {
        id: 1,
        name_english: 'Gold Necklace',
        name_tamil: 'தங்க நெக்லஸ்',
        status: 'Active',
      },
    ],
  });
  mockPost.mockReset();
  mockPut.mockReset();
  mockPick.mockReset();
  mockKeepLocalCopy.mockReset();
  mockReadFile.mockReset();
  mockStat.mockReset();
  mockStat.mockResolvedValue({ size: '100' });
  mockSaveDocuments.mockReset().mockResolvedValue([
    { uri: 'content://saved/product-names.xlsx', name: 'product-names.xlsx', error: null },
  ]);
});

test('opens Product Names from the products FAB menu', () => {
  const onNavigate = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<Products onNavigate={onNavigate} />);
  });

  act(() =>
    renderer.root
      .findByProps({ testID: 'products-actions-fab' })
      .props.onPress(),
  );
  const productNamesAction = renderer.root.findByProps({
    testID: 'products-action-productNames',
  });
  expect(productNamesAction.findAllByType(Text)[0].props.children).toBe(
    'Product Names',
  );
  act(() => productNamesAction.props.onPress());
  expect(onNavigate).toHaveBeenCalledWith('productNames');
});

test('shows a Product Names-shaped loading skeleton with top spacing', () => {
  mockGet.mockReturnValue(new Promise(() => {}));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });

  expect(
    renderer.root.findByProps({ testID: 'product-names-loading-skeleton' }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ testID: 'product-names-loading-metric' }).length,
  ).toBeGreaterThanOrEqual(4);
  expect(
    renderer.root.findByProps({ testID: 'product-names-loading-actions' }),
  ).toBeDefined();
  expect(
    renderer.root
      .findAllByType(ScrollView)
      .some(scroll => scroll.props.contentContainerClassName === 'px-4 pt-4'),
  ).toBe(true);
  act(() => renderer.unmount());
});

test('loads, adds, edits, and changes the status of product names', async () => {
  const onBack = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={onBack} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  expect(mockGet).toHaveBeenCalledWith('/product-names');
  expect(
    renderer.root
      .findByProps({ testID: 'product-names-import' })
      .findAllByType(Download),
  ).toHaveLength(1);
  expect(
    renderer.root
      .findByProps({ testID: 'product-names-export' })
      .findAllByType(Upload),
  ).toHaveLength(1);
  expect(
    renderer.root.findByProps({
      accessibilityLabel: 'Deactivate Gold Necklace',
    }),
  ).toBeDefined();

  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Open add product name form' })
      .props.onPress();
  });
  mockPost.mockResolvedValue({
    data: {
      id: 2,
      name_english: 'Gold Ring',
      name_tamil: 'தங்க மோதிரம்',
      status: 'Active',
    },
  });
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Product name in English' })
      .props.onChangeText('Gold Ring');
    renderer.root
      .findByProps({ accessibilityLabel: 'Product name in Tamil' })
      .props.onChangeText('தங்க மோதிரம்');
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Add product name' })
      .props.onPress();
  });
  expect(mockPost).toHaveBeenCalledWith('/product-names', {
    name_english: 'Gold Ring',
    name_tamil: 'தங்க மோதிரம்',
  });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Deactivate Gold Ring' }),
  ).toBeDefined();

  mockPut.mockResolvedValue({
    data: {
      id: 1,
      name_english: 'Gold Chain',
      name_tamil: 'தங்க நெக்லஸ்',
      status: 'Active',
    },
  });
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Edit Gold Necklace' })
      .props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Product name in English' })
      .props.onChangeText('Gold Chain');
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Save product name changes' })
      .props.onPress();
  });
  expect(mockPut).toHaveBeenCalledWith('/product-names/1', {
    name_english: 'Gold Chain',
    name_tamil: 'தங்க நெக்லஸ்',
    status: 'Active',
  });

  mockPut.mockResolvedValue({
    data: {
      id: 1,
      name_english: 'Gold Chain',
      name_tamil: 'தங்க நெக்லஸ்',
      status: 'Inactive',
    },
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Deactivate Gold Chain' })
      .props.onPress();
  });
  expect(mockPut).toHaveBeenLastCalledWith('/product-names/1', {
    name_english: 'Gold Chain',
    name_tamil: 'தங்க நெக்லஸ்',
    status: 'Inactive',
  });
  act(() => renderer.unmount());
});

test('imports XLSX names in batches and skips existing and repeated English names', async () => {
  const rows = [
    {
      name_english: 'Gold Necklace',
      name_tamil: 'ஏற்கனவே உள்ளது',
    },
    ...Array.from({ length: 11 }, (_, index) => ({
      name_english: `Imported ${index + 1}`,
      name_tamil: `பெயர் ${index + 1}`,
    })),
    {
      name_english: 'imported 1',
      name_tamil: 'மீண்டும்',
    },
  ];
  mockPick.mockResolvedValue([
    {
      uri: 'content://products.xlsx',
      name: 'products.xlsx',
      size: 100,
      hasRequestedType: true,
    },
  ]);
  mockKeepLocalCopy.mockResolvedValue([
    { status: 'success', localUri: 'file:///cache/products.xlsx' },
  ]);
  mockReadFile.mockResolvedValue(createProductNamesWorkbookBase64(rows));
  let nextId = 2;
  mockPost.mockImplementation(async (_url: string, payload: object) => ({
    data: { id: nextId++, ...payload, status: 'Active' },
  }));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'product-names-import' })
      .props.onPress();
  });

  expect(mockPick).toHaveBeenCalledWith(
    expect.objectContaining({
      type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      allowMultiSelection: false,
    }),
  );
  expect(mockReadFile).toHaveBeenCalledWith('/cache/products.xlsx', 'base64');
  expect(mockPost).toHaveBeenCalledTimes(11);
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Edit Imported 11' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({
      accessibilityLabel: 'Export product names to Excel',
    }),
  ).toBeDefined();
  act(() => renderer.unmount());
});

test('reports server duplicates and individual partial-import failures', async () => {
  mockPick.mockResolvedValue([
    {
      uri: 'content://products.xlsx',
      name: 'products.xlsx',
      size: 100,
      hasRequestedType: true,
    },
  ]);
  mockKeepLocalCopy.mockResolvedValue([
    { status: 'success', localUri: 'file:///cache/products.xlsx' },
  ]);
  mockReadFile.mockResolvedValue(
    createProductNamesWorkbookBase64([
      {
        name_english: 'Server duplicate',
        name_tamil: 'ஏற்கனவே உள்ளது',
      },
      {
        name_english: 'Rejected product',
        name_tamil: 'நிராகரிக்கப்பட்டது',
      },
    ]),
  );
  mockPost.mockImplementation(async (_url: string, payload: { name_english: string }) => {
    if (payload.name_english === 'Server duplicate') {
      throw Object.assign(new Error('Already exists'), {
        response: { status: 409 },
      });
    }
    throw new Error('Server rejected this name');
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'product-names-import' })
      .props.onPress();
  });

  const alertText = renderer.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(alertText).toContain('Import completed with errors');
  expect(alertText).toContain('1 duplicate(s) skipped');
  expect(alertText).toContain('Rejected product (Server rejected this name)');
  act(() => renderer.unmount());
});

test('saves both the product names export and template to a device location', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'product-names-export' })
      .props.onPress();
  });
  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'product-names-template' })
      .props.onPress();
  });

  expect(mockSaveDocuments).toHaveBeenNthCalledWith(1, {
    sourceUris: ['file:///cache/product-names.xlsx'],
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fileName: 'product-names.xlsx',
    copy: true,
  });
  expect(mockSaveDocuments).toHaveBeenNthCalledWith(2, {
    sourceUris: ['file:///cache/product-names-template.xlsx'],
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fileName: 'product-names-template.xlsx',
    copy: true,
  });
  act(() => renderer.unmount());
});

test('shows product names in pages of 20', async () => {
  mockGet.mockResolvedValue({
    data: Array.from({ length: 21 }, (_, index) => ({
      id: index + 1,
      name_english: `Product ${String(index + 1).padStart(2, '0')}`,
      name_tamil: `Name ${index + 1}`,
      status: 'Active',
    })),
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Page 1 of 2' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Edit Product 20' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({
      accessibilityLabel: '20 product names showing out of 21',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Edit Product 21' }),
  ).toHaveLength(0);

  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Next product names page' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Page 2 of 2' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Edit Product 21' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({
      accessibilityLabel: '1 product names showing out of 21',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Edit Product 20' }),
  ).toHaveLength(0);
  act(() => renderer.unmount());
});

test('shows dashboard-style stats and filters names by status', async () => {
  mockGet.mockResolvedValue({
    data: [
      {
        id: 1,
        name_english: 'Active Name',
        name_tamil: 'செயலில்',
        status: 'Active',
      },
      {
        id: 2,
        name_english: 'Inactive Name',
        name_tamil: 'செயலற்றது',
        status: 'Inactive',
      },
    ],
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <ProductNames onBack={jest.fn()} />
      </CustomAlertProvider>,
    );
  });
  await act(async () => {});

  expect(
    renderer.root.findAllByProps({ children: 'Total Names' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findAllByProps({ children: 'Active Names' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findAllByProps({ children: 'Inactive Names' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findAllByProps({ children: 'Matching Names' }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findAllByProps({ children: 'English and Tamil names' }),
  ).toHaveLength(0);

  act(() => {
    renderer.root
      .findByProps({ testID: 'product-names-filter-button' })
      .props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({ testID: 'filter-chip-Inactive' })
      .props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Apply filters' })
      .props.onPress();
  });

  expect(
    renderer.root.findByProps({
      accessibilityLabel: 'Activate Inactive Name',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findAllByProps({
      accessibilityLabel: 'Deactivate Active Name',
    }),
  ).toHaveLength(0);
  act(() => renderer.unmount());
});
