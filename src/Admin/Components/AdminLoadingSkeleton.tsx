import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

type SkeletonVariant =
  | 'dashboard'
  | 'list'
  | 'grid'
  | 'products'
  | 'productNames'
  | 'customerProducts'
  | 'customerDirectory'
  | 'customerProductDetail'
  | 'customerDetails'
  | 'detail'
  | 'form'
  | 'compact';

type Props = {
  variant?: SkeletonVariant;
  count?: number;
  className?: string;
};

type BlockProps = {
  opacity: Animated.Value;
  className: string;
};

function SkeletonBlock({ opacity, className }: BlockProps) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{ opacity }}
      className={`rounded-md bg-[#E5EAE6] ${className}`}
    />
  );
}

function ListCard({ opacity }: { opacity: Animated.Value }) {
  return (
    <View className="mb-3 rounded-2xl border border-[#E8D596] bg-white p-4">
      <View className="flex-row items-center">
        <SkeletonBlock opacity={opacity} className="mr-3 h-11 w-11 rounded-full" />
        <View className="flex-1">
          <SkeletonBlock opacity={opacity} className="h-4 w-2/3" />
          <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-1/2" />
        </View>
        <SkeletonBlock opacity={opacity} className="h-5 w-16" />
      </View>
      <SkeletonBlock opacity={opacity} className="mt-4 h-3 w-full" />
      <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-4/5" />
    </View>
  );
}

function GridCard({ opacity }: { opacity: Animated.Value }) {
  return (
    <View className="mb-3 w-[48%] overflow-hidden rounded-xl border border-[#E8D596] bg-white">
      <SkeletonBlock opacity={opacity} className="h-24 w-full rounded-none" />
      <View className="p-3">
        <SkeletonBlock opacity={opacity} className="h-4 w-4/5" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-3/5" />
        <SkeletonBlock opacity={opacity} className="mt-3 h-8 w-full" />
      </View>
    </View>
  );
}

