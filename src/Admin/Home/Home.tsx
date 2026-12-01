import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ImageBackground,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  CreditCard,
  Gem,
  IndianRupee,
  LayoutDashboard,
  Package,
  Store,
  Users,
  XCircle,
} from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import api from '../../api';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';
import SubscriptionCheckoutModal from '../Components/SubscriptionCheckoutModal';
import type { AdminTab } from '../Navigation/AdminTabBar';

type DashboardMetric = {
  id: string;
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
};

type RecentLoan = {
  id: number | string;
  loan_number?: string;
  customer?: string;
  customer_name?: string;
  jewellery?: string;
  jewellery_type?: string;
  gold_purity?: string;
  principal_amount?: string | number;
  amount?: string | number;
  status?: string;
  loan_status?: string;
  loan_date?: string;
  date?: string;
};

type RevenueTrend = {
  label: string;
  revenue: number;
};

type GoldRate = {
  metal_type: string;
  purity: string;
  rate_per_unit?: string | number;
  rate_per_gram?: string | number;
  rate_unit?: string;
};

type Product = {
  id: number | string;
  name: string;
  cat?: string;
  category?: string;
  price?: string | number | null;
  final_selling_price?: string | number | null;
  offer_price?: string | number | null;
  mrp?: string | number | null;
  total_stock?: number;
  stock_status?: string;
};

type DashboardAccountPlan = {
  account_plan_type?: string;
  plan_name?: string;
  payment_status?: string;
  trial_active?: boolean | number | string;
  trial_days_remaining?: number | string | null;
  trial_end_date?: string;
  account_end_date?: string;
};

type DashboardData = {
  stats: DashboardMetric[];
  loanStatusCounts?: Record<string, number>;
  revenueTrends?: RevenueTrend[];
  goldRates?: GoldRate[];
  recentLoans?: RecentLoan[];
  topProducts?: Product[];
  accountPlan?: DashboardAccountPlan | null;
};

type HomeProps = {
  onNavigate: (tab: AdminTab) => void;
};

const metricIcons = {
  total_customers: Users,
  active_gold_loans: IndianRupee,
  today_collection: CalendarDays,
  gold_stock_value: Gem,
  total_products: Package,
  total_categories: LayoutDashboard,
  completed_loans: CalendarDays,
  low_stock_products: XCircle,
} as const;

type MetricPalette = {
  start: string;
  middle: string;
  end: string;
  glow: string;
  border: string;
};

const metricPalettes: Record<string, MetricPalette> = {
  total_customers: {
    start: '#003D15',
    middle: '#006B29',
    end: '#002E12',
    glow: '#98FF4F',
    border: '#F6D25D',
  },
  active_gold_loans: {
    start: '#542700',
    middle: '#925500',
    end: '#3D1A00',
    glow: '#FFD33F',
    border: '#FFE071',
  },
  today_collection: {
    start: '#650447',
    middle: '#A0006C',
    end: '#3D0759',
    glow: '#FF79D4',
    border: '#FFD66E',
  },
  gold_stock_value: {
    start: '#003C47',
    middle: '#006B78',
    end: '#002A41',
    glow: '#53F2E0',
    border: '#FFD66E',
  },
  total_products: {
    start: '#793100',
    middle: '#B95700',
    end: '#5A2200',
    glow: '#FFD34D',
    border: '#FFE071',
  },
  total_categories: {
    start: '#470862',
    middle: '#79118D',
    end: '#35074F',
    glow: '#FF75DC',
    border: '#FFD66E',
  },
  completed_loans: {
    start: '#043955',
    middle: '#0A5B80',
    end: '#032843',
    glow: '#64DCFF',
    border: '#FFD66E',
  },
  low_stock_products: {
    start: '#60142A',
    middle: '#8B243C',
    end: '#3E0D24',
    glow: '#FF8AA3',
    border: '#FFD66E',
  },
};

const styles = StyleSheet.create({
  metricCard: {
    aspectRatio: 1.75,
    borderWidth: 1.5,
    elevation: 5,
    shadowColor: '#FFC837',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.58,
    shadowRadius: 6,
  },
  metricIcon: {
    elevation: 4,
    shadowColor: '#FFD34D',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 5,
  },
});

