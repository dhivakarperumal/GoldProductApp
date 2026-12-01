import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  Clock3,
  CreditCard,
  IndianRupee,
  RefreshCw,
  LayoutGrid,
  ShieldCheck,
  Store,
  Users,
  XCircle,
} from 'lucide-react-native';
import api from '../../api';
import type { SuperAdminTab } from '../Navigation/Bottombar';

type DashboardStats = {
  totalGoldShops?: number;
  activeGoldShops?: number;
  pendingGoldShops?: number;
  rejectedGoldShops?: number;
  totalUsers?: number;
  activeSubscriptions?: number;
  expiredSubscriptions?: number;
  totalRevenue?: number;
  changes?: {
    totalGoldShops?: number;
    totalUsers?: number;
    activeSubscriptions?: number;
    totalRevenue?: number;
  };
};

type AnalyticsItem = {
  label?: string;
  revenue?: number;
  registrations?: number;
  subscriptions?: number;
};

type DashboardAnalytics = {
  monthlyRevenue?: AnalyticsItem[];
  shopRegistrations?: AnalyticsItem[];
  subscriptionGrowth?: AnalyticsItem[];
  shopStatus?: {
    active?: number;
    expired?: number;
  };
};

type HomeProps = {
  onNavigate: (tab: SuperAdminTab) => void;
  todayRegistrationCount?: number | null;
};

const numberFormatter = new Intl.NumberFormat('en-IN');
const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const WELCOME_SLIDE_HEIGHT = 205;
const CHART_GOLD = '#B8860B';
const CHART_GOLD_HIGHLIGHT = '#F4C95D';

type MetricPalette = {
  start: string;
  middle: string;
  end: string;
  glow: string;
  border: string;
};

const DEFAULT_METRIC_PALETTE: MetricPalette = {
  start: '#064439',
  middle: '#0B7462',
  end: '#042D27',
  glow: '#6EE7B7',
  border: '#E9C46A',
};

const METRIC_PALETTES = {
  todayRegistrations: {
    start: '#04391A',
    middle: '#0B6E33',
    end: '#022611',
    glow: '#6EE7B7',
    border: '#E9C46A',
  },
  todayPayments: {
    start: '#4F2C00',
    middle: '#9B5D06',
    end: '#341B00',
    glow: '#FDE047',
    border: '#FFE082',
  },
  goldShops: {
    start: '#043B3F',
    middle: '#0B7A82',
    end: '#02272B',
    glow: '#5EEAD4',
    border: '#F3CF7A',
  },
  activeShops: {
    start: '#5C1E04',
    middle: '#A84210',
    end: '#3B1102',
    glow: '#FDBA74',
    border: '#F6D365',
  },
  pendingShops: {
    start: '#0A2558',
    middle: '#17489E',
    end: '#06173A',
    glow: '#60A5FA',
    border: '#E9C46A',
  },
  rejectedShops: {
    start: '#5A0B1E',
    middle: '#9E1736',
    end: '#3B0613',
    glow: '#FDA4AF',
    border: '#F3C87A',
  },
  registeredUsers: {
    start: '#1B243B',
    middle: '#334670',
    end: '#101626',
    glow: '#93C5FD',
    border: '#E9C46A',
  },
  activeSubscriptions: {
    start: '#2E1065',
    middle: '#5B21B6',
    end: '#1C0842',
    glow: '#C4B5FD',
    border: '#F3CF7A',
  },
  expiredSubscriptions: {
    start: '#580643',
    middle: '#940F71',
    end: '#38032B',
    glow: '#F472B6',
    border: '#FFE082',
  },
  totalRevenue: {
    start: '#1A1A1D',
    middle: '#323038',
    end: '#101014',
    glow: '#FACC15',
    border: '#FFE082',
  },
} satisfies Record<string, MetricPalette>;

