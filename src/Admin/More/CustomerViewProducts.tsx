import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  BadgePercent,
  ChevronLeft,
  ChevronRight,
  Package,
  PackageCheck,
  Search,
  Sparkles,
  Star,
} from 'lucide-react-native';
import InnerHeader from '../../Components/InnerHeader';
import api from '../../api';
import {
  FilterChipGroup,
  FilterSearchBar,
} from '../Components/FilterBottomSheet';
import FilterBottomSheet from '../Components/FilterBottomSheet';
import {
  currency,
  inventoryError,
  mediaUrl,
  parseArray,
  type Product,
} from '../Products/inventory';

const PRODUCTS_PAGE_SIZE = 100;
const PRODUCTS_PER_PAGE = 18;
const OFFER_THRESHOLDS = [10, 20, 30, 40];
const RATING_THRESHOLDS = [4, 3, 2, 1];

const PRICE_RANGES = [
  { label: 'Under ₹25K', minimum: 0, maximum: 25_000 },
  { label: '₹25K–₹50K', minimum: 25_000, maximum: 50_000 },
  { label: '₹50K–₹1L', minimum: 50_000, maximum: 100_000 },
  { label: '₹1L–₹5L', minimum: 100_000, maximum: 500_000 },
  { label: '₹5L+', minimum: 500_000, maximum: null },
];

type CustomerProduct = Product & {
  product_id?: number | string;
  final_selling_price?: string | number;
  net_gold_weight?: string | number;
  rating?: string | number;
  discount?: string | number;
  stock?: string | number;
  created_at?: string;
};

type ProductResponse = {
  products?: CustomerProduct[];
  pagination?: { totalPages?: number };
};

type SortOption = 'newest' | 'oldest' | 'price-low' | 'price-high' | 'name';

function priceOf(product: CustomerProduct) {
  return Number(
    product.offer_price ??
      product.final_selling_price ??
      product.final_price ??
      product.mrp ??
      0,
  );
}

function discountOf(product: CustomerProduct) {
  const discount = Number(product.discount) || 0;
  if (discount > 0) return discount;
  const mrp = Number(product.mrp) || 0;
  return mrp > 0
    ? Math.max(0, Math.round(((mrp - priceOf(product)) / mrp) * 100))
    : 0;
}

function stockOf(product: CustomerProduct) {
  return Number(product.total_stock ?? product.stock ?? 0) > 0;
}

function firstImage(product: CustomerProduct) {
  const images = parseArray(product.images);
  if (images.length) return images[0];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const firstVariant = variants[0] as { images?: unknown } | undefined;
  return parseArray(firstVariant?.images)[0];
}

function toggleValue(values: string[], value: string) {
  return values.includes(value)
    ? values.filter(item => item !== value)
    : [...values, value];
}

