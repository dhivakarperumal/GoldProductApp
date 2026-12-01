import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  RefreshCw,
  Star,
} from 'lucide-react-native';
import api from '../../api';
import InnerHeader from '../../Components/InnerHeader';
import {
  currency,
  inventoryError,
  mediaUrl,
  type Product,
} from '../Products/inventory';

type ProductVariant = Record<string, unknown>;
type DetailField = [string, unknown];

function parseArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [value.trim()];
  }
}

function parseVariants(value: unknown): ProductVariant[] {
  return parseArray(value).filter(
    (variant): variant is ProductVariant =>
      typeof variant === 'object' &&
      variant !== null &&
      !Array.isArray(variant),
  );
}

function displayValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.map(displayValue).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${displayValue(item)}`)
      .filter(Boolean)
      .join(' · ');
  }
  return String(value);
}

function mediaPath(value: unknown): unknown {
  if (typeof value === 'string') return value;
  if (typeof value !== 'object' || value === null) return undefined;
  if ('url' in value) return value.url;
  if ('path' in value) return value.path;
  if ('src' in value) return value.src;
  return undefined;
}

function DetailSection({
  title,
  fields,
}: {
  title: string;
  fields: DetailField[];
}) {
  const visibleFields = fields.filter(([, value]) => displayValue(value));
  if (!visibleFields.length) return null;

  return (
    <View className="mb-4 overflow-hidden rounded-2xl border border-[#EADFCe] bg-white shadow-sm">
      <Text className="border-b border-[#EFE5D4] bg-[#FFFAF0] px-4 py-3 text-base font-extrabold text-[#174A38]">
        {title}
      </Text>
      {visibleFields.map(([label, value]) => (
        <View
          key={label}
          className="flex-row border-b border-[#F3EEE5] px-4 py-3 last:border-b-0">
          <Text className="w-[42%] pr-3 text-xs text-[#887C69]">{label}</Text>
          <Text className="flex-1 text-right text-xs font-semibold text-[#352D22]">
            {displayValue(value)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function CustomerViewProductDetail({
  productId,
  onBack,
}: {
  productId: number | string;
  onBack: () => void;
}) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadProduct = async () => {
      setLoading(true);
      setError('');
      setProduct(null);
      try {
        const response = await api.get<Product>(
          `/products/mine/${productId}`,
          { signal: controller.signal },
        );
        if (
          !response.data ||
          typeof response.data !== 'object' ||
          Array.isArray(response.data)
        ) {
          throw new Error('The server returned invalid product details.');
        }
        if (!controller.signal.aborted) {
          setProduct(response.data);
          setActiveImage(0);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(inventoryError(requestError));
          if (__DEV__) {
            console.warn(
              '[CustomerViewProductDetail] Could not load product:',
              requestError,
            );
          }
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadProduct();
    return () => controller.abort();
  }, [productId, retryKey]);

  const variants = useMemo(
    () => parseVariants(product?.variants),
    [product],
  );
  const images = useMemo(() => {
    if (!product) return [];
    return [
      ...new Set(
        [
          ...parseArray(product.images),
          ...variants.flatMap(variant => parseArray(variant.images)),
        ]
          .map(mediaPath)
          .map(mediaUrl)
          .filter((image): image is string => Boolean(image)),
      ),
    ];
  }, [product, variants]);

  const price = Number(
    product?.offer_price ??
      product?.final_selling_price ??
      product?.mrp ??
      0,
  );
  const mrp = Number(product?.mrp) || 0;
  const explicitDiscount = Number(product?.discount) || 0;
  const discount =
    explicitDiscount ||
    (mrp > 0 ? Math.max(0, Math.round(((mrp - price) / mrp) * 100)) : 0);
  const stock = Number(product?.total_stock ?? product?.stock ?? 0);
  const stockStatus =
    product?.stock_status || (stock > 0 ? 'In Stock' : 'Out of Stock');
  const selectedImage = images[activeImage];
  const highlights = product ? parseArray(product.highlights) : [];
  const specifications = product?.specifications;

  const productFields: DetailField[] = product
    ? [
        ['Product code', product.product_code],
        ['Category', product.category],
        ['Subcategory', product.subcategory],
        ['Product type', product.product_type],
        ['Brand', product.brand],
        ['Metal', product.metal_type],
        ['Purity', product.purity],
        ['Material', product.material],
        ['HUID', product.huid],
      ]
    : [];
  const pricingFields: DetailField[] = product
    ? [
        ['MRP', mrp ? currency(mrp) : ''],
        ['Selling price', currency(price)],
        ['Discount', discount ? `${discount}%` : ''],
        [
          'Gold rate per gram',
          product.gold_rate_per_gram != null
            ? `${currency(product.gold_rate_per_gram)} / g`
            : '',
        ],
        [
          'Gross weight',
          product.gross_weight != null ? `${product.gross_weight} g` : '',
        ],
        [
          'Net gold weight',
          product.net_gold_weight != null
            ? `${product.net_gold_weight} g`
            : '',
        ],
        [
          'Stone weight',
          product.stone_weight != null ? `${product.stone_weight} g` : '',
        ],
        [
          'Making charge',
          product.making_charge != null
            ? String(product.making_charge_type).toLowerCase() === 'percentage'
              ? `${product.making_charge}%`
              : currency(product.making_charge)
            : '',
        ],
        [
          'Stone charges',
          product.stone_charges != null ? currency(product.stone_charges) : '',
        ],
        [
          'Wastage',
          product.wastage != null
            ? String(product.wastage_type).toLowerCase() === 'percentage'
              ? `${product.wastage}%`
              : `${product.wastage} g`
            : '',
        ],
        ['GST', product.gst_rate != null ? `${product.gst_rate}%` : ''],
        ['Price includes GST', product.price_includes_gst],
        ['Stock quantity', stock],
        ['Availability', stockStatus],
      ]
    : [];
  const specificationFields: DetailField[] = product
    ? [
        ['Product size', product.product_size],
        ['Available sizes', parseArray(product.available_sizes)],
        ['Length', product.length],
        ['Width', product.width],
        ['Height', product.height],
        ['Ring size', product.ring_size],
        ['Bangle size', product.bangle_size],
        ['Chain length', product.chain_length],
        ['Saree length', product.saree_length],
        ['Blouse length', product.blouse_length],
        ['Top length', product.top_length],
        ['Bottom length', product.bottom_length],
        ['Dupatta length', product.dupatta_length],
        ['Gown length', product.gown_length],
        ['Sleeve type', product.sleeve_type],
        ['Neck type', product.neck_type],
        ['Fit type', product.fit_type],
        ['Zari color', product.zari_color],
        ['Age', product.age],
        ['Specifications', specifications],
      ]
    : [];
  const careFields: DetailField[] = product
    ? [
        ['Artisan work', product.work_type],
        ['Stone type', product.stone_type],
        ['Warranty', product.warranty],
        ['Care instructions', product.care_instructions],
        ['Wash care', product.wash_care],
        ['Certificate', product.certificate ? 'Available' : ''],
        ['Product status', product.status],
      ]
    : [];

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <InnerHeader
        title={product?.name || 'Product Details'}
        sectionLabel="Storefront preview"
        onBack={onBack}
        backAccessibilityLabel="Back to customer view products"
      />
      {loading ? (
        <View className="flex-1 items-center justify-center px-6">
          <ActivityIndicator size="large" color="#07564B" />
          <Text className="mt-3 text-sm font-semibold text-[#6B7E76]">
            Loading product details...
          </Text>
        </View>
      ) : !product ? (
        <View
          accessibilityRole="alert"
          className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-xl font-extrabold text-[#174A38]">
            Product details unavailable
          </Text>
          <Text className="mt-2 text-center text-sm text-[#746B5D]">
            {error || 'This product could not be found.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLoading(true);
              setRetryKey(value => value + 1);
            }}
            className="mt-5 flex-row items-center rounded-xl bg-[#07564B] px-5 py-3">
            <RefreshCw size={15} color="white" />
            <Text className="ml-2 text-sm font-bold text-white">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-4 pb-8"
          showsVerticalScrollIndicator={false}>
          <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-white p-3 shadow-sm">
            <View className="relative aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#F8F4EB]">
              {selectedImage ? (
                <Image
                  source={{ uri: selectedImage }}
                  accessibilityLabel={product.name || 'Product'}
                  resizeMode="contain"
                  className="h-full w-full"
                />
              ) : (
                <View className="items-center">
                  <ImageIcon size={34} color="#BD913E" />
                  <Text className="mt-2 text-sm text-[#887C69]">
                    No product images
                  </Text>
                </View>
              )}
              {images.length > 1 ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous product image"
                    onPress={() =>
                      setActiveImage(
                        (activeImage + images.length - 1) % images.length,
                      )
                    }
                    className="absolute left-3 top-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow">
                    <ChevronLeft size={20} color="#174A38" />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next product image"
                    onPress={() =>
                      setActiveImage((activeImage + 1) % images.length)
                    }
                    className="absolute right-3 top-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow">
                    <ChevronRight size={20} color="#174A38" />
                  </Pressable>
                  <Text className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#514638]">
                    {activeImage + 1} / {images.length}
                  </Text>
                </>
              ) : null}
            </View>
            {images.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-3">
                {images.map((image, index) => (
                  <Pressable
                    key={`${image}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Show product image ${index + 1}`}
                    accessibilityState={{ selected: activeImage === index }}
                    onPress={() => setActiveImage(index)}
                    className={`mr-2 h-16 w-16 overflow-hidden rounded-lg border-2 bg-white ${
                      activeImage === index
                        ? 'border-[#BD913E]'
                        : 'border-transparent'
                    }`}>
                    <Image
                      source={{ uri: image }}
                      resizeMode="cover"
                      className="h-full w-full"
                    />
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>

          <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-[#FFFAF0] p-5 shadow-sm">
            <View className="flex-row flex-wrap items-center">
              {product.category ? (
                <Text className="mr-2 rounded-full bg-[#F5ECD9] px-3 py-1 text-[10px] font-bold uppercase text-[#765323]">
                  {product.category}
                </Text>
              ) : null}
              <Text
                className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                  stock > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-700'
                }`}>
                {stockStatus}
              </Text>
            </View>
            <Text className="mt-4 text-2xl font-black leading-8 text-[#174A38]">
              {product.name || 'Unnamed product'}
            </Text>
            <Text className="mt-2 text-sm text-[#81786B]">
              {[product.brand, product.metal_type, product.purity]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <View className="mt-4 flex-row flex-wrap items-center">
              {Number(product.rating) > 0 ? (
                <View className="mr-3 flex-row items-center">
                  <Star size={15} color="#E6A323" fill="#E6A323" />
                  <Text className="ml-1 text-sm font-semibold text-[#514638]">
                    {Number(product.rating).toFixed(1)}
                  </Text>
                </View>
              ) : (
                <Text className="mr-3 text-xs text-[#81786B]">
                  No ratings yet
                </Text>
              )}
              {product.total_reviews != null ? (
                <Text className="mr-3 text-xs text-[#81786B]">
                  ({String(product.total_reviews)} reviews)
                </Text>
              ) : null}
              {product.product_code ? (
                <Text className="text-xs text-[#81786B]">
                  Code: {product.product_code}
                </Text>
              ) : null}
            </View>
            <View className="mt-5 flex-row flex-wrap items-center">
              <Text className="mr-2 text-3xl font-extrabold text-[#B42318]">
                {currency(price)}
              </Text>
              {mrp > price ? (
                <Text className="mr-2 text-sm text-[#858B87] line-through">
                  {currency(mrp)}
                </Text>
              ) : null}
              {discount > 0 ? (
                <Text className="rounded-full bg-[#FFF0EE] px-3 py-1 text-xs font-bold text-[#D33627]">
                  {discount}% OFF
                </Text>
              ) : null}
            </View>
            {product.full_description || product.description ? (
              <Text className="mt-5 text-sm leading-6 text-[#59645E]">
                {String(product.full_description || product.description)}
              </Text>
            ) : null}
            {product.gross_weight != null ? (
              <Text className="mt-5 border-t border-[#EADFCe] pt-4 text-sm text-[#514638]">
                <Text className="font-bold">Gross weight: </Text>
                {String(product.gross_weight)} g
              </Text>
            ) : null}
          </View>

          {variants.length ? (
            <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-white p-4 shadow-sm">
              <Text className="text-base font-extrabold text-[#174A38]">
                Available variants
              </Text>
              {variants.map((variant, index) => (
                <View
                  key={`${String(variant.colorName || variant.color || 'variant')}-${index}`}
                  className="mt-3 rounded-xl border border-[#EEE7DC] bg-[#FFFDF8] p-3">
                  <Text className="font-bold text-[#352D22]">
                    {String(
                      variant.colorName ||
                        variant.color ||
                        `Variant ${index + 1}`,
                    )}
                  </Text>
                  {variant.selectedSizes != null ? (
                    <Text className="mt-2 text-xs text-[#70685D]">
                      Sizes: {displayValue(variant.selectedSizes)}
                    </Text>
                  ) : null}
                  {variant.available_sizes != null ? (
                    <Text className="mt-1 text-xs text-[#70685D]">
                      Available sizes: {displayValue(variant.available_sizes)}
                    </Text>
                  ) : null}
                  {variant.total_stock != null ? (
                    <Text className="mt-1 text-xs text-[#70685D]">
                      Stock: {displayValue(variant.total_stock)}
                    </Text>
                  ) : null}
                  {variant.sizesStock != null ? (
                    <Text className="mt-1 text-xs text-[#70685D]">
                      Size stock: {displayValue(variant.sizesStock)}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {highlights.length ? (
            <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-white p-4 shadow-sm">
              <Text className="text-base font-extrabold text-[#174A38]">
                Product highlights
              </Text>
              {highlights.map((highlight, index) => (
                <Text
                  key={`${displayValue(highlight)}-${index}`}
                  className="mt-2 rounded-lg bg-[#FAF7F0] px-3 py-3 text-sm text-[#514638]">
                  {displayValue(highlight)}
                </Text>
              ))}
            </View>
          ) : null}

          <DetailSection title="Product information" fields={productFields} />
          <DetailSection title="Materials & care" fields={careFields} />
          <DetailSection title="Price & availability" fields={pricingFields} />
          <DetailSection title="Specifications" fields={specificationFields} />
        </ScrollView>
      )}
    </View>
  );
}