function getErrorMessage(
  error: unknown,
  fallback = 'Dashboard data could not be loaded.',
) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return fallback;
}

function formatCurrency(value: string | number | null | undefined) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : '—';
}

function formatDate(value: string | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function getStatusTone(status: string) {
  const normalizedStatus = status.toLowerCase();
  if (
    normalizedStatus.includes('overdue') ||
    normalizedStatus.includes('reject') ||
    normalizedStatus.includes('late')
  ) {
    return {
      dot: 'bg-rose-500',
      badge: 'bg-rose-50',
      text: 'text-rose-700',
    };
  }
  if (
    normalizedStatus.includes('active') ||
    normalizedStatus.includes('verified')
  ) {
    return {
      dot: 'bg-emerald-500',
      badge: 'bg-emerald-50',
      text: 'text-emerald-700',
    };
  }
  if (
    normalizedStatus.includes('complete') ||
    normalizedStatus.includes('closed') ||
    normalizedStatus.includes('paid')
  ) {
    return {
      dot: 'bg-sky-500',
      badge: 'bg-sky-50',
      text: 'text-sky-700',
    };
  }
  if (
    normalizedStatus.includes('pending') ||
    normalizedStatus.includes('process')
  ) {
    return {
      dot: 'bg-amber-500',
      badge: 'bg-amber-50',
      text: 'text-amber-700',
    };
  }
  return {
    dot: 'bg-slate-400',
    badge: 'bg-slate-100',
    text: 'text-slate-600',
  };
}

function getTrialDaysRemaining(accountPlan?: DashboardAccountPlan | null) {
  const configuredValue = accountPlan?.trial_days_remaining;
  const configuredDays =
    typeof configuredValue === 'number'
      ? configuredValue
      : typeof configuredValue === 'string' && configuredValue.trim()
        ? Number(configuredValue)
        : Number.NaN;
  if (Number.isFinite(configuredDays)) return configuredDays;

  const endDate = accountPlan?.trial_end_date || accountPlan?.account_end_date;
  if (!endDate) return Number.NaN;
  const endDateText = endDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDateText)) return Number.NaN;

  const [year, month, day] = endDateText.split('-').map(Number);
  const endDay = Date.UTC(year, month - 1, day) / 86_400_000;
  if (
    new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !==
    endDateText
  ) {
    return Number.NaN;
  }

  const today = new Date();
  const todayDay =
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) /
    86_400_000;
  return endDay - todayDay + 1;
}

function MetricCardArtwork({
  id,
  palette,
}: {
  id: string;
  palette: MetricPalette;
}) {
  const gradientId = `metric-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const glowId = `${gradientId}-glow`;
  const goldGlowId = `${gradientId}-gold-glow`;
  const shineId = `${gradientId}-shine`;

  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      viewBox="0 0 220 112"
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor={palette.start} />
          <Stop offset="48%" stopColor={palette.middle} />
          <Stop offset="100%" stopColor={palette.end} />
        </LinearGradient>
        <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={palette.glow} stopOpacity="0.8" />
          <Stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={goldGlowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#FFF3A6" stopOpacity="0.85" />
          <Stop offset="42%" stopColor="#FFC629" stopOpacity="0.5" />
          <Stop offset="100%" stopColor="#FFC629" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={shineId} x1="0%" y1="100%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#E5970E" stopOpacity="0" />
          <Stop offset="45%" stopColor="#FFD454" stopOpacity="0.72" />
          <Stop offset="58%" stopColor="#FFF8D6" stopOpacity="0.98" />
          <Stop offset="72%" stopColor="#FFCF39" stopOpacity="0.75" />
          <Stop offset="100%" stopColor="#FFF4B0" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect width="220" height="112" rx="19" fill={`url(#${gradientId})`} />
      <Circle cx="16" cy="104" r="52" fill={`url(#${glowId})`} opacity="0.62" />
      <Circle cx="205" cy="18" r="54" fill={`url(#${glowId})`} opacity="0.46" />
      <Circle cx="9" cy="14" r="28" fill={`url(#${goldGlowId})`} opacity="0.42" />
      <Circle cx="218" cy="106" r="42" fill={`url(#${goldGlowId})`} opacity="0.78" />
      <Path
        d="M126 119 C157 105 177 84 235 62"
        fill="none"
        stroke={`url(#${shineId})`}
        strokeWidth="23"
        opacity="0.62"
      />
      <Path
        d="M149 119 C174 103 192 88 235 72"
        fill="none"
        stroke="#FFD54B"
        strokeWidth="9"
        opacity="0.78"
      />
      <Path
        d="M167 118 C187 104 204 91 235 80"
        fill="none"
        stroke={`url(#${shineId})`}
        strokeWidth="4"
        opacity="0.92"
      />
      <Path
        d="M171 111 C190 98 207 86 220 79"
        fill="none"
        stroke="#FFF9D7"
        strokeWidth="1.4"
        opacity="0.9"
      />
      <Rect
        x="1"
        y="1"
        width="218"
        height="110"
        rx="18"
        fill="none"
        stroke="#FFF0A6"
        strokeOpacity="0.68"
        strokeWidth="1.5"
      />
    </Svg>
  );
}

