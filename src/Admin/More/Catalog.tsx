import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  PermissionsAndroid,
  Pressable,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Download, ImageOff, Package, Search, Share2 } from 'lucide-react-native';
import { generatePDF } from 'react-native-html-to-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import {
  currency,
  inventoryError,
  mediaUrl,
  type Product,
} from '../Products/inventory';

const PRODUCTS_PAGE_SIZE = 100;
const REQUEST_BATCH_SIZE = 4;

type CatalogProduct = Product & {
  sku_barcode?: string;
  full_description?: string;
  net_gold_weight?: string | number;
  warranty?: string;
  certificate?: string;
  making_charge?: string | number;
  stone_type?: string;
  highlights?: unknown;
};

type CatalogResponse = {
  products?: CatalogProduct[];
  pagination?: { totalPages?: number };
  filters?: { categories?: string[] };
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

const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  shopName: 'Sri Golds',
  logoUrl: '/images/logo.png',
  address:
    'Tirupattur – Singarapet Road, Tirupattur, Tirupathur, Tirupattur, Tamil Nadu, 635600, India',
  gstNumber: '',
  phone: '',
  email: '',
  footerMessage:
    'Thank you for choosing us. We value your trust and look forward to serving you again.',
};

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return [value];
  }
}

function catalogImageUrl(value: unknown) {
  if (
    typeof value === 'string' &&
    /^(data:|blob:|https?:\/\/)/i.test(value.trim())
  ) {
    return value;
  }
  return mediaUrl(value);
}

function productImage(product: CatalogProduct) {
  const imageFrom = (value: unknown) =>
    normalizeArray(value).find(
      (image): image is string => typeof image === 'string' && Boolean(image.trim()),
    );
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const variantImage = variants
    .map(variant =>
      variant && typeof variant === 'object'
        ? imageFrom((variant as { images?: unknown }).images)
        : undefined,
    )
    .find(Boolean);
  return catalogImageUrl(variantImage || imageFrom(product.images));
}

function specificationValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (Array.isArray(value)) {
    return value.map(specificationValue).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function productSpecifications(product: CatalogProduct): string[] {
  const entries: string[] = [];
  const knownFields: Array<[string, unknown]> = [
    ['Metal', product.metal_type],
    ['Purity', product.purity],
    ['Gross weight', product.gross_weight ? `${product.gross_weight} g` : ''],
    [
      'Net gold weight',
      product.net_gold_weight ? `${product.net_gold_weight} g` : '',
    ],
    ['Material', product.material],
    ['Size', product.product_size || product.available_sizes],
    ['Warranty', product.warranty],
    ['Certificate', product.certificate],
    ['Making charge', product.making_charge],
    ['Stone type', product.stone_type],
  ];
  knownFields.forEach(([label, value]) => {
    const formattedValue = specificationValue(value);
    if (formattedValue) entries.push(`${label}: ${formattedValue}`);
  });

  let specifications = product.specifications;
  if (typeof specifications === 'string') {
    const rawSpecifications = specifications;
    try {
      specifications = JSON.parse(specifications) as unknown;
    } catch {
      if (rawSpecifications.trim()) {
        entries.push(`Specifications: ${rawSpecifications.trim()}`);
      }
      specifications = null;
    }
  }
  if (Array.isArray(specifications)) {
    specifications.forEach(item => {
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        const label = record.label || record.name || record.key;
        const value = record.value ?? record.description;
        if (label && specificationValue(value)) {
          entries.push(`${String(label)}: ${specificationValue(value)}`);
        }
      } else if (specificationValue(item)) {
        entries.push(specificationValue(item));
      }
    });
  } else if (
    specifications &&
    typeof specifications === 'object'
  ) {
    Object.entries(specifications as Record<string, unknown>).forEach(
      ([label, value]) => {
        const formattedValue = specificationValue(value);
        if (formattedValue) {
          entries.push(
            `${label.replace(/[_-]+/g, ' ')}: ${formattedValue}`,
          );
        }
      },
    );
  }
  normalizeArray(product.highlights).forEach(highlight => {
    const formattedHighlight = specificationValue(highlight);
    if (formattedHighlight) entries.push(`Highlight: ${formattedHighlight}`);
  });
  return [...new Set(entries)];
}

