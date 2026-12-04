import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { fs } from 'react-native-blob-util';
import { generatePDF } from 'react-native-html-to-pdf';
import Share from 'react-native-share';
import LoanStickerPrint from '../src/Admin/Loans/LoanStickerPrint';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-blob-util', () => ({
  fs: { exists: jest.fn() },
}));
jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: jest.fn(),
}));
jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: jest.fn() },
}));
jest.mock('react-native-share', () => ({
  __esModule: true,
  default: { open: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

beforeEach(() => {
  mockGet.mockReset().mockImplementation((path: string) =>
    Promise.resolve(
      path === '/loans'
        ? {
            data: [
              {
                id: 21,
                customer_id: 7,
                loan_number: 'LN-021',
                customer_name: 'Anitha',
                customer_mobile: '9876543210',
                principal_amount: 25000,
                loan_date: '2026-01-05',
                maturity_date: '2026-07-05',
              },
            ],
          }
        : {
            data: {
              rows: [{ id: 21, shop_name: 'Sri Gold Shop' }],
              pagination: { totalPages: 1 },
            },
          },
    ),
  );
});

test('selects loans and previews matching identification sticker details', async () => {
  const onBack = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <LoanStickerPrint onBack={onBack} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledWith('/loans');
  await act(async () => {
    renderer.root.findByProps({ testID: 'sticker-mode-all' }).props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'sticker-loan-21' }).props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ testID: 'sticker-preview' }).props.onPress();
  });

  const card = renderer.root.findByProps({
    testID: 'sticker-preview-card-21',
  });
  expect(mockGet).toHaveBeenCalledWith('/loans');
  expect(mockGet).toHaveBeenCalledWith('/reports', {
    params: { type: 'all', page: 1, pageSize: 100 },
  });
  const shopLine = card.findByProps({ testID: 'sticker-preview-shop-21' });
  expect(shopLine.props.children).toContain('Sri Gold Shop');
  expect(shopLine.props.className).not.toContain('font-bold');
  expect(
    shopLine.findAllByType(Text).some(
      text =>
        text.props.children === 'Shop Name:' &&
        text.props.className === 'font-bold',
    ),
  ).toBe(true);
  const loanLine = card.findByProps({ testID: 'sticker-preview-loan-21' });
  expect(loanLine.props.children).toContain('LN-021');
  expect(loanLine.props.className).not.toContain('font-bold');
  expect(
    renderer.root.findByProps({ testID: 'sticker-print-selected' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'sticker-download-pdf' }),
  ).toBeDefined();

  jest.mocked(fs.exists).mockResolvedValue(true);
  jest.mocked(generatePDF).mockResolvedValue({
    filePath: '/data/user/0/com.goldproductsapp/cache/loan-stickers.pdf',
  });
  jest.mocked(Share.open).mockResolvedValue({ success: true, message: 'OK' });
  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'sticker-download-pdf' })
      .props.onPress();
  });

  expect(generatePDF).toHaveBeenCalledWith(
    expect.objectContaining({
      fileName: 'loan-identification-stickers',
      shouldPrintBackgrounds: true,
    }),
  );
  expect(jest.mocked(generatePDF).mock.calls[0][0]).not.toHaveProperty(
    'directory',
  );
  expect(Share.open).toHaveBeenCalledWith(
    expect.objectContaining({
      url: 'file:///data/user/0/com.goldproductsapp/cache/loan-stickers.pdf',
      type: 'application/pdf',
    }),
  );
  const pdfHtml = jest.mocked(generatePDF).mock.calls[0][0].html;
  expect(pdfHtml).toContain('<strong>Shop Name:</strong> Sri Gold Shop');
  expect(pdfHtml).toContain('<strong>Loan No:</strong> LN-021');
  expect(pdfHtml).not.toContain('<strong>Shop Name:</strong> <strong>');

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Back to selection' })
      .props.onPress();
  });
  expect(
    renderer.root.findByProps({ testID: 'sticker-preview' }),
  ).toBeDefined();
  expect(onBack).not.toHaveBeenCalled();

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Back to loans' })
      .props.onPress();
  });
  expect(onBack).toHaveBeenCalledTimes(1);
});
