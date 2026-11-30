const mockGeneratePDF = jest.fn();
const mockExists = jest.fn();
const mockPrint = jest.fn();

jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: (...args: unknown[]) => mockGeneratePDF(...args),
}));

jest.mock('react-native-blob-util', () => ({
  fs: { exists: (...args: unknown[]) => mockExists(...args) },
}));

jest.mock('react-native-print', () => ({
  __esModule: true,
  default: { print: (...args: unknown[]) => mockPrint(...args) },
}));

jest.mock('../src/api', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

import { printLoanAgreement } from '../src/Admin/Loans/loanActions';

beforeEach(() => {
  jest.clearAllMocks();
  mockGeneratePDF.mockResolvedValue({
    filePath: '/documents/loan-agreement-GL-001.pdf',
  });
  mockExists.mockResolvedValue(true);
  mockPrint.mockResolvedValue(undefined);
});

test('opens the native print preview for the loan agreement', async () => {
  const filePath = await printLoanAgreement({
    id: 1,
    loan_number: 'GL-001',
    customer_name: 'Customer',
  });

  expect(filePath).toBe('/documents/loan-agreement-GL-001.pdf');
  expect(mockPrint).toHaveBeenCalledWith({
    filePath,
    jobName: 'GL-001',
  });
});
