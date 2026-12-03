import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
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
  mockGet.mockReset().mockResolvedValue({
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
  });
});

test('selects loans and previews matching identification sticker details', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <LoanStickerPrint onBack={jest.fn()} />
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
  const cardText = card.findAllByType(Text).map(text => text.props.children);
  expect(cardText).toEqual(
    expect.arrayContaining([
      ['Loan No: ', 'LN-021'],
      ['Name: ', 'Anitha'],
    ]),
  );
  expect(
    renderer.root.findByProps({ testID: 'sticker-print-selected' }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'sticker-download-pdf' }),
  ).toBeDefined();
});
