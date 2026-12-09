import { fs } from 'react-native-blob-util';
import { generatePDF } from 'react-native-html-to-pdf';
import RNPrint from 'react-native-print';
import api from '../../api';
import { mediaUrl } from '../Products/inventory';

type BillReceiptCustomer = {
  name: string;
  phone: string;
  email?: string;
  address?: string;
};

type BillReceiptProduct = {
  product_name: string;
  product_name_tamil?: string;
  category?: string;
  purity?: string;
  gross_weight?: number | string | null;
  net_gold_weight?: number | string | null;
  making_charge_type?: 'Percentage' | 'Fixed Amount';
  making_charge?: number | string | null;
  wastage_amount?: number | string | null;
  rate_per_gram?: number | string | null;
  rate_unit?: string;
  quantity: number;
  price: number | string;
  total_price?: number | string;
};

type BillReceiptExchange = {
  product_name: string;
  category: string;
  metal_type: string;
  purity: string;
  weight: string | number;
  wastage_weight: string | number;
  rate_per_unit: string | number;
  net_weight?: number | string;
  rate_unit?: string;
  credit_amount?: number | string;
};

type BillReceipt = {
  id: number | string;
  invoice_no: string;
  customers: BillReceiptCustomer[];
  products: BillReceiptProduct[];
  exchanges: BillReceiptExchange[];
  payment_type: string;
  payment_method?: string;
  sub_total: number | string;
  discount_amount: number | string;
  gst_amount: number | string;
  gst_rate: number | string;
  tax_mode: string;
  total_amount: number | string;
  paid_amount: number | string;
  balance_due: number | string;
  created_at?: string;
};

type TakeOrderReceipt = {
  order_no: string;
  order_status: string;
  payment_status: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
  };
  items: Array<{
    product_name: string;
    category?: string;
    purity?: string;
    variant_color?: string;
    variant_size?: string;
    quantity: number;
    price: number | string;
    total_price?: number | string;
    net_gold_weight?: number | string;
  }>;
  sub_total: number | string;
  gst_included: boolean;
  gst_rate: number | string;
  gst_amount: number | string;
  discount_type: string;
  discount_value: number | string;
  discount_amount: number | string;
  total_amount: number | string;
  advance_amount: number | string;
  balance_due: number | string;
  created_at?: string;
};

