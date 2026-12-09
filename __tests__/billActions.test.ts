const mockGet = jest.fn();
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
  default: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  printBillReceipt,
  printTakeOrderReceipt,
} from '../src/Admin/Orders/billActions';

const bill = {
  id: 8,
  invoice_no: 'INV-008',
  customers: [{
    name: 'A & B Jewellers',
    phone: '9876543210',
    email: '',
    address: 'Main Street',
  }],
  products: [{
    product_name: 'Gold Necklace',
    product_name_tamil: 'Gold necklace local name',
    category: 'Necklace',
    purity: '22K / 916',
    gross_weight: 5,
    net_gold_weight: 4.5,
    making_charge_type: 'Percentage' as const,
    making_charge: 10,
    wastage_amount: 1000,
    rate_per_gram: 12500,
    rate_unit: 'gram',
    quantity: 2,
    price: 25000,
    total_price: 50000,
  }],
  exchanges: [{
    product_name: 'Gold exchange item',
    category: 'Gold Jewellery',
    metal_type: 'Gold',
    purity: '916',
    weight: 5,
    wastage_weight: 0.5,
    rate_per_unit: 9000,
  }],
  payment_type: 'EXCHANGE_GOLD',
  payment_method: 'Cash',
  sub_total: 50000,
  discount_amount: 1000,
  gst_amount: 765,
  gst_rate: 9,
  tax_mode: 'Tax Exclusive',
  total_amount: 9265,
  paid_amount: 1000,
  balance_due: 8265,
  created_at: '2026-11-27T09:00:00.000Z',
};

const takeOrder = {
  order_no: 'TO-009',
  order_status: 'Ready',
  payment_status: 'PARTIAL',
  customer: {
    name: 'A & B Jewellers',
    phone: '9876543210',
    email: '',
    address: 'Main Street',
    city: 'Tirupattur',
    district: 'Vellore',
    state: 'Tamil Nadu',
    pincode: '635601',
  },
  items: [{
    product_name: 'Gold Necklace',
    category: 'Necklace',
    purity: '22K / 916',
    variant_color: 'Yellow',
    variant_size: 'M',
    quantity: 2,
    price: 25000,
    total_price: 50000,
    net_gold_weight: 20,
  }],
  sub_total: 50000,
  gst_included: false,
  gst_rate: 3,
  gst_amount: 1500,
  discount_type: 'Fixed',
  discount_value: 1000,
  discount_amount: 1000,
  total_amount: 50500,
  advance_amount: 10000,
  balance_due: 40500,
  created_at: '2026-11-27T09:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({
    data: {
      shopName: 'Sri Golds',
      logoUrl: 'https://images.example.test/logo.png',
      address: 'Tirupattur',
      gstNumber: 'GST-123',
      phone: '04179-12345',
      email: 'shop@example.test',
      footerMessage: 'Thank you for shopping with us.',
    },
  });
  mockGeneratePDF.mockResolvedValue({ filePath: '/documents/bill-INV-008.pdf' });
  mockExists.mockResolvedValue(true);
  mockPrint.mockResolvedValue('bill-INV-008');
});

test('creates a receipt PDF with invoice, exchange, totals, and shop settings', async () => {
  const filePath = await printBillReceipt(bill);

  expect(filePath).toBe('/documents/bill-INV-008.pdf');
  expect(mockGet).toHaveBeenCalledWith('/receipt-settings');
  const generated = mockGeneratePDF.mock.calls[0][0] as {
    html: string;
    fileName: string;
  };
  expect(generated.fileName).toBe('bill-INV-008');
  expect(generated.html).toContain('Sri Golds');
  expect(generated.html).toContain('src="https://images.example.test/logo.png"');
  expect(generated.html).toContain('Tirupattur');
  expect(generated.html).toContain('<strong>GSTIN:</strong> GST-123');
  expect(generated.html).toContain('Cell:</strong> 04179-12345');
  expect(generated.html).toContain('Thank you for shopping with us.');
  expect(generated.html).toContain('A &amp; B Jewellers');
  expect(generated.html).toContain('Gold Jewellery · Gold 916');
  expect(generated.html).toContain('class="invoice"');
  expect(generated.html).toContain('class="watermark"');
  expect(generated.html).toContain('INVOICE</div>');
  expect(generated.html).toContain('PARTY DETAILS');
  expect(generated.html).toContain('S.No.');
  expect(generated.html).toContain('Payment Method</span><strong>Cash</strong>');
  expect(generated.html).toContain('−₹40,500.00');
  expect(generated.html).toContain('Balance Due');
  expect(generated.html).toContain('BALANCE DUE');
  expect(mockPrint).toHaveBeenCalledWith({
    filePath: '/documents/bill-INV-008.pdf',
    jobName: 'INV-008',
  });
});

test('reports when the generated receipt PDF is missing', async () => {
  mockExists.mockResolvedValue(false);

  await expect(printBillReceipt(bill)).rejects.toThrow(
    'The bill PDF could not be generated.',
  );
  expect(mockPrint).not.toHaveBeenCalled();
});

test('marks a fully paid invoice with the web receipt paid stamp', async () => {
  await printBillReceipt({ ...bill, balance_due: 0 });

  const generated = mockGeneratePDF.mock.calls[0][0] as { html: string };
  expect(generated.html).toContain('<div class="stamp paid">');
  expect(generated.html).toContain('PAID IN FULL');
  expect(generated.html).not.toContain('BALANCE DUE');
});

test('uses an uploaded data URI logo from receipt settings', async () => {
  mockGet.mockResolvedValueOnce({
    data: {
      shopName: 'Sri Golds',
      logoUrl: 'data:image/png;base64,c2FtcGxl',
      address: 'Tirupattur',
      gstNumber: 'GST-123',
      phone: '04179-12345',
      email: 'shop@example.test',
      footerMessage: 'Thank you for shopping with us.',
    },
  });

  await printBillReceipt(bill);

  const generated = mockGeneratePDF.mock.calls[0][0] as { html: string };
  expect(generated.html).toContain('src="data:image/png;base64,c2FtcGxl"');
});

test('creates a take-order PDF with customer, items, status, and payment details', async () => {
  mockGeneratePDF.mockResolvedValueOnce({
    filePath: '/documents/take-order-TO-009.pdf',
  });
  const filePath = await printTakeOrderReceipt(takeOrder);

  expect(filePath).toBe('/documents/take-order-TO-009.pdf');
  expect(mockGet).toHaveBeenCalledWith('/receipt-settings');
  const generated = mockGeneratePDF.mock.calls[0][0] as {
    html: string;
    fileName: string;
  };
  expect(generated.fileName).toBe('take-order-TO-009');
  expect(generated.html).toContain('Take Order');
  expect(generated.html).toContain('Sri Golds');
  expect(generated.html).toContain('GSTIN: GST-123');
  expect(generated.html).toContain('04179-12345 · shop@example.test');
  expect(generated.html).toContain('Thank you for shopping with us.');
  expect(generated.html).toContain('A &amp; B Jewellers');
  expect(generated.html).toContain('Yellow · M · 20 g');
  expect(generated.html).toContain('Status: Ready');
  expect(generated.html).toContain('Balance due');
  expect(mockPrint).toHaveBeenCalledWith({
    filePath: '/documents/take-order-TO-009.pdf',
    jobName: 'TO-009',
  });
});