function SelectionChip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`mb-2 mr-2 rounded-full border px-3 py-2 ${
        selected
          ? 'border-[#07564B] bg-[#07564B]'
          : 'border-[#E2E8E3] bg-white'
      }`}>
      <Text
        className={`text-xs font-bold ${
          selected ? 'text-white' : 'text-[#52645F]'
        }`}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function CustomerViewProducts({
  onBack,
  onProductPress,
}: {
  onBack: () => void;
  onProductPress: (productId: number | string) => void;
}) {
  const [products, setProducts] = useState<CustomerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedMetals, setSelectedMetals] = useState<string[]>([]);
  const [offerThreshold, setOfferThreshold] = useState(0);
  const [minimumRating, setMinimumRating] = useState(0);
  const [availability, setAvailability] = useState('');
  const [minimumPrice, setMinimumPrice] = useState<number | null>(null);
  const [maximumPrice, setMaximumPrice] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [filtersVisible, setFiltersVisible] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setLoading(true);
      setError('');
      try {
        const firstResponse = await api.get<ProductResponse>('/products/mine', {
          params: { page: 1, limit: PRODUCTS_PAGE_SIZE, status: 'All' },
        });
        if (!Array.isArray(firstResponse.data?.products)) {
          throw new Error('The server returned an invalid product list.');
        }

        const totalPages = Math.max(
          1,
          Number(firstResponse.data.pagination?.totalPages) || 1,
        );
        const otherResponses = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            api.get<ProductResponse>('/products/mine', {
              params: {
                page: index + 2,
                limit: PRODUCTS_PAGE_SIZE,
                status: 'All',
              },
            }),
          ),
        );
        const responses = [firstResponse, ...otherResponses];
        const allProducts = responses.flatMap(response => {
          if (!Array.isArray(response.data?.products)) {
            throw new Error('A product page returned an invalid product list.');
          }
          return response.data.products;
        });
        if (active) setProducts(allProducts);
      } catch (requestError) {
        if (!active) return;
        setError(inventoryError(requestError));
        if (__DEV__) {
          console.warn(
            '[CustomerViewProducts] Could not load products:',
            requestError,
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    loadProducts();
    return () => {
      active = false;
    };
  }, [retryKey]);

  const categories = useMemo(
    () =>
      [...new Set(products.map(product => product.category).filter(Boolean))]
        .map(String)
        .sort((first, second) => first.localeCompare(second)),
    [products],
  );
  const metals = useMemo(
    () =>
      [...new Set(products.map(product => product.metal_type).filter(Boolean))]
        .map(String)
        .sort((first, second) => first.localeCompare(second)),
    [products],
  );
  const inStockCount = useMemo(
    () => products.filter(stockOf).length,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = products.filter(product => {
      const matchesSearch =
        !normalizedSearch ||
        [
          product.name,
          product.product_code,
          product.category,
          product.subcategory,
          product.metal_type,
          product.purity,
        ].some(value =>
          String(value || '').toLowerCase().includes(normalizedSearch),
        );
      const matchesCategory =
        !selectedCategories.length ||
        selectedCategories.includes(String(product.category || ''));
      const matchesMetal =
        !selectedMetals.length ||
        selectedMetals.includes(String(product.metal_type || ''));
      const matchesOffer =
        !offerThreshold || discountOf(product) >= offerThreshold;
      const matchesRating =
        !minimumRating || Number(product.rating || 0) >= minimumRating;
      const inStock = stockOf(product);
      const matchesAvailability =
        !availability ||
        (availability === 'in-stock' ? inStock : !inStock);
      const price = priceOf(product);
      const matchesMinimum = minimumPrice === null || price >= minimumPrice;
      const matchesMaximum = maximumPrice === null || price <= maximumPrice;
      return (
        matchesSearch &&
        matchesCategory &&
        matchesMetal &&
        matchesOffer &&
        matchesRating &&
        matchesAvailability &&
        matchesMinimum &&
        matchesMaximum
      );
    });

    return filtered.sort((first, second) => {
      if (sortBy === 'price-low') return priceOf(first) - priceOf(second);
      if (sortBy === 'price-high') return priceOf(second) - priceOf(first);
      if (sortBy === 'name') {
        return String(first.name || '').localeCompare(String(second.name || ''));
      }
      const firstDate = new Date(first.created_at || 0).getTime();
      const secondDate = new Date(second.created_at || 0).getTime();
      return sortBy === 'oldest' ? firstDate - secondDate : secondDate - firstDate;
    });
  }, [
    availability,
    maximumPrice,
    minimumPrice,
    minimumRating,
    offerThreshold,
    products,
    search,
    selectedCategories,
    selectedMetals,
    sortBy,
  ]);

  const totalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE);
  const activePage = Math.min(currentPage, Math.max(totalPages, 1));
  const visibleProducts = filteredProducts.slice(
    (activePage - 1) * PRODUCTS_PER_PAGE,
    activePage * PRODUCTS_PER_PAGE,
  );
  const activeFilterCount =
    Number(Boolean(search.trim())) +
    selectedCategories.length +
    selectedMetals.length +
    Number(Boolean(offerThreshold)) +
    Number(Boolean(minimumRating)) +
    Number(Boolean(availability)) +
    Number(minimumPrice !== null || maximumPrice !== null);
  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = () => {
    setSearch('');
    setSortBy('newest');
    setSelectedCategories([]);
    setSelectedMetals([]);
    setOfferThreshold(0);
    setMinimumRating(0);
    setAvailability('');
    setMinimumPrice(null);
    setMaximumPrice(null);
    setCurrentPage(1);
  };

  const setPriceRange = (range: (typeof PRICE_RANGES)[number]) => {
    const selected =
      minimumPrice === (range.minimum || null) &&
      maximumPrice === range.maximum;
    setMinimumPrice(selected ? null : range.minimum || null);
    setMaximumPrice(selected ? null : range.maximum);
    setCurrentPage(1);
  };

  return (
    <View className="flex-1 bg-[#F4F7F2]">
      <InnerHeader
        title="Customer View Products"
        sectionLabel="More"
        onBack={onBack}
        backAccessibilityLabel="Back to More"
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-10"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setRetryKey(value => value + 1);
            }}
            tintColor="#07564B"
          />
        }>
        <View className="mb-4 overflow-hidden rounded-3xl bg-[#07564B] p-5">
          <View className="absolute -right-8 -top-10 h-40 w-40 rounded-full border-[20px] border-white/10" />
          <View className="flex-row items-center self-start rounded-full border border-white/20 bg-white/10 px-3 py-1.5">
            <Sparkles size={13} color="#F6D98A" />
            <Text className="ml-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#E4F1E9]">
              Storefront preview
            </Text>
          </View>
          <Text className="mt-3 text-2xl font-black text-white">
            Your jewellery catalog
          </Text>
          <Text className="mt-1 text-sm leading-5 text-[#D7EAE1]">
            See how your live products look to customers. Search, sort, and
            explore your catalog.
          </Text>
          <View className="mt-4 flex-row gap-2">
            {[
              { label: 'Products', value: products.length, icon: Package },
              { label: 'In stock', value: inStockCount, icon: PackageCheck },
              { label: 'Matches', value: filteredProducts.length, icon: Search },
            ].map(({ label, value, icon: Icon }) => (
              <View
                key={label}
                className="flex-1 rounded-2xl border border-white/15 bg-white/10 p-3">
                <Icon size={16} color="#F6D98A" />
                <Text className="mt-2 text-lg font-black text-white">
                  {loading ? '—' : value}
                </Text>
                <Text className="text-[10px] font-semibold text-white/70">
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View className="mb-4 rounded-2xl border border-[#E6EBE5] bg-white p-3 shadow-sm">
          <FilterSearchBar
            search={search}
            onSearchChange={value => {
              setSearch(value);
              setCurrentPage(1);
            }}
            searchAccessibilityLabel="Search customer view products"
            searchPlaceholder="Search product, category, metal or code"
            onOpenFilters={() => setFiltersVisible(true)}
            activeFilterCount={activeFilterCount}
            testIDPrefix="customer-products"
          />
          <View className="flex-row items-center">
            <Text className="mr-2 text-xs font-bold text-[#6B7E76]">
              Sort:
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {[
                { value: 'newest', label: 'Newest' },
                { value: 'oldest', label: 'Oldest' },
                { value: 'price-low', label: 'Price ↑' },
                { value: 'price-high', label: 'Price ↓' },
                { value: 'name', label: 'Name A–Z' },
              ].map(option => (
                <SelectionChip
                  key={option.value}
                  label={option.label}
                  selected={sortBy === option.value}
                  onPress={() => {
                    setSortBy(option.value as SortOption);
                    setCurrentPage(1);
                  }}
                  testID={`customer-products-sort-${option.value}`}
                />
              ))}
            </ScrollView>
          </View>
        </View>

        <View className="mb-3 flex-row items-center justify-between rounded-2xl border border-white bg-white/80 px-4 py-3">
          <View>
            <Text className="font-extrabold text-[#173F35]">
              Catalog products
            </Text>
            <Text className="mt-0.5 text-xs text-[#6B7E76]">
              {loading
                ? 'Loading products...'
                : `${filteredProducts.length} ${
                    filteredProducts.length === 1 ? 'product' : 'products'
                  } found`}
            </Text>
          </View>
          {hasActiveFilters ? (
            <Pressable
              accessibilityRole="button"
              onPress={resetFilters}
              className="rounded-lg px-2 py-2">
              <Text className="text-xs font-bold text-[#07564B]">
                Clear filters
              </Text>
            </Pressable>
          ) : null}
        </View>

        {loading && products.length === 0 ? (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Loading products"
            className="items-center rounded-2xl border border-[#E6EBE5] bg-white px-5 py-12">
            <ActivityIndicator size="large" color="#07564B" />
            <Text className="mt-3 text-sm font-semibold text-[#52645F]">
              Loading your catalog...
            </Text>
          </View>
        ) : error ? (
          <View
            accessibilityRole="alert"
            className="items-center rounded-2xl border border-rose-200 bg-white px-5 py-10">
            <Text className="text-center text-sm font-semibold text-rose-700">
              {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading customer view products"
              onPress={() => {
                setLoading(true);
                setRetryKey(value => value + 1);
              }}
              className="mt-4 rounded-xl bg-[#07564B] px-5 py-3">
              <Text className="font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : visibleProducts.length ? (
          <View className="flex-row flex-wrap justify-between">
            {visibleProducts.map(product => {
              const productId = String(product.id ?? product.product_id);
              const image = mediaUrl(firstImage(product));
              const price = priceOf(product);
              const mrp = Number(product.mrp) || 0;
              const discount = discountOf(product);
              const weight = Number(product.gross_weight) > 0
                ? product.gross_weight
                : product.net_gold_weight;
              const weightText =
                weight != null && Number(weight) > 0
                  ? `${Number(weight).toLocaleString('en-IN', {
                      maximumFractionDigits: 3,
                    })} g`
                  : '';
              return (
                <Pressable
                  key={productId}
                  testID={`customer-product-card-${productId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${product.name || 'product'} details`}
                  onPress={() => onProductPress(product.id)}
                  className="mb-3 w-[48.5%] overflow-hidden rounded-2xl border border-[#E6EBE5] bg-white shadow-sm">
                  <View className="h-36 items-center justify-center bg-[#F4F0E7]">
                    {image ? (
                      <Image
                        source={{ uri: image }}
                        accessibilityLabel={product.name || 'Product'}
                        resizeMode="cover"
                        className="h-full w-full"
                      />
                    ) : (
                      <View className="items-center">
                        <PackageCheck size={27} color="#9DB6A9" />
                        <Text className="mt-1 text-[10px] font-semibold text-[#82928A]">
                          Image unavailable
                        </Text>
                      </View>
                    )}
                    <View className="absolute left-2 top-2 max-w-[72%] rounded-full border border-white/70 bg-white/90 px-2.5 py-1">
                      <Text
                        numberOfLines={1}
                        className="text-[9px] font-extrabold uppercase text-[#14534A]">
                        {product.category || 'Jewelry'}
                      </Text>
                    </View>
                    {discount > 0 ? (
                      <View className="absolute right-2 top-2 flex-row items-center rounded-full bg-[#F6D98A] px-2 py-1">
                        <BadgePercent size={11} color="#68480B" />
                        <Text className="ml-0.5 text-[9px] font-black text-[#68480B]">
                          {discount}% OFF
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View className="flex-1 p-3">
                    <Text
                      numberOfLines={2}
                      className="min-h-10 text-sm font-extrabold leading-5 text-[#173F35]">
                      {product.name || 'Unnamed product'}
                    </Text>
                    {product.product_code ? (
                      <Text
                        numberOfLines={1}
                        className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-[#89958F]">
                        {product.product_code}
                      </Text>
                    ) : null}
                    <View className="mt-2 min-h-6 flex-row flex-wrap gap-1">
                      {product.metal_type ? (
                        <Text className="rounded-md bg-[#F1F3F1] px-2 py-1 text-[9px] font-semibold text-[#52645F]">
                          {product.metal_type}
                        </Text>
                      ) : null}
                      {weightText ? (
                        <Text className="rounded-md bg-[#FFF6DF] px-2 py-1 text-[9px] font-semibold text-[#8A6421]">
                          {weightText}
                        </Text>
                      ) : null}
                    </View>
                    {Number(product.rating) > 0 ? (
                      <View className="mt-2 flex-row items-center">
                        <Star size={12} color="#E6A323" fill="#E6A323" />
                        <Text className="ml-1 text-[10px] font-bold text-[#766547]">
                          {Number(product.rating).toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                    <View className="mt-3 border-t border-[#EEF0EC] pt-2">
                      <Text className="text-[9px] font-semibold uppercase tracking-wide text-[#89958F]">
                        Price
                      </Text>
                      <View className="flex-row flex-wrap items-baseline">
                        <Text className="mr-1 text-base font-black text-[#14534A]">
                          {currency(price)}
                        </Text>
                        {mrp > price ? (
                          <Text className="text-[10px] text-[#9AA39E] line-through">
                            {currency(mrp)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View className="items-center rounded-2xl border border-dashed border-[#CDD8D0] bg-white px-5 py-12">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3EF]">
              <Package size={26} color="#14534A" />
            </View>
            <Text className="mt-4 text-base font-extrabold text-[#173F35]">
              {products.length ? 'No matching products found' : 'No products yet'}
            </Text>
            <Text className="mt-1 text-center text-sm text-[#6B7E76]">
              {products.length
                ? 'Try changing or clearing the filters.'
                : 'Products you add will appear here.'}
            </Text>
          </View>
        )}

        {totalPages > 1 ? (
          <View className="mt-3 flex-row items-center justify-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous products page"
              disabled={activePage <= 1}
              onPress={() => setCurrentPage(value => Math.max(1, value - 1))}
              className="h-10 w-10 items-center justify-center rounded-full border border-[#E2E8E3] bg-white disabled:opacity-40">
              <ChevronLeft size={18} color="#07564B" />
            </Pressable>
            <Text className="mx-4 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#52645F]">
              Page {activePage} of {totalPages}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next products page"
              disabled={activePage >= totalPages}
              onPress={() =>
                setCurrentPage(value => Math.min(totalPages, value + 1))
              }
              className="h-10 w-10 items-center justify-center rounded-full border border-[#E2E8E3] bg-white disabled:opacity-40">
              <ChevronRight size={18} color="#07564B" />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <FilterBottomSheet
        visible={filtersVisible}
        title="Catalog filters"
        description="Refine your storefront preview."
        onClose={() => setFiltersVisible(false)}
        onReset={() => {
          resetFilters();
          setFiltersVisible(false);
        }}
        onApply={() => {
          setCurrentPage(1);
          setFiltersVisible(false);
        }}>
        <FilterChipGroup
          label="Sort by"
          value={sortBy}
          options={[
            { value: 'newest', label: 'Newest first' },
            { value: 'oldest', label: 'Oldest first' },
            { value: 'price-low', label: 'Price: low to high' },
            { value: 'price-high', label: 'Price: high to low' },
            { value: 'name', label: 'Name: A to Z' },
          ]}
          onSelect={value => {
            setSortBy(value as SortOption);
            setCurrentPage(1);
          }}
        />
        <Text className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#52645F]">
          Category
        </Text>
        <View className="mb-4 flex-row flex-wrap">
          {categories.length ? (
            categories.map(category => (
              <SelectionChip
                key={category}
                label={category}
                selected={selectedCategories.includes(category)}
                onPress={() => {
                  setSelectedCategories(values => toggleValue(values, category));
                  setCurrentPage(1);
                }}
              />
            ))
          ) : (
            <Text className="mb-4 text-xs text-[#81786B]">
              {loading ? 'Loading categories...' : 'No categories found.'}
            </Text>
          )}
        </View>
        <Text className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#52645F]">
          Metal
        </Text>
        <View className="mb-4 flex-row flex-wrap">
          {metals.length ? (
            metals.map(metal => (
              <SelectionChip
                key={metal}
                label={metal}
                selected={selectedMetals.includes(metal)}
                onPress={() => {
                  setSelectedMetals(values => toggleValue(values, metal));
                  setCurrentPage(1);
                }}
              />
            ))
          ) : (
            <Text className="mb-4 text-xs text-[#81786B]">
              {loading ? 'Loading metals...' : 'No metals found.'}
            </Text>
          )}
        </View>
        <FilterChipGroup
          label="Offer percentage"
          value={String(offerThreshold)}
          options={[
            { value: '0', label: 'Any offer' },
            ...OFFER_THRESHOLDS.map(value => ({
              value: String(value),
              label: `${value}% and above`,
            })),
          ]}
          onSelect={value => {
            setOfferThreshold(Number(value));
            setCurrentPage(1);
          }}
        />
        <FilterChipGroup
          label="Price range"
          value={
            PRICE_RANGES.find(
              range =>
                minimumPrice === (range.minimum || null) &&
                maximumPrice === range.maximum,
            )?.label || ''
          }
          options={PRICE_RANGES.map(range => ({
            value: range.label,
            label: range.label,
          }))}
          onSelect={value => {
            const range = PRICE_RANGES.find(item => item.label === value);
            if (range) setPriceRange(range);
          }}
        />
        <FilterChipGroup
          label="Rating"
          value={String(minimumRating)}
          options={[
            { value: '0', label: 'Any rating' },
            ...RATING_THRESHOLDS.map(value => ({
              value: String(value),
              label: `${value} stars & above`,
            })),
          ]}
          onSelect={value => {
            setMinimumRating(Number(value));
            setCurrentPage(1);
          }}
        />
        <FilterChipGroup
          label="Availability"
          value={availability}
          options={[
            { value: '', label: 'All products' },
            { value: 'in-stock', label: 'In stock' },
            { value: 'out-of-stock', label: 'Out of stock' },
          ]}
          onSelect={value => {
            setAvailability(value);
            setCurrentPage(1);
          }}
        />
      </FilterBottomSheet>
    </View>
  );
}
