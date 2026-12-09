import * as XLSX from '@e965/xlsx';
import {
  createProductNamesWorkbookBase64,
  parseProductNamesWorkbook,
} from '../src/Admin/Products/productNamesSpreadsheet';

test('creates an XLSX workbook and an empty template with the expected columns', () => {
  const workbookBase64 = createProductNamesWorkbookBase64([
    {
      name_english: 'Gold Necklace',
      name_tamil: 'தங்க நெக்லஸ்',
      status: 'Inactive',
    },
  ]);
  const workbook = XLSX.read(workbookBase64, { type: 'base64' });
  expect(workbook.SheetNames).toEqual(['Product Names']);
  expect(
    XLSX.utils.sheet_to_json(workbook.Sheets['Product Names'], {
      defval: '',
    }),
  ).toEqual([
    {
      'English Name': 'Gold Necklace',
      'Tamil Name': 'தங்க நெக்லஸ்',
      Status: 'Inactive',
    },
  ]);

  const template = XLSX.read(createProductNamesWorkbookBase64(), {
    type: 'base64',
  });
  expect(
    XLSX.utils.sheet_to_json(template.Sheets['Product Names'], {
      header: 1,
    }),
  ).toEqual([['English Name', 'Tamil Name', 'Status']]);
});

test('parses alternate header names and skips blank rows', () => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['Product Name English', 'Name Tamil'],
    ['Gold Ring', 'தங்க மோதிரம்'],
    ['', ''],
  ]);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Other Sheet');

  expect(
    parseProductNamesWorkbook(
      XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' }),
    ),
  ).toEqual([
    {
      name_english: 'Gold Ring',
      name_tamil: 'தங்க மோதிரம்',
    },
  ]);
});

test.each([
  {
    rows: [['English Name'], ['Gold Ring']],
    message: 'The Excel file must include English Name and Tamil Name columns.',
  },
  {
    rows: [
      ['English Name', 'Tamil Name'],
      ['Gold Ring', ''],
    ],
    message: 'Excel row 2 must include both English and Tamil names.',
  },
  {
    rows: [
      ['English Name', 'Tamil Name'],
      ['A'.repeat(151), 'தங்க மோதிரம்'],
    ],
    message: 'Excel row 2 names must be 150 characters or fewer.',
  },
])('rejects invalid spreadsheet rows', ({ rows, message }) => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(rows),
    'Product Names',
  );
  const workbookBase64 = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'base64',
  });
  expect(() => parseProductNamesWorkbook(workbookBase64)).toThrow(message);
});
