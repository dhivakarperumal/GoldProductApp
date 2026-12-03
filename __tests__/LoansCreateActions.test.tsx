import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import Loans from '../src/Admin/Loans/Loans';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('../src/Admin/Loans/OverdueLoans', () => () => null);
jest.mock('../src/Admin/Loans/LoanRenewal', () => () => null);
jest.mock('../src/Admin/Loans/GoldRelease', () => () => null);
jest.mock('../src/Admin/Loans/LoanStatCard', () => () => null);
jest.mock('../src/Admin/Loans/LoanListFilters', () => () => null);
jest.mock('../src/Admin/Loans/loanActions', () => ({
  printLoanAgreement: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({ data: [] });
});

test('keeps the create FAB available on every Loans tab', async () => {
  const onCreateLoan = jest.fn();
  const onCreateCustomer = jest.fn();
  const onOpenStickerPrint = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <Loans
          onCreateLoan={onCreateLoan}
          onCreateCustomer={onCreateCustomer}
          onOpenStickerPrint={onOpenStickerPrint}
          onViewLoan={jest.fn()}
          onEditLoan={jest.fn()}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  const tabs = ['all', 'overdue', 'renewal', 'goldRelease'].map(section =>
    renderer.root.findByProps({ testID: `loans-tab-${section}` }),
  );
  for (const tab of tabs) {
    await act(async () => {
      tab.props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'loans-create-fab' })).toBeDefined();
  }

  await act(async () => {
    renderer.root.findByProps({ testID: 'loans-create-fab' }).props.onPress();
  });
  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Create a loan' }).props.onPress();
  });
  expect(onCreateLoan).toHaveBeenCalledTimes(1);

  await act(async () => {
    renderer.root.findByProps({ testID: 'loans-create-fab' }).props.onPress();
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Create a customer' })
      .props.onPress();
  });
  expect(onCreateCustomer).toHaveBeenCalledTimes(1);

  await act(async () => {
    renderer.root.findByProps({ testID: 'loans-create-fab' }).props.onPress();
  });
  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Open loan sticker print' })
      .props.onPress();
  });
  expect(onOpenStickerPrint).toHaveBeenCalledTimes(1);
});