type ReceiptSettings = {
  shopName: string;
  logoUrl: string;
  address: string;
  gstNumber: string;
  phone: string;
  email: string;
  footerMessage: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function escapeHtml(value: unknown): string {
  const entities: Record<string, string> = {
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&#39;',
    '"': '&quot;',
  };
  return String(value ?? '').replace(/[<>&'"]/g, character => entities[character]);
}

function currency(value: number | string | null | undefined): string {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function date(value?: string): string {
  if (!value) return '—';
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function receiptLogoUrl(value: string): string | undefined {
      if (!value) return undefined;
      return value.startsWith('data:') || /^https?:\/\//i.test(value)
        ? value
        : mediaUrl(value);
}

function readReceiptSettings(value: unknown): ReceiptSettings {
  if (
    !isRecord(value) ||
    !['shopName', 'logoUrl', 'address', 'gstNumber', 'phone', 'email', 'footerMessage']
      .every(key => typeof value[key] === 'string')
  ) {
    throw new Error('Receipt settings are missing or invalid. Check Receipt Settings and try again.');
  }
  return value as ReceiptSettings;
}

function receiptHtml(bill: BillReceipt, settings: ReceiptSettings): string {
  const logo = receiptLogoUrl(settings.logoUrl);
  const lineItems = [
    ...bill.products.map(item => {
      const rateUnit = item.rate_unit || 'gram';
      const grossWeight = item.gross_weight == null || item.gross_weight === ''
        ? ''
        : `Gross ${formatWeight(item.gross_weight, rateUnit === 'carat' ? 'carat' : 'g')}`;
      const netWeight = item.net_gold_weight == null || item.net_gold_weight === ''
        ? ''
        : `Net ${formatWeight(item.net_gold_weight, rateUnit === 'carat' ? 'carat' : 'g')}`;
      const makingChargeValue = Number(item.making_charge);
      const makingCharge = item.making_charge == null || item.making_charge === '' ||
        !Number.isFinite(makingChargeValue)
        ? ''
        : `Making ${item.making_charge_type === 'Percentage'
          ? `${makingChargeValue}%`
          : currency(makingChargeValue)}`;
      return {
        name: item.product_name,
        tamilName: item.product_name_tamil,
        category: item.category,
        purity: item.purity,
        grossWeight,
        netWeight,
        makingCharge,
        wastageAmount: item.wastage_amount,
        rate: item.rate_per_gram,
        rateUnit,
        quantity: Number(item.quantity) || 1,
        amount: (Number(item.price) || 0) * (Number(item.quantity) || 1),
        isExchange: false,
      };
    }),
    ...bill.exchanges.map(item => {
      const calculatedNetWeight = Math.max(0, Number(item.weight) - Number(item.wastage_weight || 0));
      const netWeight = item.net_weight == null ? calculatedNetWeight : Number(item.net_weight);
      const credit = item.credit_amount == null || item.credit_amount === ''
        ? netWeight * Number(item.rate_per_unit || 0)
        : Number(item.credit_amount);
      const weightUnit = item.rate_unit === 'carat' ? 'carat' : 'g';
      return {
        name: item.product_name || 'Exchange item',
        tamilName: '',
        category: item.category,
        purity: `${item.metal_type || ''} ${item.purity || ''}`.trim(),
        grossWeight: item.weight == null || item.weight === ''
          ? ''
          : `Gross ${formatWeight(item.weight, weightUnit)}`,
        netWeight: item.net_weight == null && !calculatedNetWeight
          ? ''
          : `Net ${formatWeight(netWeight, weightUnit)}`,
        makingCharge: '',
        wastageAmount: null,
        rate: item.rate_per_unit,
        rateUnit: item.rate_unit || 'gram',
        quantity: 1,
        amount: -Math.max(0, Number.isFinite(credit) ? credit : 0),
        isExchange: true,
      };
    }),
  ];
  const rows = lineItems.map((item, index) => {
    const details = [
      [item.category, item.purity].filter(Boolean).join(' · '),
      item.grossWeight,
      item.netWeight,
      item.makingCharge,
      Number(item.wastageAmount) > 0 ? `Wastage ${currency(item.wastageAmount)}` : '',
    ].filter(Boolean).join(' · ');
    return `
      <tr>
        <td class="serial">${index + 1}</td>
        <td class="description">
          <strong>${escapeHtml(item.name || '—')}</strong>
          ${item.tamilName ? `<br /><small lang="ta">${escapeHtml(item.tamilName)}</small>` : ''}
          ${details ? `<br /><small>${escapeHtml(details)}</small>` : ''}
        </td>
        <td class="rate">${item.rate == null || item.rate === ''
          ? '—'
          : `${currency(item.rate)} / ${escapeHtml(item.rateUnit)}`}</td>
        <td class="quantity">${item.quantity}</td>
        <td class="amount ${item.isExchange ? 'exchange' : ''}">${item.isExchange ? '−' : ''}${currency(Math.abs(item.amount))}</td>
      </tr>`;
  }).join('');
  const exchangeTotal = lineItems
    .filter(item => item.isExchange)
    .reduce((total, item) => total + Math.abs(item.amount), 0);
  const customers = bill.customers || [];
  const customerNames = customers.map(customer => customer.name).filter(Boolean).join(', ');
  const customerPhones = customers.map(customer => customer.phone).filter(Boolean).join(', ');
  const customerAddresses = customers.map(customer => customer.address).filter(Boolean).join(', ');
  const customerEmails = customers.map(customer => customer.email).filter(Boolean).join(', ');
  const paymentMethod = bill.payment_method || '—';
  const balanceDue = Math.max(0, Number(bill.balance_due) || 0);
  const statusStamp = balanceDue === 0
    ? '<div class="stamp paid"><strong>PAID</strong><small>PAID IN FULL</small></div>'
    : `<div class="stamp due"><strong>BALANCE DUE</strong><small>Due ${currency(balanceDue)}</small></div>`;
  const parsedDate = bill.created_at ? new Date(bill.created_at) : null;
  const receiptDate = parsedDate && Number.isFinite(parsedDate.getTime())
    ? parsedDate.toLocaleDateString('en-IN')
    : bill.created_at || '—';

  return `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Bill ${escapeHtml(bill.invoice_no)}</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; color: #13314c; font: 9px Arial, sans-serif; }
          .invoice { position: relative; width: calc(100% - 16mm); max-width: 170mm; min-height: 125mm; margin: 8mm auto; padding: 6mm; overflow: hidden; border: 1px solid #3985bd; }
          .watermark { position: absolute; z-index: 0; top: 50%; left: 50%; width: 80mm; max-height: 80mm; object-fit: contain; opacity: .055; transform: translate(-50%, -50%); pointer-events: none; }
          .content { position: relative; z-index: 1; }
          .brand { display: flex; align-items: center; gap: 3mm; min-height: 18mm; padding-bottom: 3mm; border-bottom: 1px solid #c8d8e6; }
          .logo { flex: 0 0 auto; width: 22mm; height: 17mm; object-fit: contain; }
          .shop-info { min-width: 0; flex: 1; }
          .shop-name { margin: 0 0 1mm; color: #123d60; font-size: 14px; font-weight: 800; }
          .address { margin: 0; color: #526b80; font-size: 8px; line-height: 1.35; }
          .contact { flex: 0 0 auto; text-align: right; line-height: 1.7; }
          .invoice-number { color: #b63b00; font-size: 9px; font-weight: 800; }
          .invoice-title { width: max-content; margin: 2mm auto 3mm; padding: 1mm 4mm; border: 1px solid #12639a; border-radius: 2px; color: #123d60; font-size: 9px; font-weight: 800; letter-spacing: 1px; }
          .payment-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; padding: 1mm 0 2mm; border-bottom: 1px dashed #9bb5ca; }
          .payment-meta div { display: flex; justify-content: space-between; gap: 2mm; }
          .payment-meta span { color: #536c82; }
          .payment-meta strong { color: #123d60; }
          .section-title { margin: 3mm 0 1mm; color: #123d60; font-size: 8px; font-weight: 800; letter-spacing: 1px; }
          .party-row { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; min-height: 6mm; padding: 1.2mm 0; border-bottom: 1px dashed #a9bfd1; }
          .party-field { display: flex; gap: 2mm; min-width: 0; }
          .party-field span { flex: 0 0 auto; color: #536c82; }
          .party-field strong { min-width: 0; overflow-wrap: anywhere; color: #153b5c; }
          table { width: 100%; margin-top: 3mm; border-collapse: collapse; }
          th, td { padding: 1.8mm 1.4mm; border: 1px solid #c0d0df; text-align: left; vertical-align: top; }
          th { background: #123d60; color: white; font-size: 7px; letter-spacing: .2px; text-transform: uppercase; }
          td { color: #1f3a52; }
          .serial, .quantity { width: 8mm; text-align: center; }
          .description { width: 48%; }
          .description strong { font-size: 8px; }
          .description small { color: #536c82; font-size: 7px; line-height: 1.45; }
          .description [lang="ta"] { font-family: "Nirmala UI", "Latha", "Noto Sans Tamil", "Arial Unicode MS", sans-serif; }
          .rate, .amount { text-align: right; white-space: nowrap; }
          .exchange { color: #c62828; font-weight: 700; }
          .summary { display: grid; grid-template-columns: 30mm minmax(0, 1fr); gap: 4mm; align-items: center; margin-top: 3mm; }
          .stamp { display: flex; min-height: 17mm; flex-direction: column; align-items: center; justify-content: center; gap: 1mm; border: 1.4px solid currentColor; border-radius: 3px; text-align: center; transform: rotate(-8deg); }
          .stamp strong { font-size: 10px; letter-spacing: 1px; }
          .stamp small { font-size: 7px; font-weight: 700; }
          .stamp.paid { color: #125b88; }
          .stamp.due { color: #b64b0c; }
          .totals { min-width: 0; }
          .total-row { display: flex; justify-content: space-between; gap: 4mm; padding: 1mm 0; }
          .grand-total { margin-top: 1mm; padding: 2mm 0; border-top: 1.5px solid #1b6fa4; border-bottom: 1px solid #c4d4e1; color: #123d60; font-size: 12px; font-weight: 800; }
          .due-total { font-weight: 800; }
          footer { margin-top: 4mm; padding-top: 3mm; border-top: 1px solid #c8d8e6; color: #123d60; text-align: center; font-size: 8px; font-weight: 700; }
          @page { size: A4; margin: 0; }
          @media print { .invoice { margin: 8mm auto; } }
          @media screen and (max-width: 520px) { .invoice { width: calc(100% - 16px); margin: 8px auto; padding: 12px; } .logo { width: 18mm; } .shop-name { font-size: 12px; } .contact { max-width: 30%; overflow-wrap: anywhere; } }
        </style>
      </head>
      <body>
        <main class="invoice">
          ${logo ? `<img class="watermark" src="${escapeHtml(logo)}" alt="" />` : ''}
          <div class="content">
            <header class="brand">
              ${logo ? `<img id="shop-logo" class="logo" src="${escapeHtml(logo)}" alt="${escapeHtml(settings.shopName)} logo" />` : ''}
              <div class="shop-info">
                <h1 class="shop-name">${escapeHtml(settings.shopName)}</h1>
                ${settings.address ? `<p class="address">${escapeHtml(settings.address)}</p>` : ''}
                ${settings.gstNumber ? `<p class="address"><strong>GSTIN:</strong> ${escapeHtml(settings.gstNumber)}</p>` : ''}
              </div>
              <div class="contact">
                ${settings.phone ? `<div><strong>Cell:</strong> ${escapeHtml(settings.phone)}</div>` : ''}
                <div class="invoice-number">Bill No. ${escapeHtml(bill.invoice_no || '—')}</div>
              </div>
            </header>
            <div class="invoice-title">INVOICE</div>
            <div class="payment-meta">
              <div><span>Payment</span><strong>${bill.payment_type === 'EXCHANGE_GOLD' ? 'Exchange Gold' : 'Full Payment'}</strong></div>
              <div><span>Payment Method</span><strong>${escapeHtml(paymentMethod)}</strong></div>
            </div>
            <h2 class="section-title">PARTY DETAILS</h2>
            <div class="party-row">
              <div class="party-field"><span>Date:</span><strong>${escapeHtml(receiptDate)}</strong></div>
              ${customerPhones ? `<div class="party-field"><span>Cell:</span><strong>${escapeHtml(customerPhones)}</strong></div>` : '<div></div>'}
            </div>
            <div class="party-row"><div class="party-field"><span>Party Name:</span><strong>${escapeHtml(customerNames || '—')}</strong></div></div>
            ${customerAddresses ? `<div class="party-row"><div class="party-field"><span>Party Address:</span><strong>${escapeHtml(customerAddresses)}</strong></div></div>` : ''}
            ${customerEmails ? `<div class="party-row"><div class="party-field"><span>Party Mail ID:</span><strong>${escapeHtml(customerEmails)}</strong></div></div>` : ''}
            <table>
              <thead><tr><th class="serial">S.No.</th><th>Description of Goods</th><th class="rate">Rate</th><th class="quantity">Qty</th><th class="amount">Amount</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="5">No items</td></tr>'}</tbody>
            </table>
            <div class="summary">
              ${statusStamp}
              <div class="totals">
                <div class="total-row"><span>Sub-Total</span><span>${currency(bill.sub_total)}</span></div>
                ${Number(bill.discount_amount) > 0 ? `<div class="total-row"><span>Discount</span><span>−${currency(bill.discount_amount)}</span></div>` : ''}
                ${exchangeTotal > 0 ? `<div class="total-row"><span>Exchange Amount</span><span>−${currency(exchangeTotal)}</span></div>` : ''}
                <div class="total-row"><span>GST</span><span>${currency(bill.gst_amount)}</span></div>
                <div class="total-row grand-total"><span>Total</span><span>${currency(bill.total_amount)}</span></div>
                <div class="total-row"><span>Paid</span><span>${currency(bill.paid_amount)}</span></div>
                <div class="total-row due-total"><span>Balance Due</span><span>${currency(balanceDue)}</span></div>
              </div>
            </div>
            <footer>${escapeHtml(settings.footerMessage)}</footer>
          </div>
        </main>
      </body>
    </html>`;
}

function formatWeight(value: number | string, unit: string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `${amount.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${unit}`
    : `— ${unit}`;
}

function takeOrderHtml(order: TakeOrderReceipt, settings: ReceiptSettings): string {
  const logo = receiptLogoUrl(settings.logoUrl);
  const customerAddress = [
    order.customer.address,
    order.customer.city,
    order.customer.district,
    order.customer.state,
    order.customer.pincode,
  ].filter(Boolean).join(', ');
  const customerContact = [
    order.customer.phone,
    order.customer.email,
  ].filter(Boolean).join(' · ');
  const contactDetails = [settings.phone, settings.email].filter(Boolean).join(' · ');
  const productRows = order.items.map(item => {
    const total = Number(item.total_price) || Number(item.price) * item.quantity;
    const details = [
      item.category,
      item.purity,
      item.variant_color,
      item.variant_size,
      item.net_gold_weight ? `${item.net_gold_weight} g` : '',
    ].filter(Boolean).join(' · ');
    return `
      <tr>
        <td>${escapeHtml(item.product_name)}${details ? `<small>${escapeHtml(details)}</small>` : ''}</td>
        <td class="number">${item.quantity}</td>
        <td class="number">${currency(item.price)}</td>
        <td class="number">${currency(total)}</td>
      </tr>`;
  }).join('');
  const discountLabel = order.discount_type === 'Percent'
    ? `Discount (${escapeHtml(order.discount_value)}%)`
    : `Discount (${currency(order.discount_value)})`;

  return `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; padding: 18px; color: #173F35; font-family: Arial, sans-serif; font-size: 12px; }
          .receipt { max-width: 760px; margin: 0 auto; }
          header { display: flex; justify-content: space-between; gap: 20px; padding-bottom: 16px; border-bottom: 2px solid #07564B; }
          .brand { display: flex; align-items: flex-start; gap: 12px; }
          .logo { width: 58px; height: 58px; object-fit: contain; }
          h1 { margin: 0 0 5px; font-size: 20px; }
          h2 { margin: 0 0 5px; font-size: 18px; text-align: right; }
          p { margin: 3px 0; color: #52645F; }
          .order-meta { text-align: right; }
          .customer { margin: 18px 0; padding: 12px; border: 1px solid #DDE6E0; border-radius: 8px; }
          .customer strong { display: block; margin-bottom: 5px; }
          h3 { margin: 20px 0 8px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 9px 7px; border-bottom: 1px solid #E6E9E3; text-align: left; vertical-align: top; }
          th { background: #EAF3EF; color: #173F35; font-size: 10px; text-transform: uppercase; }
          .number { text-align: right; white-space: nowrap; }
          small { display: block; margin-top: 3px; color: #6B7E76; font-size: 10px; }
          .totals { width: 320px; max-width: 100%; margin: 16px 0 0 auto; }
          .totals td { padding: 6px; border: 0; }
          .grand-total td { padding-top: 10px; border-top: 2px solid #07564B; color: #07564B; font-size: 15px; font-weight: bold; }
          .footer { margin-top: 26px; padding-top: 12px; border-top: 1px solid #DDE6E0; text-align: center; }
          @page { size: A4 portrait; margin: 12mm; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <article class="receipt">
          <header>
            <div class="brand">
              ${logo ? `<img class="logo" src="${escapeHtml(logo)}" alt="" />` : ''}
              <div>
                <h1>${escapeHtml(settings.shopName)}</h1>
                <p>${escapeHtml(settings.address)}</p>
                ${contactDetails ? `<p>${escapeHtml(contactDetails)}</p>` : ''}
                ${settings.gstNumber ? `<p>GSTIN: ${escapeHtml(settings.gstNumber)}</p>` : ''}
              </div>
            </div>
            <div class="order-meta">
              <h2>Take Order</h2>
              <p><strong>${escapeHtml(order.order_no)}</strong></p>
              <p>Date: ${escapeHtml(date(order.created_at))}</p>
              <p>Status: ${escapeHtml(order.order_status)}</p>
              <p>Payment: ${escapeHtml(order.payment_status)}</p>
            </div>
          </header>
          <section class="customer">
            <strong>Customer: ${escapeHtml(order.customer.name || 'Customer')}</strong>
            ${customerContact ? `<p>${escapeHtml(customerContact)}</p>` : ''}
            ${customerAddress ? `<p>${escapeHtml(customerAddress)}</p>` : ''}
          </section>
          <h3>Products</h3>
          <table>
            <thead><tr><th>Product</th><th class="number">Qty</th><th class="number">Unit price</th><th class="number">Amount</th></tr></thead>
            <tbody>${productRows}</tbody>
          </table>
          <table class="totals">
            <tbody>
              <tr><td>Subtotal</td><td class="number">${currency(order.sub_total)}</td></tr>
              <tr><td>${discountLabel}</td><td class="number">−${currency(order.discount_amount)}</td></tr>
              <tr><td>GST (${escapeHtml(order.gst_rate)}%)${order.gst_included ? ' · included' : ''}</td><td class="number">${currency(order.gst_amount)}</td></tr>
              <tr class="grand-total"><td>Total</td><td class="number">${currency(order.total_amount)}</td></tr>
              <tr><td>Advance paid</td><td class="number">${currency(order.advance_amount)}</td></tr>
              <tr><td>Balance due</td><td class="number">${currency(order.balance_due)}</td></tr>
            </tbody>
          </table>
          <p class="footer">${escapeHtml(settings.footerMessage)}</p>
        </article>
      </body>
    </html>`;
}

export async function printBillReceipt(bill: BillReceipt): Promise<string> {
  const settingsResponse = await api.get<unknown>('/receipt-settings');
  const settings = readReceiptSettings(settingsResponse.data);
  const fileName = `bill-${String(bill.invoice_no).replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const pdf = await generatePDF({
    html: receiptHtml(bill, settings),
    fileName,
    directory: 'Documents',
    shouldPrintBackgrounds: true,
  });
  if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
    throw new Error('The bill PDF could not be generated.');
  }
  await RNPrint.print({
    filePath: pdf.filePath,
    jobName: bill.invoice_no,
  });
  return pdf.filePath;
}

export async function printTakeOrderReceipt(order: TakeOrderReceipt): Promise<string> {
  const settingsResponse = await api.get<unknown>('/receipt-settings');
  const settings = readReceiptSettings(settingsResponse.data);
  const fileName = `take-order-${String(order.order_no).replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const pdf = await generatePDF({
    html: takeOrderHtml(order, settings),
    fileName,
    directory: 'Documents',
    shouldPrintBackgrounds: true,
  });
  if (!pdf.filePath || !(await fs.exists(pdf.filePath))) {
    throw new Error('The take order PDF could not be generated.');
  }
  await RNPrint.print({
    filePath: pdf.filePath,
    jobName: order.order_no,
  });
  return pdf.filePath;
}