const cardStyles = StyleSheet.create({
  metricCard: {
    borderWidth: 1.4,
    elevation: 5,
    shadowColor: '#D4A437',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  metricIcon: {
    elevation: 3,
    shadowColor: '#FFE082',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 5,
  },
});

function formatCount(value: number | undefined) {
  return numberFormatter.format(value || 0);
}

function formatCurrency(value: number | undefined) {
  return currencyFormatter.format(value || 0);
}

function MetricCardArtwork({
  id,
  palette,
}: {
  id: string;
  palette: MetricPalette;
}) {
  const safeId = id.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  const gradientId = `sa-metric-${safeId}`;
  const glowId = `${gradientId}-glow`;
  const goldGlowId = `${gradientId}-gold`;
  const shineId = `${gradientId}-shine`;

  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      viewBox="0 0 200 170"
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor={palette.start} />
          <Stop offset="52%" stopColor={palette.middle} />
          <Stop offset="100%" stopColor={palette.end} />
        </LinearGradient>
        <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={palette.glow} stopOpacity="0.65" />
          <Stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={goldGlowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#FFF2A6" stopOpacity="0.7" />
          <Stop offset="48%" stopColor="#F5C451" stopOpacity="0.35" />
          <Stop offset="100%" stopColor="#F5C451" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={shineId} x1="0%" y1="100%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#E5970E" stopOpacity="0" />
          <Stop offset="45%" stopColor="#FFD454" stopOpacity="0.5" />
          <Stop offset="62%" stopColor="#FFF8D6" stopOpacity="0.82" />
          <Stop offset="100%" stopColor="#FFF4B0" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect width="200" height="170" rx="16" fill={`url(#${gradientId})`} />
      <Circle cx="18" cy="154" r="64" fill={`url(#${glowId})`} opacity="0.52" />
      <Circle cx="188" cy="20" r="60" fill={`url(#${glowId})`} opacity="0.4" />
      <Circle cx="188" cy="156" r="54" fill={`url(#${goldGlowId})`} opacity="0.65" />
      <Path
        d="M95 178 C134 152 160 120 215 84"
        fill="none"
        stroke={`url(#${shineId})`}
        strokeWidth="22"
        opacity="0.45"
      />
      <Path
        d="M126 178 C154 154 176 130 215 104"
        fill="none"
        stroke="#FFD54B"
        strokeWidth="6"
        opacity="0.5"
      />
      <Path
        d="M142 178 C166 156 186 135 215 116"
        fill="none"
        stroke="#FFF8D6"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <Rect
        x="1"
        y="1"
        width="198"
        height="168"
        rx="15"
        fill="none"
        stroke="#FFE89E"
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />
    </Svg>
  );
}

function MetricCard({
  label,
  value,
  change,
  trend,
  icon: Icon,
  palette = DEFAULT_METRIC_PALETTE,
  footerLabel = 'Current total',
}: {
  label: string;
  value: string;
  change?: number;
  trend?: number[];
  icon: typeof Store;
  palette?: MetricPalette;
  footerLabel?: string;
}) {
  const isPositive = (change || 0) >= 0;
  const showChange = typeof change === 'number';
  const recentTrend = trend?.slice(-6) || [];
  const trendMaximum = Math.max(...recentTrend, 1);

  return (
    <View
      className="relative min-h-[154px] flex-1 basis-[145px] overflow-hidden rounded-2xl p-4"
      style={[
        cardStyles.metricCard,
        { backgroundColor: palette.start, borderColor: palette.border },
      ]}
    >
      <MetricCardArtwork id={label} palette={palette} />
      <View className="relative flex-1 justify-between">
        <View>
          <View className="flex-row items-start justify-between">
            <Text className="flex-1 pr-2 text-[10px] font-extrabold uppercase leading-4 tracking-[0.8px] text-[#E6F0EC]">
              {label}
            </Text>
            <View
              className="h-10 w-10 items-center justify-center rounded-xl border border-[#FFE082]/60 bg-black/25"
              style={cardStyles.metricIcon}
            >
              <Icon size={19} color="#FFE58F" strokeWidth={2.2} />
            </View>
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            className="mt-3 text-[26px] font-black leading-8 tracking-tight text-[#FFF3C4]"
          >
            {value}
          </Text>
        </View>
        <View className="mt-3">
          {showChange ? (
            <View className="self-start flex-row items-center rounded-full border border-white/15 bg-black/25 px-2.5 py-1">
              <View
                className={`h-4 w-4 items-center justify-center rounded-full ${
                  isPositive ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight size={11} color="#FFFFFF" strokeWidth={2.8} />
                ) : (
                  <ArrowDownRight size={11} color="#FFFFFF" strokeWidth={2.8} />
                )}
              </View>
              <Text
                className={`ml-1.5 text-[10px] font-extrabold ${
                  isPositive ? 'text-[#A7F3D0]' : 'text-[#FECACA]'
                }`}
              >
                {change > 0 ? '+' : ''}
                {change.toFixed(1)}%
              </Text>
            </View>
          ) : (
            <View className="self-start flex-row items-center rounded-full border border-white/10 bg-black/20 px-2.5 py-1">
              <View
                className="mr-1.5 h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: palette.glow }}
              />
              <Text className="text-[10px] font-semibold text-[#E2ECE8]">
                {footerLabel}
              </Text>
            </View>
          )}
          {recentTrend.length > 0 ? (
            <View
              accessibilityRole="image"
              accessibilityLabel={`Recent trend for ${label}`}
              className="mt-3 h-7 flex-row items-end gap-1"
            >
              {recentTrend.map((point, index) => (
                <View
                  key={`${label}-trend-${index}`}
                  className={`flex-1 rounded-t-sm ${
                    index === recentTrend.length - 1
                      ? 'bg-[#FFE58F]'
                      : 'bg-[#FFE58F]/45'
                  }`}
                  style={{
                    height: Math.max((point / trendMaximum) * 28, 2),
                  }}
                />
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function MiniBarChart({
  title,
  subtitle,
  values,
  currency = false,
}: {
  title: string;
  subtitle: string;
  values: AnalyticsItem[];
  currency?: boolean;
}) {
  const data = values.slice(-6);
  const numbers = data.map(
    item =>
      Number(
        currency ? item.revenue : item.registrations || item.subscriptions,
      ) || 0,
  );
  const max = Math.max(...numbers, 1);

  return (
    <View className="rounded-2xl border border-[#ECE7D8] bg-white p-4">
      <Text className="text-base font-bold text-[#173F35]">{title}</Text>
      <Text className="mt-1 text-xs text-[#8A8F8B]">{subtitle}</Text>
      <View className="mt-5 h-36 flex-row items-end justify-between">
        {data.length > 0 ? (
          data.map((item, index) => {
            const value = numbers[index];
            const height = Math.max((value / max) * 112, 8);
            return (
              <View
                key={`${item.label || index}-${index}`}
                className="flex-1 items-center"
              >
                <Text className="mb-1 text-[9px] font-bold text-[#6B7280]">
                  {currency ? formatCurrency(value) : formatCount(value)}
                </Text>
                <View
                  className="w-[55%] rounded-t-lg"
                  style={{
                    height,
                    backgroundColor:
                      index === data.length - 1
                        ? CHART_GOLD_HIGHLIGHT
                        : CHART_GOLD,
                  }}
                />
                <Text
                  numberOfLines={1}
                  className="mt-2 text-[9px] text-[#8A8F8B]"
                >
                  {item.label || '—'}
                </Text>
              </View>
            );
          })
        ) : (
          <Text className="m-auto text-sm text-[#9CA3AF]">
            No data available
          </Text>
        )}
      </View>
    </View>
  );
}

export default function Home({
  onNavigate,
  todayRegistrationCount = null,
}: HomeProps) {
  const { width: windowWidth } = useWindowDimensions();
  const bannerWidth = Math.max(windowWidth - 32, 1);
  const bannerRef = useRef<ScrollViewInstance>(null);
  const activeSlideRef = useRef(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [todaySubscriptionPayments, setTodaySubscriptionPayments] = useState<
    number | null
  >(null);
  const [todayPaymentError, setTodayPaymentError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setErrorMessage('');
      const [statsResponse, analyticsResponse] = await Promise.all([
        api.get('/super-admin/dashboard/stats'),
        api.get('/super-admin/dashboard/analytics'),
      ]);

      setStats(statsResponse.data?.data || null);
      setAnalytics(analyticsResponse.data?.data || null);
    } catch (error) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof error.message === 'string'
          ? error.message
          : 'Dashboard data could not be loaded.';
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTodaySubscriptionPayments = useCallback(async () => {
    try {
      const { data } = await api.get('/super-admin/revenue-reports/overview');
      const rawAmount = data?.data?.todayRevenue;
      const amount = Number(rawAmount);
      if (rawAmount == null || !Number.isFinite(amount)) {
        throw new TypeError('Today subscription payment data is invalid.');
      }

      setTodaySubscriptionPayments(amount);
      setTodayPaymentError('');
    } catch (error) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof error.message === 'string'
          ? error.message
          : "Today's subscription payments could not be loaded.";
      setTodayPaymentError(message);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadTodaySubscriptionPayments();
  }, [loadDashboard, loadTodaySubscriptionPayments]);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([
      loadDashboard(),
      loadTodaySubscriptionPayments(),
    ]).finally(() => setRefreshing(false));
  };

  const monthlyRevenue = analytics?.monthlyRevenue || [];
  const shopRegistrations = analytics?.shopRegistrations || [];
  const subscriptionGrowth = analytics?.subscriptionGrowth || [];
  const registrationTrend = shopRegistrations.map(
    item => Number(item.registrations) || 0,
  );
  const subscriptionTrend = subscriptionGrowth.map(
    item => Number(item.subscriptions) || 0,
  );
  const revenueTrend = monthlyRevenue.map(item => Number(item.revenue) || 0);
  const activeShops = analytics?.shopStatus?.active || 0;
  const expiredShops = analytics?.shopStatus?.expired || 0;
  const metrics = [
    {
      label: "Today's registrations",
      value:
        todayRegistrationCount === null
          ? '—'
          : formatCount(todayRegistrationCount),
      footerLabel: 'Today',
      icon: ClipboardList,
      palette: METRIC_PALETTES.todayRegistrations,
    },
    {
      label: "Today's subscription payments",
      value:
        todaySubscriptionPayments === null
          ? '—'
          : formatCurrency(todaySubscriptionPayments),
      footerLabel: 'Paid today',
      icon: CreditCard,
      palette: METRIC_PALETTES.todayPayments,
    },
    {
      label: 'Gold Shops',
      value: formatCount(stats?.totalGoldShops),
      change: stats?.changes?.totalGoldShops,
      trend: registrationTrend,
      icon: Store,
      palette: METRIC_PALETTES.goldShops,
    },
    {
      label: 'Active Shops',
      value: formatCount(stats?.activeGoldShops),
      icon: Building2,
      palette: METRIC_PALETTES.activeShops,
    },
    {
      label: 'Pending Shops',
      value: formatCount(stats?.pendingGoldShops),
      icon: Clock3,
      palette: METRIC_PALETTES.pendingShops,
    },
    {
      label: 'Rejected Shops',
      value: formatCount(stats?.rejectedGoldShops),
      icon: XCircle,
      palette: METRIC_PALETTES.rejectedShops,
    },
    {
      label: 'Registered Users',
      value: formatCount(stats?.totalUsers),
      change: stats?.changes?.totalUsers,
      icon: Users,
      palette: METRIC_PALETTES.registeredUsers,
    },
    {
      label: 'Active Subscriptions',
      value: formatCount(stats?.activeSubscriptions),
      change: stats?.changes?.activeSubscriptions,
      trend: subscriptionTrend,
      icon: ShieldCheck,
      palette: METRIC_PALETTES.activeSubscriptions,
    },
    {
      label: 'Expired Subscriptions',
      value: formatCount(stats?.expiredSubscriptions),
      icon: CalendarDays,
      palette: METRIC_PALETTES.expiredSubscriptions,
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(stats?.totalRevenue),
      change: stats?.changes?.totalRevenue,
      trend: revenueTrend,
      icon: IndianRupee,
      palette: METRIC_PALETTES.totalRevenue,
    },
  ];
  const welcomeSlides = [
    {
      image: require('../../Assert/Images/welcomehome1.png'),
      eyebrow: 'WELCOME TO',
      title: 'Sri Gold Superadmin',
      description: 'Manage your gold retail platform from one place.',
      metricLabel: 'Registered shops',
      metricValue: formatCount(stats?.totalGoldShops),
    },
    {
      image: require('../../Assert/Images/welcomehome2.png'),
      eyebrow: 'SHOP NETWORK',
      title: 'Your shops at a glance',
      description: 'Keep track of active stores and review shop activity.',
      metricLabel: 'Active shops',
      metricValue: formatCount(stats?.activeGoldShops),
    },
    {
      image: require('../../Assert/Images/welcomehome3.png'),
      eyebrow: 'SUBSCRIPTION OVERVIEW',
      title: 'Plans and subscriptions',
      description: 'Monitor your active subscriptions across the platform.',
      metricLabel: 'Active subscriptions',
      metricValue: formatCount(stats?.activeSubscriptions),
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      const nextSlide = (activeSlideRef.current + 1) % welcomeSlides.length;
      activeSlideRef.current = nextSlide;
      setActiveSlide(nextSlide);
      bannerRef.current?.scrollTo({
        x: nextSlide * bannerWidth,
        animated: true,
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [bannerWidth, welcomeSlides.length]);

  const goToWelcomeSlide = (index: number) => {
    activeSlideRef.current = index;
    setActiveSlide(index);
    bannerRef.current?.scrollTo({ x: index * bannerWidth, animated: true });
  };

  return (
    <ScrollView
      testID="super-admin-home"
      className="flex-1 bg-[#F8F7F2]"
      contentContainerClassName="px-4 py-5"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View className="mb-5 overflow-hidden rounded-3xl">
        <ScrollView
          ref={bannerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={event => {
            const index = Math.round(
              event.nativeEvent.contentOffset.x / bannerWidth,
            );
            activeSlideRef.current = index;
            setActiveSlide(index);
          }}
        >
          {welcomeSlides.map((slide, index) => (
            <ImageBackground
              key={slide.eyebrow}
              source={slide.image}
              resizeMode="cover"
              style={{ width: bannerWidth, height: WELCOME_SLIDE_HEIGHT }}
            >
              <View className="h-full flex-row items-start justify-between bg-[#06291F]/50 p-5">
                <View className="flex-1 pr-3">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.7px] text-[#F5C451]">
                    {slide.eyebrow}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="mt-1 text-[21px] font-extrabold text-white"
                  >
                    {slide.title}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="mt-2 text-sm leading-5 text-[#F2F5F3]"
                  >
                    {slide.description}
                  </Text>
                  <View className="mt-3 self-start flex-row items-center rounded-full border border-white/20 bg-white/10 px-3 py-1.5">
                    <Text className="text-[10px] font-medium text-white/80">
                      {slide.metricLabel}
                    </Text>
                    <Text className="ml-2 text-xs font-extrabold text-[#F5C451]">
                      {slide.metricValue}
                    </Text>
                  </View>
                </View>
                {index === 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Refresh dashboard"
                    onPress={onRefresh}
                    disabled={refreshing}
                    className="h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15"
                  >
                    {refreshing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <RefreshCw size={18} color="#FFFFFF" />
                    )}
                  </Pressable>
                ) : null}
              </View>
            </ImageBackground>
          ))}
        </ScrollView>
        <View className="absolute bottom-3 left-0 right-0 flex-row justify-center">
          {welcomeSlides.map((slide, index) => (
            <Pressable
              key={slide.eyebrow}
              accessibilityRole="button"
              accessibilityLabel={`Show welcome slide ${index + 1}`}
              accessibilityState={{ selected: activeSlide === index }}
              onPress={() => goToWelcomeSlide(index)}
              hitSlop={10}
              className={`mx-1 h-1.5 rounded-full ${
                activeSlide === index ? 'w-5 bg-[#F5C451]' : 'w-1.5 bg-white/60'
              }`}
            />
          ))}
        </View>
      </View>

      {errorMessage ? (
        <View className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
          <Text className="text-sm text-[#991B1B]">{errorMessage}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRefresh}
            className="mt-2 self-start"
          >
            <Text className="text-sm font-bold text-[#991B1B]">Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {todayPaymentError ? (
        <View className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2">
          <Text className="text-xs text-[#991B1B]">
            Today&apos;s subscription payments are unavailable:{' '}
            {todayPaymentError}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <View className="mb-5 items-center py-4">
          <ActivityIndicator color="#B8860B" />
        </View>
      ) : null}

      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-base font-extrabold text-[#173F35]">
          At a glance
        </Text>
        <Text className="text-[10px] font-semibold uppercase tracking-[0.8px] text-[#8A8F8B]">
          Portfolio summary
        </Text>
      </View>
      <View className="mb-5 flex-row flex-wrap gap-3">
        {metrics.map(metric => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </View>

      <View className="mb-5 rounded-2xl border border-[#ECE7D8] bg-white p-4">
        <Text className="mb-3 text-base font-bold text-[#173F35]">
          Quick Actions
        </Text>
        <View className="flex-row flex-wrap gap-3">
          {[
            { label: 'Gold Shops', tab: 'G Shops' as const, icon: Store },
            {
              label: 'Subscriptions',
              tab: 'Plans' as const,
              icon: CreditCard,
            },
            {
              label: 'Revenue',
              tab: 'Revenue' as const,
              icon: ChartNoAxesColumn,
            },
            { label: 'More', tab: 'More' as const, icon: LayoutGrid },
          ].map(item => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => onNavigate(item.tab)}
                className="min-h-[88px] flex-1 basis-[145px] items-center justify-center rounded-xl bg-[#F8F7F2] px-2 active:opacity-70"
              >
                <Icon size={22} color="#B8860B" />
                <Text className="mt-2 text-center text-xs font-bold text-[#374151]">
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="mb-5 gap-4">
        <MiniBarChart
          title="Monthly Revenue"
          subtitle="Collected subscription payments"
          values={monthlyRevenue}
          currency
        />
        <MiniBarChart
          title="Gold Shop Registrations"
          subtitle="New shop registrations"
          values={shopRegistrations}
        />
        <MiniBarChart
          title="Subscription Growth"
          subtitle="Subscriptions created"
          values={subscriptionGrowth}
        />
      </View>

      <View className="rounded-2xl border border-[#ECE7D8] bg-white p-4">
        <Text className="text-base font-bold text-[#173F35]">
          Active vs Expired Shops
        </Text>
        <View className="mt-4 flex-row items-center">
          <View className="mr-5 h-28 w-28 items-center justify-center rounded-full border-[14px] border-[#B8860B]">
            <Text className="text-lg font-extrabold text-[#173F35]">
              {formatCount(activeShops + expiredShops)}
            </Text>
            <Text className="text-[9px] text-[#8A8F8B]">Shops</Text>
          </View>
          <View className="flex-1">
            <View className="mb-3 flex-row justify-between">
              <Text className="text-sm text-[#6B7280]">Active</Text>
              <Text className="text-sm font-bold text-[#173F35]">
                {formatCount(activeShops)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-sm text-[#6B7280]">Expired</Text>
              <Text className="text-sm font-bold text-[#173F35]">
                {formatCount(expiredShops)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