function MetricCard({ metric }: { metric: DashboardMetric }) {
  const Icon = metricIcons[metric.id as keyof typeof metricIcons] || Store;
  const palette = metricPalettes[metric.id] || {
    start: '#064D42',
    middle: '#087A68',
    end: '#063A37',
    glow: '#75F0C1',
    border: '#F6D25D',
  };
  const TrendIcon = metric.trendUp === false ? ArrowDown : ArrowUp;
  const trendColor = metric.trendUp === false ? '#E53935' : '#2EAD48';

  return (
    <View
      testID={`dashboard-metric-${metric.id}`}
      className="min-h-[104px] flex-1 basis-[45%] overflow-hidden rounded-[20px] border"
      style={[
        styles.metricCard,
        { backgroundColor: palette.start, borderColor: palette.border },
      ]}>
      <MetricCardArtwork id={metric.id} palette={palette} />
      <View className="flex-1 p-3">
        <View className="flex-row items-start">
          <View
            className="mr-2 h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#FFE078] bg-black/20"
            style={styles.metricIcon}>
            <Icon size={23} color="#FFE08A" strokeWidth={2.4} />
          </View>
          <View className="min-w-0 flex-1 pt-0.5">
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              className="text-[11px] font-semibold leading-[14px] text-white">
              {metric.label}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              className="mt-0.5 text-[21px] font-black text-[#FFE28A]">
              {metric.value}
            </Text>
          </View>
          <View className="ml-1 h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/10">
            <ChevronRight size={15} color="#FFF4C7" />
          </View>
        </View>
        {metric.trend ? (
          <View className="absolute bottom-2 left-3 flex-row items-center rounded-full bg-black/25 py-1 pl-1 pr-2">
            <View
              className="mr-1 h-4 w-4 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: trendColor }}>
              <TrendIcon size={11} color="#FFFFFF" strokeWidth={3} />
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              className="min-w-0 flex-1 text-[9px] font-bold text-white">
              {metric.trend}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function Home({ onNavigate }: HomeProps) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [goldRates, setGoldRates] = useState<GoldRate[]>([]);
  const [loans, setLoans] = useState<RecentLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [subscriptionCheckoutVisible, setSubscriptionCheckoutVisible] =
    useState(false);
  const [subscriptionRequestBusy, setSubscriptionRequestBusy] = useState(false);
  const [subscriptionRequestSent, setSubscriptionRequestSent] = useState(false);
  const [dismissedTrialReminderKey, setDismissedTrialReminderKey] =
    useState('');

  const loadDashboard = useCallback(async () => {
    setErrorMessage('');
    const results = await Promise.allSettled([
      api.get('/dashboard', {
        params: { datePreset: 'all', startDate: '', endDate: '' },
      }),
      api.get('/loans'),
      api.get('/gold-rates/current'),
    ]);

    const errors: string[] = [];
    const [dashboardResult, loansResult, ratesResult] = results;

    if (dashboardResult.status === 'fulfilled') {
      if (Array.isArray(dashboardResult.value.data?.stats)) {
        setDashboard(dashboardResult.value.data as DashboardData);
      } else {
        errors.push('Dashboard API returned no metrics.');
      }
    } else {
      errors.push(`Dashboard: ${getErrorMessage(dashboardResult.reason)}`);
    }

    if (loansResult.status === 'fulfilled') {
      if (Array.isArray(loansResult.value.data)) {
        setLoans(loansResult.value.data as RecentLoan[]);
      } else {
        errors.push('Loans API returned an invalid list.');
      }
    } else {
      errors.push(`Loans: ${getErrorMessage(loansResult.reason)}`);
    }

    if (ratesResult.status === 'fulfilled') {
      const currentRateSet = ratesResult.value.data;
      if (currentRateSet === null || currentRateSet?.rates?.length === 0) {
        const dashboardRates =
          dashboardResult.status === 'fulfilled' &&
          Array.isArray(dashboardResult.value.data?.goldRates)
            ? dashboardResult.value.data.goldRates
            : [];
        setGoldRates(dashboardRates);
      } else if (Array.isArray(currentRateSet?.rates)) {
        setGoldRates(currentRateSet.rates);
      } else {
        errors.push('Gold rates API returned an invalid response.');
      }
    } else {
      errors.push(`Gold rates: ${getErrorMessage(ratesResult.reason)}`);
    }

    setErrorMessage(errors.join(' '));
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const revenueTrends = dashboard?.revenueTrends || [];
  const visibleRevenueTrends = revenueTrends.slice(-6);
  const maxRevenue = Math.max(
    ...visibleRevenueTrends.map(item => item.revenue),
    1,
  );
  const latestRevenue = visibleRevenueTrends[visibleRevenueTrends.length - 1];
  const loanStatuses = Object.entries(dashboard?.loanStatusCounts || {});
  const recentLoans = (
    loans.length > 0 ? loans : dashboard?.recentLoans || []
  ).slice(0, 5);
  const products = dashboard?.topProducts || [];
  const accountPlan = dashboard?.accountPlan;
  const trialDaysRemaining = getTrialDaysRemaining(accountPlan);
  const trialFlag = accountPlan?.trial_active;
  const accountPlanType = accountPlan?.account_plan_type?.trim().toLowerCase();
  const isActiveTrial =
    trialFlag === true ||
    trialFlag === 1 ||
    (typeof trialFlag === 'string' &&
      ['true', '1', 'yes'].includes(trialFlag.trim().toLowerCase())) ||
    accountPlanType === 'trial';
  const trialReminderKey = `${accountPlan?.trial_end_date || accountPlan?.account_end_date || ''}:${trialDaysRemaining}`;
  const showTrialWarning =
    isActiveTrial &&
    Number.isFinite(trialDaysRemaining) &&
    trialDaysRemaining >= 0 &&
    trialDaysRemaining < 3 &&
    dismissedTrialReminderKey !== trialReminderKey &&
    !subscriptionCheckoutVisible;

  const requestSuperAdminHelp = async () => {
    if (subscriptionRequestBusy || subscriptionRequestSent) return;
    setSubscriptionRequestBusy(true);
    try {
      const { data } = await api.post('/subscriptions/requests', {});
      setSubscriptionRequestSent(true);
      Alert.alert(
        'Request sent',
        data?.message || 'Your request has been sent to the Super Admin.',
      );
    } catch (error) {
      Alert.alert(
        'Could not send request',
        getErrorMessage(error, 'Could not send your request to the Super Admin.'),
      );
    } finally {
      setSubscriptionRequestBusy(false);
    }
  };

  return (
    <>
    <ScrollView
      testID="admin-home"
      className="flex-1 bg-[#F8F7F2]"
      contentContainerClassName="px-4 py-5"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }>
      <ImageBackground
        source={require('../../Assert/Images/admindashboard.png')}
        resizeMode="cover"
        className="mb-5 h-[150px] overflow-hidden rounded-3xl"
      >
        <View className="h-full w-[78%] justify-center pl-4 pr-1">
          <Text className="text-base font-bold text-[#173F35]">
            Welcome to
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className="mt-1 text-[27px] font-extrabold text-[#171717]">
            Admin Dashboard
          </Text>
          <Text
            numberOfLines={2}
            className="mt-1 text-[13px] leading-[18px] text-[#202020]">
            Your shop overview, inventory, and gold loan activity.
          </Text>
        </View>
      </ImageBackground>

      {accountPlan ? (
        <View className="mb-5 rounded-2xl border border-[#DDBB57] bg-white p-4 shadow-sm">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-[11px] font-bold uppercase tracking-[0.8px] text-[#8A6A17]">
                Subscription
              </Text>
              <Text className="mt-1 text-base font-extrabold text-[#173F35]">
                {accountPlan.plan_name || 'Shop plan'}
              </Text>
              <Text className="mt-1 text-xs text-[#64748B]">
                {accountPlan.account_end_date
                  ? `${isActiveTrial ? 'Trial ends' : 'Valid through'} ${formatDate(accountPlan.account_end_date)}`
                  : accountPlan.payment_status?.toLowerCase() === 'paid'
                    ? 'Paid subscription'
                    : 'Trial account'}
              </Text>
            </View>
            <View className="rounded-full bg-[#ECFDF5] px-3 py-1.5">
              <Text className="text-[10px] font-bold uppercase text-[#08745D]">
                {isActiveTrial
                  ? Number.isFinite(trialDaysRemaining)
                    ? `${trialDaysRemaining} days left`
                    : 'Trial'
                  : accountPlan.payment_status?.toLowerCase() === 'paid'
                    ? 'Paid'
                    : accountPlan.account_plan_type || 'Active'}
              </Text>
            </View>
          </View>
          {isActiveTrial ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDismissedTrialReminderKey(trialReminderKey);
                setSubscriptionCheckoutVisible(true);
              }}
              className="mt-4 min-h-11 flex-row items-center justify-center rounded-xl bg-[#07564B] px-4">
              <Text className="text-sm font-bold text-white">Subscribe now</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {errorMessage ? (
        <View className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
          <Text className="text-sm text-[#991B1B]">{errorMessage}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRefresh}
            className="mt-2 self-start">
            <Text className="text-sm font-bold text-[#991B1B]">Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && !dashboard ? (
        <AdminLoadingSkeleton variant="dashboard" />
      ) : null}

      {loading && !dashboard ? null : (
        <>
      <View className="mb-3 flex-row items-center">
        <View className="h-px flex-1 bg-[#D7AA3D]" />
        <View className="mx-3 h-2 w-2 rotate-45 bg-[#D7AA3D]" />
        <Text className="text-base font-extrabold text-[#173F35]">Overview</Text>
        <View className="mx-3 h-2 w-2 rotate-45 bg-[#D7AA3D]" />
        <View className="h-px flex-1 bg-[#D7AA3D]" />
      </View>
      <Text className="mb-3 -mt-2 text-center text-xs text-[#8A8F8B]">
        Track your key numbers
      </Text>
      <View className="mb-5 flex-row flex-wrap gap-3">
        {(dashboard?.stats || []).map(metric => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </View>

      <View className="mb-5 rounded-2xl bg-[#003B3B] p-4">
        <View className="mb-3 flex-row items-center">
          <Gem size={18} color="#F5C45E" />
          <Text className="ml-2 text-base font-bold text-white">
            Precious Metal Rates
          </Text>
        </View>
        {goldRates.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {goldRates.map(rate => (
              <View
                key={`${rate.metal_type}-${rate.purity}`}
                className="min-w-[30%] flex-1 rounded-xl border border-white/10 bg-white/10 p-3">
                <Text className="text-[10px] font-semibold text-[#DCE8E4]">
                  {rate.metal_type} · {rate.purity}
                </Text>
                <Text className="mt-1 text-sm font-extrabold text-white">
                  {formatCurrency(rate.rate_per_unit ?? rate.rate_per_gram)}
                  <Text className="text-[10px] font-medium text-[#DCE8E4]">
                    {' '}
                    /{rate.rate_unit === 'carat' ? 'ct' : 'g'}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-sm text-[#DCE8E4]">
            No active metal rates are configured.
          </Text>
        )}
      </View>

      <View className="mb-5 overflow-hidden rounded-[26px] border border-[#1B6556] bg-[#073F35] p-4 shadow-sm">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
              <IndianRupee size={21} color="#FFE08A" strokeWidth={2.5} />
            </View>
            <View>
              <Text className="text-base font-extrabold text-white">
                Revenue Overview
              </Text>
              <Text className="mt-0.5 text-xs text-[#C6D9D3]">
                Shop billing activity
              </Text>
            </View>
          </View>
          <View className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">
            <Text className="text-[10px] font-bold text-[#FFE08A]">
              LAST 6 PERIODS
            </Text>
          </View>
        </View>
        {latestRevenue ? (
          <View className="mt-4 flex-row items-end justify-between rounded-2xl bg-white/10 px-4 py-3">
            <View>
              <Text className="text-[10px] font-semibold uppercase tracking-wide text-[#C6D9D3]">
                Latest revenue
              </Text>
              <Text className="mt-1 text-2xl font-black text-white">
                {formatCurrency(latestRevenue.revenue)}
              </Text>
            </View>
            <Text className="pb-1 text-xs font-semibold text-[#FFE08A]">
              {latestRevenue.label}
            </Text>
          </View>
        ) : null}
        <View className="mt-4 h-[82px] flex-row items-end justify-between border-t border-white/10 pt-2">
          {visibleRevenueTrends.length > 0 ? (
            visibleRevenueTrends.map((item, index) => (
              <View
                key={`${item.label}-${index}`}
                className="flex-1 items-center">
                <View
                  className="w-[48%] rounded-t-lg bg-[#F5C45E]"
                  style={{
                    height: Math.max(
                      (Math.max(item.revenue, 0) / maxRevenue) * 48,
                      5,
                    ),
                  }}
                />
                <Text
                  numberOfLines={1}
                  className="mt-2 text-[9px] font-medium text-[#D8E5E0]">
                  {item.label}
                </Text>
              </View>
            ))
          ) : (
            <Text className="m-auto text-sm text-[#C6D9D3]">
              No revenue data available
            </Text>
          )}
        </View>
      </View>

      <View className="mb-5 rounded-[26px] border border-[#E6E9E3] bg-white p-4 shadow-sm">
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className="text-base font-extrabold text-[#173F35]">
              Loan Status
            </Text>
            <Text className="mt-0.5 text-xs text-[#87918B]">
              Portfolio breakdown
            </Text>
          </View>
          <View className="h-10 w-10 items-center justify-center rounded-2xl bg-[#F3F6F2]">
            <CreditCard size={19} color="#07564B" />
          </View>
        </View>
        {loanStatuses.length > 0 ? (
          <View className="flex-row flex-wrap gap-2.5">
            {loanStatuses.map(([status, count]) => {
              const tone = getStatusTone(status);
              return (
                <View
                  key={status}
                  className="min-w-[45%] flex-1 rounded-2xl border border-[#EEF0EC] bg-[#F8FAF8] p-3">
                  <View className="flex-row items-center justify-between">
                    <View className="mr-2 flex-1 flex-row items-center">
                      <View
                        className={`mr-2 h-2 w-2 rounded-full ${tone.dot}`}
                      />
                      <Text
                        numberOfLines={1}
                        className="flex-1 text-xs font-semibold text-[#59615D]">
                        {status}
                      </Text>
                    </View>
                    <View
                      className={`min-w-8 items-center rounded-xl px-2 py-1 ${tone.badge}`}>
                      <Text className={`text-sm font-extrabold ${tone.text}`}>
                        {Number(count).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text className="rounded-2xl bg-[#F8FAF8] px-3 py-4 text-sm text-[#9CA3AF]">
            No loan data available
          </Text>
        )}
      </View>

      <View className="mb-5 rounded-[26px] border border-[#E6E9E3] bg-white p-4 shadow-sm">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF5D6]">
              <Users size={19} color="#A77B15" />
            </View>
            <View>
              <Text className="text-base font-extrabold text-[#173F35]">
                Recent Loans
              </Text>
              <Text className="mt-0.5 text-xs text-[#87918B]">
                Latest customer activity
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => onNavigate('Loans')}
            className="flex-row items-center rounded-full bg-[#F5F7F4] py-2 pl-3 pr-2">
            <Text className="text-xs font-bold text-[#07564B]">View all</Text>
            <ChevronRight size={15} color="#07564B" />
          </Pressable>
        </View>
        {recentLoans.length > 0 ? (
          <View className="gap-2.5">
            {recentLoans.map(loan => {
              const status = loan.loan_status || loan.status || '—';
              const tone = getStatusTone(status);
              return (
                <View
                  key={loan.id}
                  className="rounded-2xl border border-[#EDF0EB] bg-[#F8FAF8] p-3">
                  <View className="flex-row items-center justify-between">
                    <Text
                      numberOfLines={1}
                      className="mr-2 flex-1 text-[10px] font-bold uppercase tracking-wide text-[#8A8F8B]">
                      {loan.loan_number || `Loan ${loan.id}`}
                    </Text>
                    <View
                      className={`flex-row items-center rounded-full px-2.5 py-1 ${tone.badge}`}>
                      <View className={`mr-1.5 h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                      <Text className={`text-[10px] font-bold ${tone.text}`}>
                        {status}
                      </Text>
                    </View>
                  </View>
                  <View className="mt-2 flex-row items-center justify-between">
                    <View className="mr-3 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-extrabold text-[#173F35]">
                        {loan.customer_name || loan.customer || 'Customer'}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="mt-1 text-xs text-[#7D8781]">
                        {[loan.jewellery_type, loan.gold_purity]
                          .filter(Boolean)
                          .join(' · ') ||
                          loan.jewellery ||
                          'Gold loan'}
                      </Text>
                    </View>
                    <Text className="text-sm font-extrabold text-[#07564B]">
                      {typeof loan.amount === 'string' &&
                      loan.amount.includes('₹')
                        ? loan.amount
                        : formatCurrency(
                            loan.amount ?? loan.principal_amount,
                          )}
                    </Text>
                  </View>
                  <View className="mt-3 flex-row items-center border-t border-[#E9EDE8] pt-2.5">
                    <CalendarDays size={13} color="#8A8F8B" />
                    <Text className="ml-1.5 text-[11px] font-medium text-[#7D8781]">
                      {loan.date || formatDate(loan.loan_date)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text className="rounded-2xl bg-[#F8FAF8] px-3 py-4 text-sm text-[#9CA3AF]">
            No recent loans
          </Text>
        )}
      </View>

      <View className="mb-5 rounded-[26px] border border-[#E6E9E3] bg-white p-4 shadow-sm">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF5D6]">
              <Package size={19} color="#A77B15" />
            </View>
            <View>
              <Text className="text-base font-extrabold text-[#173F35]">
                Latest Products
              </Text>
              <Text className="mt-0.5 text-xs text-[#87918B]">
                Recently added to your store
              </Text>
            </View>
          </View>
          <View className="rounded-full bg-[#F5F7F4] px-3 py-1.5">
            <Text className="text-[10px] font-bold text-[#07564B]">
              {products.length} ITEMS
            </Text>
          </View>
        </View>
        {products.length > 0 ? (
          <View className="gap-2.5">
            {products.map(product => (
              <View
                key={product.id}
                className="flex-row items-center rounded-2xl border border-[#EDF0EB] bg-[#F8FAF8] p-3">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-white">
                  <Gem size={18} color="#A77B15" />
                </View>
                <View className="mr-2 flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-extrabold text-[#173F35]">
                    {product.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="mt-1 text-xs text-[#7D8781]">
                    {product.category || product.cat || 'Jewellery'}
                    {product.total_stock !== undefined
                      ? ` · ${product.total_stock} in stock`
                      : ''}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-[9px] font-semibold uppercase tracking-wide text-[#8A8F8B]">
                    Price
                  </Text>
                  <Text className="mt-0.5 text-sm font-extrabold text-[#07564B]">
                    {formatCurrency(
                      product.final_selling_price ??
                        product.offer_price ??
                        product.mrp ??
                        product.price,
                    )}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text className="rounded-2xl bg-[#F8FAF8] px-3 py-4 text-sm text-[#9CA3AF]">
            No products found.
          </Text>
        )}
      </View>

      <View className="mb-2 flex-row flex-wrap gap-2.5">
        {[
          {
            label: 'Orders',
            tab: 'Orders' as const,
            icon: ChartNoAxesColumn,
          },
          { label: 'Loans', tab: 'Loans' as const, icon: Store },
          { label: 'Products', tab: 'Products' as const, icon: CreditCard },
        ].map(({ label, tab, icon: Icon }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={() => onNavigate(tab)}
            className="min-h-[88px] flex-1 basis-[100px] items-center justify-center rounded-2xl border border-[#E6E9E3] bg-white px-2 shadow-sm">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3EF]">
              <Icon size={19} color="#07564B" />
            </View>
            <Text className="mt-2 text-center text-xs font-bold text-[#173F35]">
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
        </>
      )}
    </ScrollView>
    <Modal
      visible={showTrialWarning}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setDismissedTrialReminderKey(trialReminderKey)}>
      <View className="flex-1 items-center justify-center bg-black/60 px-4">
        <View className="w-full max-w-md rounded-[26px] border border-[#E6D39A] bg-white p-5 shadow-2xl">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF5D6]">
            <CreditCard size={24} color="#A77B15" />
          </View>
          <Text className="mt-4 text-xl font-extrabold text-[#173F35]">
            Your free trial is ending soon
          </Text>
          <Text className="mt-2 text-sm leading-5 text-[#59615D]">
            {trialDaysRemaining === 0
              ? 'Your trial ends today. Choose a subscription plan to keep using your shop account.'
              : `Your trial ends in ${trialDaysRemaining} ${
                  trialDaysRemaining === 1 ? 'day' : 'days'
                }. Choose a plan to keep using your shop account.`}
          </Text>
          {accountPlan?.account_end_date ? (
            <Text className="mt-2 text-xs font-semibold text-[#8A6A17]">
              Trial ends {formatDate(accountPlan.account_end_date)}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setDismissedTrialReminderKey(trialReminderKey);
              setSubscriptionCheckoutVisible(true);
            }}
            className="mt-5 min-h-12 items-center justify-center rounded-2xl bg-[#07564B] px-4">
            <Text className="text-sm font-extrabold text-white">
              Subscribe now
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={subscriptionRequestBusy || subscriptionRequestSent}
            onPress={requestSuperAdminHelp}
            className="mt-2 min-h-11 items-center justify-center rounded-2xl border border-[#D8C27B] bg-[#FFFCF2] px-4">
            <Text className="text-sm font-bold text-[#725614]">
              {subscriptionRequestBusy
                ? 'Sending request…'
                : subscriptionRequestSent
                  ? 'Request sent'
                  : 'Ask Super Admin'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setDismissedTrialReminderKey(trialReminderKey)}
            className="mt-2 min-h-10 items-center justify-center rounded-xl">
            <Text className="text-sm font-semibold text-[#64748B]">
              Remind me later
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    <SubscriptionCheckoutModal
      visible={subscriptionCheckoutVisible}
      onClose={() => setSubscriptionCheckoutVisible(false)}
      onPaymentComplete={async () => {
        setSubscriptionCheckoutVisible(false);
        setDismissedTrialReminderKey(trialReminderKey);
        await loadDashboard();
      }}
    />
    </>
  );
}
