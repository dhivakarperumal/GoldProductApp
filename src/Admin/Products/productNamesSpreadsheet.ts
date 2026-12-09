import * as XLSX from '@e965/xlsx';

export type ProductNameSpreadsheetRow = {
  name_english: string;
  name_tamil: string;
  status?: string;
};

const PRODUCT_NAME_COLUMNS = [
  'English Name',
  'Tamil Name',
  'Status',
];
const MAX_NAME_LENGTH = 150;

export function createProductNamesWorkbookBase64(
  productNames: ProductNameSpreadsheetRow[] = [],
) {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    PRODUCT_NAME_COLUMNS,
    ...productNames.map(item => [
      item.name_english,
      item.name_tamil,
      item.status || 'Active',
    ]),
  ]);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Product Names');
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
}

export function parseProductNamesWorkbook(base64: string) {
  const workbook = XLSX.read(base64, { type: 'base64' });
  const worksheet =
    workbook.Sheets['Product Names'] ||
    workbook.Sheets[workbook.SheetNames[0]];
  if (!worksheet) {
    throw new Error('The Excel file has no product-name worksheet.');
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    raw: false,
  });
  if (rows.length === 0) {
    throw new Error('The Excel file has no product-name worksheet.');
  }

  const normalizeHeader = (value: unknown) =>
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z]/g, '');
  const headers = rows[0].map(normalizeHeader);
  const englishColumn =
    headers.findIndex(header =>
      ['englishname', 'nameenglish', 'productnameenglish'].includes(header),
    );
  const tamilColumn =
    headers.findIndex(header =>
      ['tamilname', 'nametamil', 'productnametamil'].includes(header),
    );
  if (englishColumn < 0 || tamilColumn < 0) {
    throw new Error(
      'The Excel file must include English Name and Tamil Name columns.',
    );
  }

  const importedNames: Array<
    Pick<ProductNameSpreadsheetRow, 'name_english' | 'name_tamil'>
  > = [];
  rows.slice(1).forEach((row, index) => {
    const english = String(row[englishColumn] ?? '').trim();
    const tamil = String(row[tamilColumn] ?? '').trim();
    if (!english && !tamil) return;

    const rowNumber = index + 2;
    if (!english || !tamil) {
      throw new Error(
        `Excel row ${rowNumber} must include both English and Tamil names.`,
      );
    }
    if (
      english.length > MAX_NAME_LENGTH ||
      tamil.length > MAX_NAME_LENGTH
    ) {
      throw new Error(
        `Excel row ${rowNumber} names must be 150 characters or fewer.`,
      );
    }
    importedNames.push({ name_english: english, name_tamil: tamil });
  });
  return importedNames;
}
