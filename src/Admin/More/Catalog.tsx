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
  View,
} from 'react-native';
import {
  Activity,
  CheckCircle2,
  Download,
  ImageOff,
  Package,
  Share2,
  XCircle,
} from 'lucide-react-native';
import { generatePDF } from 'react-native-html-to-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';
import {
  FilterChipGroup,
  default as FilterBottomSheet,
  type FilterOption,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import DashboardMetricGrid from '../Components/DashboardMetricGrid';
import {
  currency,
  inventoryError,
  mediaUrl,
  type Product,
} from '../Products/inventory';

const PRODUCTS_PAGE_SIZE = 100;
const REQUEST_BATCH_SIZE = 4;

type CatalogFilters = {
  category: string;
  purity: string;
  stockStatus: string;
  lastPriceUpdate: string;
  sortBy: string;
  sortOrder: string;
};

const DEFAULT_FILTERS: CatalogFilters = {
  category: 'all',
  purity: 'all',
  stockStatus: 'all',
  lastPriceUpdate: 'all',
  sortBy: 'created_at',
  sortOrder: 'desc',
};

const STOCK_FILTERS: FilterOption[] = [
  { value: 'all', label: 'All stock' },
  { value: 'in-stock', label: 'In Stock' },
  { value: 'low-stock', label: 'Low Stock' },
  { value: 'out-of-stock', label: 'Out of Stock' },
];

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
  pagination?: { totalPages?: number; total?: number };
  stats?: { total?: number; lowStock?: number; outOfStock?: number };
  filters?: { categories?: string[]; purities?: string[] };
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
  const fallbackLogo = catalogImageUrl(DEFAULT_RECEIPT_SETTINGS.logoUrl);
  const logo = catalogImageUrl(settings.logoUrl) || fallbackLogo;
  const appliedFilters = [
    filters.category ? `Category: ${filters.category}` : '',
    filters.search ? `Search: ${filters.search}` : '',
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');
  const productRows = products
    .map((product, index) => {
      const image = productImage(product);
      const specifications = productSpecifications(product).slice(0, 10);
      const code = product.product_code || product.sku_barcode || '—';
      const logoMarkup = logo
        ? `<img class="brand-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(settings.shopName)}" onerror="if(!this.dataset.fallback){this.dataset.fallback='true';this.src='${escapeHtml(fallbackLogo)}'}else{this.style.display='none'}">`
        : '';
      return `<article class="product-page">
        <header class="brand-header">
          <div class="brand-mark">
            ${logoMarkup}
            <span class="brand-fallback">${escapeHtml((settings.shopName || 'SG').slice(0, 2).toUpperCase())}</span>
          </div>
          <div class="brand-copy">
            <p class="shop-name">${escapeHtml(settings.shopName || 'Shop')}</p>
            <h1>PRODUCT CATALOG</h1>
            <p class="brand-subtitle">${escapeHtml(appliedFilters || 'Fine jewellery collection')}</p>
          </div>
          <div class="page-count">${index + 1} / ${products.length}</div>
        </header>
        <div class="gold-rule"></div>
        <section class="product-content">
          <div class="product-title">
            <div class="title-copy">
              <h2>${escapeHtml(product.name || 'Unnamed product')}</h2>
              <p class="meta">Code: ${escapeHtml(code)} · ${escapeHtml(product.category || 'Uncategorized')}</p>
            </div>
            <span class="status">${escapeHtml(product.status || 'Unknown')}</span>
          </div>
          <div class="product-image">
            ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name || 'Product image')}">` : '<div class="image-empty">Image unavailable</div>'}
          </div>
          <p class="description">${escapeHtml(product.full_description || product.description || 'No description provided.')}</p>
          <div class="prices">
            <span><small>MRP</small><strong>${escapeHtml(currency(product.mrp || 0))}</strong></span>
            <span><small>Offer price</small><strong>${Number(product.offer_price) > 0 ? escapeHtml(currency(product.offer_price)) : '—'}</strong></span>
            <span><small>Stock</small><strong>${Number(product.total_stock || 0)}</strong></span>
          </div>
          <section class="specifications">
            <h3>Product specifications</h3>
            ${specifications.length
              ? `<ul>${specifications.map(specification => `<li>${escapeHtml(specification)}</li>`).join('')}</ul>`
              : '<p class="no-specifications">No additional specifications provided.</p>'}
          </section>
        </section>
        <footer>
          ${settings.footerMessage ? `<p>${escapeHtml(settings.footerMessage)}</p>` : ''}
          ${details ? `<p>${details}</p>` : ''}
          <small>Generated ${escapeHtml(new Date().toLocaleDateString('en-IN'))}</small>
        </footer>
      </article>`;
    })
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page{size:A4;margin:0}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;width:210mm;color:#1f2937;font:11px Arial,sans-serif;background:#fff}
    .product-page{position:relative;width:210mm;height:297mm;overflow:hidden;padding:11mm 13mm 14mm;background:#fbfaf7;page-break-after:always;break-after:page}
    .product-page:last-child{page-break-after:auto;break-after:auto}
    .brand-header{height:30mm;display:flex;align-items:center;gap:5mm;padding:4mm 5mm;background:#003b3b;color:#fff;border-radius:4mm}
    .brand-mark{position:relative;display:flex;flex:0 0 22mm;width:22mm;height:22mm;align-items:center;justify-content:center;overflow:hidden;border-radius:3mm;background:#fff}
    .brand-logo,.brand-fallback{position:absolute;inset:0;width:100%;height:100%}
    .brand-logo{z-index:1;object-fit:contain;padding:1mm;background:#fff}
    .brand-fallback{z-index:0;display:flex;align-items:center;justify-content:center;background:#fff;color:#00594f;font-size:14px;font-weight:bold}
    .brand-copy{min-width:0;flex:1}.shop-name{margin:0;color:#f2dfa0;font-size:10px;font-weight:bold;letter-spacing:1px}
    .brand-copy h1{margin:2mm 0 1mm;color:#fff;font-size:16px}.brand-subtitle{margin:0;color:#dce8e4;font-size:8px}
    .page-count{align-self:flex-end;padding-bottom:1mm;color:#e4d59e;font-size:9px}
    .gold-rule{height:1mm;margin:4mm 0;background:#c39b43}
    .product-content{height:220mm;overflow:hidden}
    .product-title{display:flex;align-items:flex-start;justify-content:space-between;gap:3mm;margin:0 0 4mm}
    .title-copy{min-width:0;flex:1}.product-title h2{display:-webkit-box;overflow:hidden;margin:0;color:#173f35;font-size:20px;line-height:1.2;-webkit-box-orient:vertical;-webkit-line-clamp:2}
    .meta{margin:2mm 0 0;color:#6b7280;font-size:9px}
    .status{flex-shrink:0;padding:2mm 3mm;border-radius:10mm;background:#ecfdf3;color:#047857;font-size:8px;font-weight:bold}
    .product-image{display:flex;width:100%;height:88mm;align-items:center;justify-content:center;overflow:hidden;border:1px solid #e2dccf;border-radius:3mm;background:#fff}
    .product-image img{max-width:100%;max-height:100%;object-fit:contain}
    .image-empty{color:#6b7280;font-size:10px}
    .description{display:-webkit-box;overflow:hidden;max-height:20mm;margin:4mm 0;color:#52645f;font-size:10px;line-height:1.45;-webkit-box-orient:vertical;-webkit-line-clamp:4}
    .prices{display:flex;gap:3mm;margin:3mm 0 4mm}.prices span{min-width:0;flex:1;padding:3mm;border-radius:2mm;background:#f2f4ef}
    .prices small,.prices strong{display:block}.prices small{color:#6b7280;font-size:8px;font-weight:bold;text-transform:uppercase}
    .prices strong{overflow:hidden;margin-top:1mm;color:#173f35;font-size:11px;text-overflow:ellipsis;white-space:nowrap}
    .specifications{max-height:57mm;overflow:hidden;padding:3mm 4mm;border:1px solid #e2dccf;border-radius:3mm;background:#fff}
    .specifications h3{margin:0 0 2mm;color:#07564b;font-size:10px}
    ul{display:grid;grid-template-columns:1fr 1fr;gap:1mm 5mm;margin:0;padding-left:4mm;color:#52645f;font-size:8px;line-height:1.35}
    li{overflow:hidden}.no-specifications{margin:0;color:#6b7280;font-size:9px}
    footer{position:absolute;right:13mm;bottom:7mm;left:13mm;max-height:17mm;overflow:hidden;border-top:1px solid #d6c28a;padding-top:2mm;text-align:center;color:#6b7280;font-size:7px;line-height:1.35}
    footer p{margin:0 0 1mm}
    @media print{.product-page{page-break-after:always;break-after:page}.product-page:last-child{page-break-after:auto;break-after:auto}}
  </style></head><body>${productRows}</body></html>`;
}

async function fetchCatalog(search: string, filters: CatalogFilters) {
  const params: Record<string, string | number> = {
    limit: PRODUCTS_PAGE_SIZE,
    status: 'All',
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  };
  if (search.trim()) params.search = search.trim();
  if (filters.category !== 'all') params.category = filters.category;
  if (filters.purity !== 'all') params.purity = filters.purity;
  if (filters.stockStatus !== 'all') params.stockStatus = filters.stockStatus;
  if (filters.lastPriceUpdate !== 'all') {
    params.lastPriceUpdate = filters.lastPriceUpdate;
  }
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
    purities: Array.isArray(firstPage.filters?.purities)
      ? firstPage.filters.purities
      : [],
    stats: {
      total:
        Number(firstPage.stats?.total ?? firstPage.pagination?.total) ||
        products.length,
      lowStock:
        Number(firstPage.stats?.lowStock) ||
        products.filter(product => product.stock_status?.toLowerCase() === 'low stock')
          .length,
      outOfStock:
        Number(firstPage.stats?.outOfStock) ||
        products.filter(product => product.stock_status?.toLowerCase() === 'out of stock')
          .length,
    },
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
  const [purities, setPurities] = useState<string[]>([]);
  const [stats, setStats] = useState({ total: 0, lowStock: 0, outOfStock: 0 });
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<CatalogFilters>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<CatalogFilters>(DEFAULT_FILTERS);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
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
        const result = await fetchCatalog(search, filters);
        if (!active) return;
        setProducts(result.products);
        setCategories(result.categories);
        setPurities(result.purities);
        setStats(result.stats);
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
  }, [filters, reloadCount, search]);

  const categoryOptions = useMemo<FilterOption[]>(
    () => [
      { value: 'all', label: 'All categories' },
      ...categories.map(value => ({ value, label: value })),
    ],
    [categories],
  );

  const activeFilterCount = [
    filters.category !== 'all',
    filters.purity !== 'all',
    filters.stockStatus !== 'all',
    filters.lastPriceUpdate !== 'all',
    filters.sortBy !== DEFAULT_FILTERS.sortBy,
    filters.sortOrder !== DEFAULT_FILTERS.sortOrder,
  ].filter(Boolean).length;

  const openFilterSheet = () => {
    setDraftFilters(filters);
    setFilterSheetVisible(true);
  };

  const updateDraftFilter = (key: keyof CatalogFilters, value: string) => {
    setDraftFilters(current => ({ ...current, [key]: value }));
  };

  const applyFilters = () => {
    setFilters(draftFilters);
    setFilterSheetVisible(false);
  };

  const generateCatalogPdf = useCallback(async () => {
    const fileName = `product-catalog-${new Date()
      .toISOString()
      .slice(0, 10)}`;
    const pdf = await generatePDF({
      html: catalogPdfHtml(products, receiptSettings, {
        category: filters.category === 'all' ? '' : filters.category,
        search: search.trim(),
      }),
      fileName,
      width: 595,
      height: 842,
      shouldPrintBackgrounds: true,
    });
    if (!pdf.filePath) {
      throw new Error('The product catalog PDF could not be generated.');
    }
    return { fileName, filePath: pdf.filePath };
  }, [filters.category, products, receiptSettings, search]);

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

  const inStockCount = Math.max(
    0,
    stats.total - stats.lowStock - stats.outOfStock,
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

        <DashboardMetricGrid
          metrics={[
            {
              id: 'catalog-total',
              label: 'Total Products',
              value: stats.total,
              icon: Package,
              palette: 'total_products',
              trend: 'Inventory items',
            },
            {
              id: 'catalog-in-stock',
              label: 'In Stock',
              value: inStockCount,
              icon: CheckCircle2,
              palette: 'total_customers',
              trend: 'Available items',
            },
            {
              id: 'catalog-low-stock',
              label: 'Low Stock',
              value: stats.lowStock,
              icon: Activity,
              palette: 'low_stock_products',
              trend: 'Below 10 units',
              trendUp: false,
            },
            {
              id: 'catalog-out-of-stock',
              label: 'Out of Stock',
              value: stats.outOfStock,
              icon: XCircle,
              palette: 'today_collection',
              trend: 'No units available',
              trendUp: false,
            },
          ]}
        />

        {receiptSettingsError ? (
          <Text
            accessibilityRole="alert"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Shop branding could not be loaded. The PDF will use default shop
            details.
          </Text>
        ) : null}

        <FilterSearchBar
          search={search}
          onSearchChange={setSearch}
          searchAccessibilityLabel="Search catalog products"
          searchPlaceholder="Search name or product code"
          onOpenFilters={openFilterSheet}
          activeFilterCount={activeFilterCount}
          testIDPrefix="catalog"
        />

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
      <FilterBottomSheet
        visible={filterSheetVisible}
        title="Product filters"
        description="Choose options, then apply to your catalog."
        onClose={() => setFilterSheetVisible(false)}
        onReset={() => setDraftFilters(DEFAULT_FILTERS)}
        onApply={applyFilters}>
        <FilterChipGroup
          label="Category"
          value={draftFilters.category}
          options={categoryOptions}
          onSelect={value => updateDraftFilter('category', value)}
        />
        <FilterChipGroup
          label="Sort order"
          value={draftFilters.sortOrder}
          options={[
            { value: 'desc', label: 'Newest / highest first' },
            { value: 'asc', label: 'Oldest / lowest first' },
          ]}
          onSelect={value => updateDraftFilter('sortOrder', value)}
        />
        <FilterChipGroup
          label="Purity"
          value={draftFilters.purity}
          options={[
            { value: 'all', label: 'All purities' },
            ...purities.map(value => ({ value, label: value })),
          ]}
          onSelect={value => updateDraftFilter('purity', value)}
        />
        <FilterChipGroup
          label="Stock"
          value={draftFilters.stockStatus}
          options={STOCK_FILTERS}
          onSelect={value => updateDraftFilter('stockStatus', value)}
        />
        <FilterChipGroup
          label="Price update"
          value={draftFilters.lastPriceUpdate}
          options={[
            { value: 'all', label: 'All updates' },
            { value: 'updated', label: 'Updated' },
            { value: 'not-updated', label: 'Not updated' },
          ]}
          onSelect={value => updateDraftFilter('lastPriceUpdate', value)}
        />
        <FilterChipGroup
          label="Sort by"
          value={draftFilters.sortBy}
          options={[
            { value: 'created_at', label: 'Recently added' },
            { value: 'name', label: 'Name' },
            { value: 'product_code', label: 'Product code' },
            { value: 'final_selling_price', label: 'Price' },
            { value: 'total_stock', label: 'Stock' },
            { value: 'updated_at', label: 'Recently updated' },
          ]}
          onSelect={value => updateDraftFilter('sortBy', value)}
        />
      </FilterBottomSheet>
    </View>
  );
}