function catalogPdfHtml(
  products: CatalogProduct[],
  settings: ReceiptSettings,
  filters: { category: string; search: string },
) {
  const details = [
    settings.address,
    settings.phone,
    settings.email,
    settings.gstNumber ? `GSTIN: ${settings.gstNumber}` : '',
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');
  const productRows = products
    .map(product => {
      const image = productImage(product);
      const specifications = productSpecifications(product);
      const code = product.product_code || product.sku_barcode || '—';
      return `<article class="product">
        <div class="product-heading">
          ${image ? `<img src="${escapeHtml(image)}" alt="">` : '<div class="image-empty">Image unavailable</div>'}
          <div class="product-info">
            <h2>${escapeHtml(product.name || 'Unnamed product')}</h2>
            <p class="meta">Code: ${escapeHtml(code)} · Category: ${escapeHtml(product.category || 'Uncategorized')} · Stock: ${Number(product.total_stock || 0)} · Status: ${escapeHtml(product.status || 'Unknown')}</p>
            <p>${escapeHtml(product.full_description || product.description || 'No description provided.')}</p>
            <div class="prices">
              <span><small>MRP</small><strong>${escapeHtml(currency(product.mrp || 0))}</strong></span>
              <span><small>Offer price</small><strong>${Number(product.offer_price) > 0 ? escapeHtml(currency(product.offer_price)) : '—'}</strong></span>
            </div>
          </div>
        </div>
        ${specifications.length ? `<ul>${specifications.map(specification => `<li>${escapeHtml(specification)}</li>`).join('')}</ul>` : ''}
      </article>`;
    })
    .join('');
  const appliedFilters = [
    filters.category ? `Category: ${filters.category}` : '',
    filters.search ? `Search: ${filters.search}` : '',
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');
  const logo = catalogImageUrl(settings.logoUrl);

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;padding:24px;color:#1f2937;font:12px Arial,sans-serif;background:#fbfaf7}
    header{background:#003b3b;color:white;padding:28px 20px;text-align:center;border-radius:12px}
    header img{width:64px;height:64px;object-fit:contain;background:white;border-radius:8px;padding:4px}
    header h1{font-size:24px;margin:12px 0 6px}header p{margin:4px 0;color:#dce8e4}
    .summary{padding:14px 0;color:#52645f}.product{background:white;border:1px solid #e2dccf;border-radius:10px;padding:14px;margin:0 0 14px;page-break-inside:avoid}
    .product-heading{display:flex;gap:14px}.product-heading img,.image-empty{width:120px;height:120px;object-fit:contain;background:#f8f6ef;border-radius:8px;flex-shrink:0}
    .image-empty{display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:10px}.product-info{flex:1}
    h2{font-size:16px;margin:0 0 6px;color:#111827}.meta{font-size:10px;color:#6b7280}
    .prices{display:flex;gap:12px;margin-top:12px}.prices span{flex:1;background:#f8f6ef;padding:8px;border-radius:6px}
    .prices small,.prices strong{display:block}.prices small{color:#6b7280;text-transform:uppercase;font-size:9px}.prices strong{margin-top:4px}
    ul{padding-left:18px;margin:12px 0 0;color:#52645f}li{margin:4px 0}
    footer{margin-top:18px;text-align:center;color:#6b7280;font-size:10px}
    @media print{body{padding:12px}.product{break-inside:avoid}}
  </style></head><body>
    <header>${logo ? `<img src="${escapeHtml(logo)}" alt="">` : ''}
      <p>${escapeHtml(settings.shopName || 'Shop')}</p><h1>Product Catalog</h1>
      <p>A complete collection of our available products</p>
    </header>
    <p class="summary">${products.length.toLocaleString('en-IN')} products · Generated ${escapeHtml(new Date().toLocaleDateString('en-IN'))}${appliedFilters ? ` · ${appliedFilters}` : ''}</p>
    ${productRows || '<p>No products found.</p>'}
    ${settings.footerMessage ? `<footer>${escapeHtml(settings.footerMessage)}</footer>` : ''}
    ${details ? `<footer>${details}</footer>` : ''}
  </body></html>`;
}

async function fetchCatalog(search: string, category: string) {
  const params = {
    limit: PRODUCTS_PAGE_SIZE,
    status: 'All',
    category,
    search,
    sortBy: 'name',
    sortOrder: 'asc',
  };
  const getPage = async (page: number) => {
    const response = await api.get<CatalogResponse>('/products/mine', {
      params: { ...params, page },
    });
    const data = response.data;
    if (
      !data ||
      !Array.isArray(data.products) ||
      !Number.isInteger(data.pagination?.totalPages) ||
      Number(data.pagination?.totalPages) < 1
    ) {
      throw new Error('The server returned an invalid product catalog.');
    }
    return data;
  };

  const firstPage = await getPage(1);
  const totalPages = Number(firstPage.pagination?.totalPages);
  const products = [...firstPage.products!];
  for (
    let firstPageNumber = 2;
    firstPageNumber <= totalPages;
    firstPageNumber += REQUEST_BATCH_SIZE
  ) {
    const pageNumbers = Array.from(
      {
        length: Math.min(
          REQUEST_BATCH_SIZE,
          totalPages - firstPageNumber + 1,
        ),
      },
      (_, index) => firstPageNumber + index,
    );
    const pages = await Promise.all(pageNumbers.map(getPage));
    pages.forEach(page => {
      if (!Array.isArray(page.products)) {
        throw new Error('A product page returned an invalid catalog.');
      }
      products.push(...page.products);
    });
  }
  return {
    products,
    categories: Array.isArray(firstPage.filters?.categories)
      ? firstPage.filters.categories
      : [],
  };
}

function CatalogProductCard({ product }: { product: CatalogProduct }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [specificationsOpen, setSpecificationsOpen] = useState(false);
  const image = productImage(product);
  const specifications = productSpecifications(product);
  const code = product.product_code || product.sku_barcode || '—';
  const isActive = String(product.status || '').toLowerCase() === 'active';

  return (
    <View
      testID={`catalog-product-card-${String(product.id)}`}
      className="mb-4 overflow-hidden rounded-2xl border border-[#E2E8E3] bg-white shadow-sm">
      <View className="aspect-[4/3] items-center justify-center bg-[#F8F7F2]">
        {image && !imageFailed ? (
          <Image
            source={{ uri: image }}
            accessibilityLabel={product.name || 'Product'}
            resizeMode="contain"
            onError={() => setImageFailed(true)}
            className="h-full w-full p-3"
          />
        ) : (
          <View className="items-center">
            <ImageOff size={34} color="#CBD5D1" />
            <Text className="mt-2 text-xs text-[#82928A]">
              Image unavailable
            </Text>
          </View>
        )}
      </View>
      <View className="p-4">
        <View className="flex-row items-start justify-between">
          <View className="mr-2 flex-1">
            <Text className="text-base font-extrabold text-[#111827]">
              {product.name || 'Unnamed product'}
            </Text>
            <Text className="mt-1 text-xs font-semibold text-[#6B7280]">
              Code: {code}
            </Text>
          </View>
          <Text
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
              isActive
                ? 'bg-[#ECFDF3] text-[#047857]'
                : 'bg-[#F3F4F6] text-[#6B7280]'
            }`}>
            {product.status || 'Unknown'}
          </Text>
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          <Text className="rounded-full bg-[#E8F5F1] px-2.5 py-1 text-xs font-semibold text-[#07564B]">
            {product.category || 'Uncategorized'}
          </Text>
          <Text className="rounded-full bg-[#F3F4F6] px-2.5 py-1 text-xs text-[#6B7280]">
            Stock: {Number(product.total_stock || 0)}
          </Text>
        </View>
        <Text className="mt-3 text-sm leading-5 text-[#59615D]">
          {product.full_description ||
            product.description ||
            'No description provided.'}
        </Text>
        <View className="mt-3 flex-row gap-3 rounded-xl bg-[#F8F7F2] p-3">
          <View className="flex-1">
            <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A8F88]">
              MRP
            </Text>
            <Text className="mt-1 text-sm font-bold text-[#4B5563]">
              {currency(product.mrp || 0)}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-[10px] font-bold uppercase tracking-wide text-[#8A8F88]">
              Offer price
            </Text>
            <Text className="mt-1 text-sm font-black text-[#07564B]">
              {Number(product.offer_price) > 0
                ? currency(product.offer_price)
                : '—'}
            </Text>
          </View>
        </View>
        {specifications.length ? (
          <View className="mt-3 rounded-xl border border-[#EEF0EC] px-3 py-2">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: specificationsOpen }}
              onPress={() => setSpecificationsOpen(open => !open)}>
              <Text className="text-xs font-bold text-[#374151]">
                Specifications ({specifications.length})
              </Text>
            </Pressable>
            {specificationsOpen
              ? specifications.map(specification => (
                  <Text
                    key={specification}
                    className="mt-1 text-xs leading-4 text-[#59615D]">
                    • {specification}
                  </Text>
                ))
              : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function Catalog({ onBack }: { onBack: () => void }) {
  const { showAlert } = useCustomAlert();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [receiptSettings, setReceiptSettings] = useState(DEFAULT_RECEIPT_SETTINGS);
  const [receiptSettingsLoading, setReceiptSettingsLoading] = useState(true);
  const [receiptSettingsError, setReceiptSettingsError] = useState(false);
  const [pdfAction, setPdfAction] = useState<'download' | 'share' | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<Partial<ReceiptSettings>>('/receipt-settings')
      .then(response => {
        if (active && response.data && typeof response.data === 'object') {
          setReceiptSettings(previous => ({ ...previous, ...response.data }));
        }
      })
      .catch(error => {
        if (active) setReceiptSettingsError(true);
        if (__DEV__) {
          console.warn('[Catalog] Could not load shop branding:', error);
        }
      })
      .finally(() => {
        if (active) setReceiptSettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchCatalog(search.trim(), category);
        if (!active) return;
        setProducts(result.products);
        setCategories(result.categories);
      } catch (error) {
        if (!active) return;
        const message = inventoryError(error);
        setLoadError(message);
        setProducts([]);
        if (__DEV__) {
          console.warn('[Catalog] Could not load products:', error);
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [category, reloadCount, search]);

  const generateCatalogPdf = useCallback(async () => {
    const fileName = `product-catalog-${new Date()
      .toISOString()
      .slice(0, 10)}`;
    const pdf = await generatePDF({
      html: catalogPdfHtml(products, receiptSettings, {
        category,
        search: search.trim(),
      }),
      fileName,
      shouldPrintBackgrounds: true,
    });
    if (!pdf.filePath) {
      throw new Error('The product catalog PDF could not be generated.');
    }
    return { fileName, filePath: pdf.filePath };
  }, [category, products, receiptSettings, search]);

  const handleDownload = useCallback(async () => {
    if (pdfAction || !products.length) return;
    setPdfAction('download');
    try {
      const { fileName, filePath } = await generateCatalogPdf();
      if (Platform.OS === 'android') {
        if (Number(Platform.Version) < 29) {
          const permission = PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE;
          const permissionResult = await PermissionsAndroid.request(permission);
          if (permissionResult !== PermissionsAndroid.RESULTS.GRANTED) {
            throw new Error('Storage permission is required to save the PDF.');
          }
        }
        const savedUri = await ReactNativeBlobUtil.media.copyToMediaStore(
          {
            name: `${fileName}.pdf`,
            mime: 'application/pdf',
          },
          'Download',
          filePath,
        );
        if (!savedUri) {
          throw new Error('The PDF could not be saved to the Downloads folder.');
        }
        showAlert(
          'Catalog downloaded',
          'The PDF was saved to your Downloads folder.',
          { variant: 'success' },
        );
      } else {
        await Share.open({
          title: 'Save Product Catalog',
          subject: 'Product Catalog',
          url: `file://${filePath}`,
          type: 'application/pdf',
          filename: `${fileName}.pdf`,
          saveToFiles: true,
          failOnCancel: false,
        });
      }
    } catch (error) {
      showAlert(
        'Could not download catalog PDF',
        inventoryError(error),
        { variant: 'error' },
      );
    } finally {
      setPdfAction(null);
    }
  }, [generateCatalogPdf, pdfAction, products.length, showAlert]);

  const handleShare = useCallback(async () => {
    if (pdfAction || !products.length) return;
    setPdfAction('share');
    try {
      const { fileName, filePath } = await generateCatalogPdf();
      await Share.open({
        title: 'Product Catalog',
        subject: 'Product Catalog',
        url: `file://${filePath}`,
        type: 'application/pdf',
        filename: `${fileName}.pdf`,
        failOnCancel: false,
      });
    } catch (error) {
      showAlert(
        'Could not share catalog PDF',
        inventoryError(error),
        { variant: 'error' },
      );
    } finally {
      setPdfAction(null);
    }
  }, [generateCatalogPdf, pdfAction, products.length, showAlert]);

  const displayCategories = useMemo(
    () => [...new Set(categories.map(String))].sort((a, b) => a.localeCompare(b)),
    [categories],
  );

  return (
    <View className="flex-1 bg-[#F4F7F2]">
      <InnerHeader
        title="Product Catalog"
        sectionLabel="More"
        onBack={onBack}
        backAccessibilityLabel="Back to More"
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-8"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadCount(count => count + 1);
            }}
            tintColor="#07564B"
          />
        }>
        <View className="mb-4 rounded-2xl bg-[#003B3B] px-5 py-5">
          <Text className="text-xs font-bold uppercase tracking-[2px] text-[#B8E5D6]">
            Product library
          </Text>
          <Text className="mt-1 text-2xl font-black text-white">
            Product Catalog
          </Text>
          <Text className="mt-2 text-sm leading-5 text-white/75">
            Browse and download your complete product catalog with images,
            prices, and specifications.
          </Text>
          <View className="mt-4 flex-row gap-2">
            <Pressable
              testID="catalog-download-pdf"
              accessibilityRole="button"
              accessibilityLabel="Download PDF Catalog"
              disabled={
                loading ||
                receiptSettingsLoading ||
                pdfAction !== null ||
                products.length === 0
              }
              onPress={handleDownload}
              className="min-h-11 flex-1 flex-row items-center justify-center rounded-xl bg-white px-3 py-2 disabled:opacity-50">
              {pdfAction === 'download' || receiptSettingsLoading ? (
                <ActivityIndicator size="small" color="#00594F" />
              ) : (
                <Download size={17} color="#00594F" />
              )}
              <Text className="ml-2 text-sm font-extrabold text-[#00594F]">
                {pdfAction === 'download'
                  ? 'Saving...'
                  : receiptSettingsLoading
                    ? 'Loading...'
                    : 'Download PDF'}
              </Text>
            </Pressable>
            <Pressable
              testID="catalog-share-pdf"
              accessibilityRole="button"
              accessibilityLabel="Share PDF Catalog"
              disabled={
                loading ||
                receiptSettingsLoading ||
                pdfAction !== null ||
                products.length === 0
              }
              onPress={handleShare}
              className="min-h-11 flex-1 flex-row items-center justify-center rounded-xl border border-white/60 px-3 py-2 disabled:opacity-50">
              {pdfAction === 'share' || receiptSettingsLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Share2 size={17} color="#FFFFFF" />
              )}
              <Text className="ml-2 text-sm font-extrabold text-white">
                {pdfAction === 'share'
                  ? 'Preparing...'
                  : receiptSettingsLoading
                    ? 'Loading...'
                    : 'Share PDF'}
              </Text>
            </Pressable>
          </View>
        </View>

        {receiptSettingsError ? (
          <Text
            accessibilityRole="alert"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Shop branding could not be loaded. The PDF will use default shop
            details.
          </Text>
        ) : null}

        <View className="mb-4 rounded-2xl border border-[#E2E8E3] bg-white p-3 shadow-sm">
          <View className="min-h-11 flex-row items-center rounded-xl border border-[#E2E8E3] px-3">
            <Search size={17} color="#89948D" />
            <TextInput
              accessibilityLabel="Search products"
              value={search}
              onChangeText={setSearch}
              editable={pdfAction === null}
              placeholder="Search name, code, category, or purity"
              placeholderTextColor="#9AA39D"
              className="ml-2 min-w-0 flex-1 py-2 text-sm text-[#173F35]"
            />
          </View>
          <Text className="mb-2 mt-4 text-xs font-bold uppercase tracking-wide text-[#52645F]">
            Category
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable
              testID="catalog-category-all"
              accessibilityRole="button"
              accessibilityState={{ selected: !category }}
              onPress={() => setCategory('')}
              className={`mr-2 rounded-full border px-3 py-2 ${
                !category
                  ? 'border-[#07564B] bg-[#07564B]'
                  : 'border-[#E2E8E3] bg-white'
              }`}>
              <Text
                className={`text-xs font-bold ${
                  !category ? 'text-white' : 'text-[#52645F]'
                }`}>
                All categories
              </Text>
            </Pressable>
            {displayCategories.map(option => (
              <Pressable
                key={option}
                testID={`catalog-category-${option}`}
                accessibilityRole="button"
                accessibilityState={{ selected: category === option }}
                onPress={() => setCategory(option)}
                className={`mr-2 rounded-full border px-3 py-2 ${
                  category === option
                    ? 'border-[#07564B] bg-[#07564B]'
                    : 'border-[#E2E8E3] bg-white'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    category === option ? 'text-white' : 'text-[#52645F]'
                  }`}>
                  {option}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Text
          accessibilityLiveRegion="polite"
          className="mb-3 text-sm font-semibold text-[#52645F]">
          {loading
            ? 'Loading all matching products...'
            : `${products.length.toLocaleString('en-IN')} product${products.length === 1 ? '' : 's'} loaded`}
        </Text>

        {loading ? (
          <View testID="catalog-loading" className="items-center py-10">
            <ActivityIndicator size="large" color="#07564B" />
            <Text className="mt-3 text-sm text-[#6B7280]">
              Loading all matching products...
            </Text>
          </View>
        ) : loadError ? (
          <View
            accessibilityRole="alert"
            className="items-center rounded-2xl border border-rose-200 bg-white p-8">
            <Text className="font-bold text-rose-800">
              Could not load the product catalog
            </Text>
            <Text className="mt-2 text-center text-sm text-[#6B7280]">
              {loadError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLoading(true);
                setReloadCount(count => count + 1);
              }}
              className="mt-4 rounded-lg bg-[#00695C] px-4 py-2">
              <Text className="text-sm font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : products.length ? (
          products.map(product => (
            <CatalogProductCard
              key={String(product.id)}
              product={product}
            />
          ))
        ) : (
          <View className="items-center rounded-2xl border border-[#E2E8E3] bg-white px-5 py-10">
            <Package size={36} color="#CBD5D1" />
            <Text className="mt-3 text-lg font-bold text-[#173F35]">
              No products found
            </Text>
            <Text className="mt-1 text-center text-sm text-[#6B7E76]">
              Try another search or category filter.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
