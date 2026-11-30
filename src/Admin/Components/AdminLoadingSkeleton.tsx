import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

type SkeletonVariant =
  | 'dashboard'
  | 'list'
  | 'grid'
  | 'products'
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
      accessibilityLabel="Loading admin page"
      testID={variant === 'products' ? 'products-loading-skeleton' : undefined}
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