function ProductRowCard({ opacity }: { opacity: Animated.Value }) {
  return (
    <View
      testID="products-loading-card"
      className="mb-3 flex-row rounded-2xl border border-[#E6E9E3] bg-white p-3 shadow-sm">
      <SkeletonBlock opacity={opacity} className="h-24 w-24 rounded-xl" />
      <View className="ml-3 flex-1 justify-between">
        <View>
          <SkeletonBlock opacity={opacity} className="h-4 w-4/5" />
          <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-3/5" />
          <SkeletonBlock opacity={opacity} className="mt-2 h-4 w-2/5" />
        </View>
        <View className="mt-2 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <SkeletonBlock opacity={opacity} className="h-6 w-20 rounded-full" />
            <SkeletonBlock opacity={opacity} className="ml-2 h-3 w-10" />
          </View>
          <View className="flex-row gap-2">
            {[0, 1, 2].map(index => (
              <SkeletonBlock
                key={index}
                opacity={opacity}
                className="h-8 w-8 rounded-lg"
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function ProductNameRowCard({ opacity }: { opacity: Animated.Value }) {
  return (
    <View
      testID="product-names-loading-card"
      className="mb-3 flex-row rounded-2xl border border-[#E6E9E3] bg-white p-3 shadow-sm">
      <View className="min-w-0 flex-1 justify-center pr-2">
        <SkeletonBlock opacity={opacity} className="h-4 w-3/4" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-1/2" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-6 w-20 rounded-full" />
      </View>
      <View className="ml-2 w-[104px] shrink-0 items-end justify-between py-0.5">
        <SkeletonBlock opacity={opacity} className="h-8 w-8 rounded-lg" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-8 w-full rounded-lg" />
      </View>
    </View>
  );
}

function CustomerDirectoryCardSkeleton({ opacity }: { opacity: Animated.Value }) {
  return (
    <View className="mb-3 overflow-hidden rounded-2xl border border-[#DDE8E1] bg-white">
      <View className="flex-row items-center bg-[#F1F7F3] p-3">
        <SkeletonBlock opacity={opacity} className="mr-3 h-12 w-12 rounded-full" />
        <View className="mr-2 flex-1">
          <SkeletonBlock opacity={opacity} className="h-4 w-3/4" />
          <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-1/2" />
        </View>
        <View className="items-end rounded-xl border border-[#E8D596] bg-white px-2.5 py-1.5">
          <SkeletonBlock opacity={opacity} className="h-2 w-14" />
          <SkeletonBlock opacity={opacity} className="mt-1 h-3 w-20" />
        </View>
      </View>
      <View className="p-3">
        <SkeletonBlock opacity={opacity} className="mb-3 h-3 w-2/3" />
        <View className="flex-row gap-2">
          <SkeletonBlock opacity={opacity} className="h-6 w-24 rounded-full" />
          <SkeletonBlock opacity={opacity} className="h-6 w-20 rounded-full" />
        </View>
        <View className="mt-3 flex-row items-center justify-between border-t border-[#E6E9E3] pt-3">
          <View>
            <SkeletonBlock opacity={opacity} className="h-3 w-16" />
            <SkeletonBlock opacity={opacity} className="mt-1 h-2 w-20" />
          </View>
          <SkeletonBlock opacity={opacity} className="h-10 w-28 rounded-xl" />
        </View>
      </View>
    </View>
  );
}

function CustomerProductCard({
  opacity,
  index,
}: {
  opacity: Animated.Value;
  index: number;
}) {
  return (
    <View
      testID={`customer-products-loading-card-${index}`}
      className="mb-3 w-[48.5%] self-start overflow-hidden rounded-2xl border border-[#E6EBE5] bg-white">
      <SkeletonBlock opacity={opacity} className="h-28 w-full rounded-none" />
      <View className="h-[76px] justify-between bg-[#FFFCF5] px-2.5 py-2">
        <SkeletonBlock opacity={opacity} className="h-4 w-4/5" />
        <SkeletonBlock opacity={opacity} className="h-3 w-1/2" />
        <View className="flex-row gap-1">
          <SkeletonBlock opacity={opacity} className="h-5 w-12 rounded-full" />
          <SkeletonBlock opacity={opacity} className="h-5 w-10 rounded-full" />
        </View>
      </View>
      <View className="h-9 flex-row">
        <View className="w-[70px] justify-center bg-[#F4F0E7] px-2">
          <SkeletonBlock opacity={opacity} className="h-3 w-4/5" />
          <SkeletonBlock opacity={opacity} className="mt-1 h-3 w-3/5" />
        </View>
        <View className="flex-1 justify-center bg-[#064522] pl-4 pr-2">
          <SkeletonBlock opacity={opacity} className="h-4 w-4/5" />
        </View>
      </View>
    </View>
  );
}

function CustomerProductDetailSkeleton({
  opacity,
}: {
  opacity: Animated.Value;
}) {
  return (
    <>
      <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-white p-3">
        <SkeletonBlock
          opacity={opacity}
          className="aspect-square w-full rounded-xl"
        />
      </View>
      <View className="mb-4 rounded-2xl border border-[#EADFCe] bg-[#FFFAF0] p-5">
        <View className="flex-row gap-2">
          <SkeletonBlock opacity={opacity} className="h-6 w-20 rounded-full" />
          <SkeletonBlock opacity={opacity} className="h-6 w-24 rounded-full" />
        </View>
        <SkeletonBlock opacity={opacity} className="mt-4 h-7 w-4/5" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-4 w-3/5" />
        <SkeletonBlock opacity={opacity} className="mt-4 h-4 w-2/5" />
        <SkeletonBlock opacity={opacity} className="mt-5 h-8 w-1/2" />
        <SkeletonBlock opacity={opacity} className="mt-5 h-3 w-full" />
        <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-4/5" />
      </View>
      {[0, 1, 2, 3].map(index => (
        <View
          key={index}
          className="mb-4 rounded-2xl border border-[#EADFCe] bg-white p-4">
          <SkeletonBlock opacity={opacity} className="h-5 w-2/5" />
          {[0, 1, 2].map(row => (
            <View
              key={row}
              className="mt-4 flex-row justify-between border-b border-[#F3EEE5] pb-3">
              <SkeletonBlock opacity={opacity} className="h-3 w-1/3" />
              <SkeletonBlock opacity={opacity} className="h-3 w-2/5" />
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

function CustomerDetailsSkeleton({ opacity }: { opacity: Animated.Value }) {
  return (
    <View testID="customer-details-loading-content">
      <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-4">
        <View className="flex-row items-center">
          <SkeletonBlock opacity={opacity} className="mr-3 h-14 w-14 rounded-2xl" />
          <View className="flex-1">
            <SkeletonBlock opacity={opacity} className="h-3 w-2/5" />
            <SkeletonBlock opacity={opacity} className="mt-2 h-5 w-3/5" />
            <SkeletonBlock opacity={opacity} className="mt-1 h-3 w-1/2" />
          </View>
        </View>
        <View className="mt-4 flex-row items-center justify-between border-t border-[#E8D596] pt-3">
          <SkeletonBlock opacity={opacity} className="h-4 w-2/5" />
          <SkeletonBlock opacity={opacity} className="h-6 w-20 rounded-full" />
        </View>
        <SkeletonBlock opacity={opacity} className="mt-4 h-11 w-full rounded-xl" />
      </View>

      <View
        testID="customer-details-loading-summary"
        className="mb-1 flex-row flex-wrap justify-between">
        {[0, 1, 2, 3].map(index => (
          <View
            key={index}
            className="mb-3 w-[48%] rounded-2xl border border-[#E8D596] bg-white p-4">
            <SkeletonBlock opacity={opacity} className="h-3 w-3/5" />
            <SkeletonBlock opacity={opacity} className="mt-3 h-7 w-4/5" />
            <SkeletonBlock opacity={opacity} className="mt-3 h-3 w-2/5" />
          </View>
        ))}
      </View>

      <View className="mb-4 flex-row rounded-2xl border border-[#E6E9E3] bg-white p-1.5">
        {[0, 1, 2, 3].map(index => (
          <SkeletonBlock
            key={index}
            opacity={opacity}
            className={`mr-1 h-10 ${index === 0 ? 'w-20' : 'w-16'} rounded-xl`}
          />
        ))}
      </View>

      <View
        testID="customer-details-loading-fields"
        className="mb-4 rounded-2xl border border-[#E6E9E3] bg-[#F4F7F4] p-4">
        <SkeletonBlock opacity={opacity} className="mb-4 h-5 w-3/5" />
        {[0, 1, 2, 3, 4, 5].map(index => (
          <View
            key={index}
            className="mb-3 flex-row items-center justify-between border-b border-[#E6E9E3] pb-3">
            <SkeletonBlock opacity={opacity} className="h-3 w-1/3" />
            <SkeletonBlock opacity={opacity} className="h-3 w-2/5" />
          </View>
        ))}
      </View>
    </View>
  );
}

export default function AdminLoadingSkeleton({
  variant = 'list',
  count = 4,
  className = '',
}: Props) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: 0.72,
      duration: 400,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  const placeholders = Array.from(
    { length: Math.max(1, count) },
    (_, index) => index,
  );

  return (
    <View
      accessible
      accessibilityLabel={
        variant === 'customerDirectory'
          ? 'Loading customer directory'
          : variant === 'customerProducts'
          ? 'Loading customer products'
          : variant === 'customerProductDetail'
            ? 'Loading customer product details'
            : variant === 'customerDetails'
              ? 'Loading customer details'
            : 'Loading admin page'
      }
      testID={
        variant === 'products'
          ? 'products-loading-skeleton'
          : variant === 'productNames'
            ? 'product-names-loading-skeleton'
          : variant === 'customerDirectory'
            ? 'user-management-loading-skeleton'
          : variant === 'customerProducts'
            ? 'customer-products-loading-skeleton'
            : variant === 'customerProductDetail'
              ? 'customer-product-detail-loading-skeleton'
                : variant === 'customerDetails'
                  ? 'customer-details-loading-skeleton'
              : undefined
      }
      className={`w-full ${className}`}
    >
      {variant === 'dashboard' ? (
        <>
          <View className="mb-4 flex-row flex-wrap justify-between">
            {[0, 1, 2, 3].map(index => (
              <View
                key={index}
                className="mb-3 w-[48%] rounded-2xl border border-[#E8D596] bg-white p-4"
              >
                <SkeletonBlock opacity={opacity} className="h-3 w-3/5" />
                <SkeletonBlock opacity={opacity} className="mt-3 h-7 w-4/5" />
                <SkeletonBlock opacity={opacity} className="mt-3 h-3 w-2/5" />
              </View>
            ))}
          </View>
          <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-4">
            <SkeletonBlock opacity={opacity} className="h-4 w-2/5" />
            <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-3/5" />
            <SkeletonBlock opacity={opacity} className="mt-5 h-36 w-full" />
          </View>
          {placeholders.slice(0, 2).map(index => (
            <ListCard key={index} opacity={opacity} />
          ))}
        </>
      ) : variant === 'customerDirectory' ? (
        <>
          <View
            testID="user-management-loading-metrics"
            className="mb-4 flex-row flex-wrap gap-3">
            {[0, 1, 2, 3, 4, 5].map(index => (
              <View
                key={index}
                className="min-h-[104px] flex-1 basis-[45%] justify-between rounded-[20px] border border-[#E8D596] bg-[#F2F0E7] p-3">
                <View className="flex-row items-center">
                  <SkeletonBlock opacity={opacity} className="mr-2 h-10 w-10 rounded-full" />
                  <View className="flex-1">
                    <SkeletonBlock opacity={opacity} className="h-3 w-3/4" />
                    <SkeletonBlock opacity={opacity} className="mt-2 h-5 w-1/2" />
                  </View>
                </View>
                <SkeletonBlock opacity={opacity} className="mt-3 h-4 w-3/4 rounded-full" />
              </View>
            ))}
          </View>
          <View
            testID="user-management-loading-search"
            className="mb-4 h-12 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4 shadow-sm">
            <SkeletonBlock opacity={opacity} className="h-4 w-4 rounded-full" />
            <SkeletonBlock opacity={opacity} className="ml-3 h-4 flex-1" />
            <SkeletonBlock opacity={opacity} className="ml-2 h-10 w-10 rounded-xl" />
          </View>
          <View className="mb-3 flex-row items-center justify-between">
            <SkeletonBlock opacity={opacity} className="h-5 w-32" />
            <SkeletonBlock opacity={opacity} className="h-3 w-20" />
          </View>
          {placeholders.slice(0, 3).map(index => (
            <CustomerDirectoryCardSkeleton key={index} opacity={opacity} />
          ))}
        </>
      ) : variant === 'grid' ? (
        <View className="flex-row flex-wrap justify-between">
          {placeholders.map(index => (
            <GridCard key={index} opacity={opacity} />
          ))}
        </View>
      ) : variant === 'products' ? (
        <>
          <View className="mb-4 flex-row flex-wrap gap-3">
            {[0, 1, 2, 3].map(index => (
              <View
                key={index}
                testID="products-loading-metric"
                className="min-h-[104px] flex-1 basis-[45%] justify-between rounded-[20px] border border-[#E8D596] bg-[#F2F0E7] p-3">
                <View className="flex-row items-center">
                  <SkeletonBlock
                    opacity={opacity}
                    className="mr-2 h-10 w-10 rounded-full"
                  />
                  <View className="flex-1">
                    <SkeletonBlock opacity={opacity} className="h-3 w-3/4" />
                    <SkeletonBlock opacity={opacity} className="mt-2 h-5 w-1/2" />
                  </View>
                </View>
                <SkeletonBlock opacity={opacity} className="mt-3 h-4 w-3/4 rounded-full" />
              </View>
            ))}
          </View>
          <View
            testID="products-loading-search"
            className="mb-3 h-12 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4 shadow-sm">
            <SkeletonBlock opacity={opacity} className="h-4 w-4 rounded-full" />
            <SkeletonBlock opacity={opacity} className="ml-3 h-4 flex-1" />
            <SkeletonBlock opacity={opacity} className="ml-2 h-10 w-10 rounded-xl" />
          </View>
          {placeholders.slice(0, 3).map(index => (
            <ProductRowCard key={index} opacity={opacity} />
          ))}
          <View
            testID="products-loading-pagination"
            className="mt-2 flex-row items-center justify-between">
            <SkeletonBlock opacity={opacity} className="h-3 w-16" />
            <View className="flex-row gap-2">
              <SkeletonBlock opacity={opacity} className="h-10 w-10 rounded-full" />
              <SkeletonBlock opacity={opacity} className="h-10 w-10 rounded-full" />
            </View>
          </View>
        </>
      ) : variant === 'productNames' ? (
        <>
          <View
            testID="product-names-loading-metrics"
            className="mb-4 flex-row flex-wrap gap-3">
            {[0, 1, 2, 3].map(index => (
              <View
                key={index}
                testID="product-names-loading-metric"
                className="min-h-[104px] flex-1 basis-[45%] justify-between rounded-[20px] border border-[#E8D596] bg-[#F2F0E7] p-3">
                <View className="flex-row items-center">
                  <SkeletonBlock
                    opacity={opacity}
                    className="mr-2 h-10 w-10 rounded-full"
                  />
                  <View className="flex-1">
                    <SkeletonBlock opacity={opacity} className="h-3 w-3/4" />
                    <SkeletonBlock opacity={opacity} className="mt-2 h-5 w-1/2" />
                  </View>
                </View>
                <SkeletonBlock opacity={opacity} className="mt-3 h-4 w-3/4 rounded-full" />
              </View>
            ))}
          </View>
          <View
            testID="product-names-loading-search"
            className="mb-3 h-12 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4 shadow-sm">
            <SkeletonBlock opacity={opacity} className="h-4 w-4 rounded-full" />
            <SkeletonBlock opacity={opacity} className="ml-3 h-4 flex-1" />
            <SkeletonBlock opacity={opacity} className="ml-2 h-10 w-10 rounded-xl" />
          </View>
          <View
            testID="product-names-loading-actions"
            className="mb-4 rounded-[26px] border border-[#F2E6CB] bg-[#FFFAED] p-4">
            <SkeletonBlock opacity={opacity} className="mb-4 h-6 w-2/5" />
            <View className="flex-row gap-2">
              {[0, 1, 2].map(index => (
                <SkeletonBlock
                  key={index}
                  opacity={opacity}
                  className="h-10 flex-1 rounded-xl"
                />
              ))}
            </View>
          </View>
          {placeholders.map(index => (
            <ProductNameRowCard key={index} opacity={opacity} />
          ))}
          <View
            testID="product-names-loading-pagination"
            className="mt-1 flex-row items-center justify-between">
            <SkeletonBlock opacity={opacity} className="h-10 w-10 rounded-full" />
            <SkeletonBlock opacity={opacity} className="h-3 w-32" />
            <SkeletonBlock opacity={opacity} className="h-10 w-10 rounded-full" />
          </View>
        </>
      ) : variant === 'customerProducts' ? (
        <>
          <View className="mb-4 flex-row flex-wrap gap-3">
            {[0, 1, 2, 3].map(index => (
              <View
                key={index}
                testID="customer-products-loading-metric"
                className="min-h-[104px] flex-1 basis-[45%] justify-between rounded-[20px] border border-[#E8D596] bg-[#F2F0E7] p-3">
                <View className="flex-row items-center">
                  <SkeletonBlock
                    opacity={opacity}
                    className="mr-2 h-10 w-10 rounded-full"
                  />
                  <View className="flex-1">
                    <SkeletonBlock opacity={opacity} className="h-3 w-3/4" />
                    <SkeletonBlock opacity={opacity} className="mt-2 h-5 w-1/2" />
                  </View>
                </View>
                <SkeletonBlock opacity={opacity} className="mt-3 h-4 w-3/4 rounded-full" />
              </View>
            ))}
          </View>
          <View
            testID="customer-products-loading-search"
            className="mb-3 h-12 flex-row items-center rounded-2xl border border-[#E8D596] bg-white px-4 shadow-sm">
            <SkeletonBlock opacity={opacity} className="h-4 w-4 rounded-full" />
            <SkeletonBlock opacity={opacity} className="ml-3 h-4 flex-1" />
            <SkeletonBlock opacity={opacity} className="ml-2 h-10 w-10 rounded-xl" />
          </View>
          <View className="flex-row flex-wrap justify-between">
            {placeholders.map(index => (
              <CustomerProductCard key={index} opacity={opacity} index={index} />
            ))}
          </View>
        </>
      ) : variant === 'customerProductDetail' ? (
        <View testID="customer-product-detail-loading-content">
          <CustomerProductDetailSkeleton opacity={opacity} />
        </View>
      ) : variant === 'customerDetails' ? (
        <CustomerDetailsSkeleton opacity={opacity} />
      ) : variant === 'detail' ? (
        <>
          <View className="mb-4 rounded-2xl border border-[#E8D596] bg-white p-4">
            <SkeletonBlock opacity={opacity} className="h-6 w-3/5" />
            <SkeletonBlock opacity={opacity} className="mt-3 h-4 w-2/5" />
          </View>
          {placeholders.slice(0, 3).map(index => (
            <ListCard key={index} opacity={opacity} />
          ))}
        </>
      ) : variant === 'form' ? (
        <View className="rounded-2xl border border-[#E8D596] bg-white p-4">
          {placeholders.map(index => (
            <View key={index} className="mb-5">
              <SkeletonBlock opacity={opacity} className="mb-2 h-3 w-1/3" />
              <SkeletonBlock opacity={opacity} className="h-12 w-full rounded-xl" />
            </View>
          ))}
          <SkeletonBlock opacity={opacity} className="mt-2 h-12 w-full rounded-xl" />
        </View>
      ) : variant === 'compact' ? (
        <View className="rounded-2xl border border-[#E8D596] bg-white p-4">
          <SkeletonBlock opacity={opacity} className="h-4 w-2/5" />
          <SkeletonBlock opacity={opacity} className="mt-3 h-3 w-4/5" />
          <SkeletonBlock opacity={opacity} className="mt-2 h-3 w-3/5" />
        </View>
      ) : (
        <>
          <SkeletonBlock opacity={opacity} className="mb-3 h-11 w-full rounded-xl" />
          {placeholders.map(index => (
            <ListCard key={index} opacity={opacity} />
          ))}
        </>
      )}
    </View>
  );
}
