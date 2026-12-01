import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import CreateLoan from '../src/Admin/Loans/CreateLoan';
import { formatDisplayDate } from '../src/Admin/Loans/FormControls';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockGet = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

test('formats Maturity Date in the same DD Month YYYY format as Loan Date', async () => {
  mockGet.mockImplementation((path: string) => {
    if (path === '/customers' || path === '/loans/interest-types') {
      return Promise.resolve({ data: [] });
    }
    if (path === '/gold-rates/current') {
      return Promise.resolve({ data: { rates: [] } });
    }
    if (path === '/funds/summary') {
      return Promise.resolve({ data: { current_balance: 0 } });
    }
    if (path === '/loans/7') {
      return Promise.resolve({
        data: {
          id: 7,
          customer_id: 1,
          loan_date: '2026-12-01',
          maturity_date: '2027-11-01',
        },
      });
    }
    return Promise.resolve({ data: null });
  });

  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CreateLoan loanId={7} onBack={jest.fn()} onCreated={jest.fn()} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });
  await act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  const loanDateTrigger = renderer.root.findByProps({
    accessibilityLabel: 'Loan Date',
  });
  const loanDateText = loanDateTrigger.findByType(Text).props.children;
  const maturityDateInput = renderer.root.findByProps({
    accessibilityLabel: 'Maturity Date',
  });

  expect(formatDisplayDate('2026-12-01')).toBe('01 December 2026');
  expect(formatDisplayDate('2027-11-01')).toBe('01 November 2027');
  expect(loanDateText).toBe('01 December 2026');
  expect(maturityDateInput.props.value).toBe('01 November 2027');

  act(() => renderer.unmount());
});
