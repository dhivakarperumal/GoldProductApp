import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Activity,
  ChevronRight,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCustomAlert } from '../../Components/CustomAlert';
import api, { API_BASE_URL } from '../../api';
import useKeyboardScroll from '../../Auth/useKeyboardScroll';
import AdminLoadingSkeleton from '../Components/AdminLoadingSkeleton';

type ProfileData = {
  user_id?: string;
  username?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  gold_shop_name?: string;
  role?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  profile_image?: string;
  notification_preferences?: { email: boolean; orders: boolean };
};

type ProfileSection =
  | 'personal'
  | 'shop'
  | 'subscriptions'
  | 'password'
  | 'notifications'
  | 'activity'
  | 'account';
type EditableField = 'name' | 'email' | 'phone' | 'address';

const PROFILE_SECTIONS = [
  { id: 'personal', label: 'Personal', description: 'Your details and profile photo', icon: UserRound },
  { id: 'shop', label: 'Shop Details', description: 'Business information on receipts', icon: Building2 },
  { id: 'subscriptions', label: 'Subscription', description: 'Current and upcoming plans', icon: CreditCard },
  { id: 'password', label: 'Password', description: 'Update your sign-in password', icon: LockKeyhole },
  { id: 'notifications', label: 'Notifications', description: 'Choose the updates you receive', icon: Bell },
  { id: 'activity', label: 'Activity', description: 'Account activity and timestamps', icon: Activity },
  { id: 'account', label: 'Account', description: 'Account status and sign out', icon: LogOut },
] as const satisfies Array<{
  id: ProfileSection;
  label: string;
  description: string;
  icon: typeof UserRound;
}>;

type ShopDetailsData = {
  shopName: string;
  logoUrl: string;
  address: string;
  gstNumber: string;
  phone: string;
  email: string;
  footerMessage: string;
};

type SubscriptionRecord = {
  subscription_id: string | number;
  plan_name: string;
  plan_type: string;
  duration: string;
  duration_days: number | null;
  trial_days: number;
  trial_start_date: string;
  trial_end_date: string;
  start_date: string;
  end_date: string;
  amount: number | null;
  payment_status: string;
  subscription_status: string;
  is_lifetime: boolean;
};

type SubscriptionHistory = {
  current: SubscriptionRecord | null;
  upcoming: SubscriptionRecord[];
  previous: SubscriptionRecord[];
};

const EMPTY_SUBSCRIPTION_HISTORY: SubscriptionHistory = {
  current: null,
  upcoming: [],
  previous: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordString(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function parseSubscription(value: unknown): SubscriptionRecord {
  if (
    !isRecord(value) ||
    (typeof value.subscription_id !== 'string' &&
      typeof value.subscription_id !== 'number')
  ) {
    throw new Error('Subscription history contains an invalid plan.');
  }
  const amount = value.amount == null ? null : Number(value.amount);
  return {
    subscription_id: value.subscription_id,
    plan_name: recordString(value.plan_name),
    plan_type: recordString(value.plan_type),
    duration: recordString(value.duration),
    duration_days: value.duration_days == null ? null : Number(value.duration_days),
    trial_days: Number(value.trial_days) || 0,
    trial_start_date: recordString(value.trial_start_date),
    trial_end_date: recordString(value.trial_end_date),
    start_date: recordString(value.start_date),
    end_date: recordString(value.end_date),
    amount: amount !== null && Number.isFinite(amount) ? amount : null,
    payment_status: recordString(value.payment_status),
    subscription_status: recordString(value.subscription_status),
    is_lifetime: value.is_lifetime === true || Number(value.is_lifetime) === 1,
  };
}

function parseSubscriptionHistory(value: unknown): SubscriptionHistory {
  if (
    !isRecord(value) ||
    !Array.isArray(value.upcoming) ||
    !Array.isArray(value.previous)
  ) {
    throw new Error('Subscription history response is invalid.');
  }
  return {
    current: value.current == null ? null : parseSubscription(value.current),
    upcoming: value.upcoming.map(parseSubscription),
    previous: value.previous.map(parseSubscription),
  };
}

function subscriptionDuration(subscription: SubscriptionRecord): string {
  if (subscription.plan_type.toLowerCase() === 'trial') {
    return `${subscription.trial_days || subscription.duration_days || 0} days`;
  }
  if (subscription.duration === 'days') {
    return `${subscription.duration_days || 0} days`;
  }
  return subscription.is_lifetime
    ? 'Lifetime'
    : subscription.duration.replace(/_/g, ' ') || 'Not recorded';
}

function currencyLabel(value: number | null): string {
  return value == null
    ? 'Not recorded'
    : `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function SubscriptionPlanCard({
  title,
  subscription,
}: {
  title: string;
  subscription: SubscriptionRecord | null;
}) {
  if (!subscription) {
    return (
      <View className="mt-3 rounded-xl border border-dashed border-[#D8DED9] bg-[#FAFBFA] p-4">
        <Text className="text-sm font-extrabold text-[#374151]">{title}</Text>
        <Text className="mt-1 text-xs text-[#6B7280]">
          No subscription is recorded.
        </Text>
      </View>
    );
  }
  const isTrial = subscription.plan_type.toLowerCase() === 'trial';
  return (
    <View className="mt-3 rounded-xl border border-[#E1E9E3] bg-[#FAFCFA] p-4">
      <View className="flex-row items-start justify-between">
        <View className="mr-3 flex-1">
          <Text className="text-[10px] font-extrabold uppercase tracking-wide text-[#07564B]">
            {title}
          </Text>
          <Text className="mt-1 text-base font-extrabold text-[#173F35]">
            {subscription.plan_name || 'Unavailable plan'}
          </Text>
        </View>
        {subscription.subscription_status ? (
          <Text className="rounded-full bg-[#EAF3EF] px-2.5 py-1 text-[10px] font-bold text-[#07564B]">
            {subscription.subscription_status}
          </Text>
        ) : null}
      </View>
      <View className="mt-3 flex-row flex-wrap">
        {[
          ['Plan type', subscription.plan_type || '—'],
          ['Duration', subscriptionDuration(subscription)],
          ['Amount', currencyLabel(subscription.amount)],
          [
            'Starts',
            dateLabel(
              isTrial
                ? subscription.trial_start_date || subscription.start_date
                : subscription.start_date,
            ),
          ],
          [
            'Ends',
            dateLabel(
              isTrial
                ? subscription.trial_end_date || subscription.end_date
                : subscription.end_date,
            ),
          ],
          ['Payment', subscription.payment_status || '—'],
        ].map(([label, value]) => (
          <View
            key={label}
            className="mb-2 mr-2 min-w-[44%] flex-1 rounded-lg border border-[#E6ECE7] bg-white px-3 py-2">
            <Text className="text-[9px] font-bold uppercase tracking-wide text-[#8A9891]">
              {label}
            </Text>
            <Text className="mt-1 text-xs font-bold capitalize text-[#374151]">
              {value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ProfileDetailRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-row items-start justify-between gap-3 py-3 ${
        last ? '' : 'border-b border-[#F0F2F0]'
      }`}>
      <Text className="w-28 text-xs font-semibold text-[#6B7280]">{label}</Text>
      <Text className="flex-1 text-right text-xs leading-5 font-medium text-[#374151]">
        {value}
      </Text>
    </View>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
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

function dateLabel(value: string | undefined) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function dateTimeLabel(value: string | undefined) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getProfileImageUri(path: string | undefined) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = API_BASE_URL.replace(/\/api\/?$/i, '');
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export default function Profile({ onLogout }: { onLogout: () => void }) {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const { scrollViewRef, onInputFocus, onScroll, isKeyboardVisible } =
    useKeyboardScroll();
  const [profile, setProfile] = useState<ProfileData>({
    notification_preferences: { email: true, orders: true },
  });
  const [shopDetails, setShopDetails] = useState<ShopDetailsData | null>(null);
  const [shopDetailsLoading, setShopDetailsLoading] = useState(true);
  const [shopDetailsError, setShopDetailsError] = useState('');
  const [subscriptionHistory, setSubscriptionHistory] =
    useState<SubscriptionHistory>(EMPTY_SUBSCRIPTION_HISTORY);
  const [subscriptionHistoryLoading, setSubscriptionHistoryLoading] =
    useState(true);
  const [subscriptionHistoryError, setSubscriptionHistoryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [savingPreference, setSavingPreference] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [removingImage, setRemovingImage] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeSection, setActiveSection] =
    useState<ProfileSection>('personal');
  const [showProfileSidebar, setShowProfileSidebar] = useState(false);
  const [passwords, setPasswords] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [visiblePasswords, setVisiblePasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [showDeactivationModal, setShowDeactivationModal] = useState(false);
  const [deactivationPassword, setDeactivationPassword] = useState('');
  const [showDeactivationPassword, setShowDeactivationPassword] =
    useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const profileInputRefs = useRef<
    Partial<Record<EditableField, TextInputInstance | null>>
  >({});
  const passwordInputRefs = useRef<
    Partial<Record<'current' | 'next' | 'confirm', TextInputInstance | null>>
  >({});

  const loadProfile = useCallback(async () => {
    try {
      setLoadError('');
      const response = await api.get('/auth/me');
      if (!response.data?.user) {
        throw new Error('The server did not return your profile.');
      }
      const user = response.data.user;
      setProfile({
        ...user,
        notification_preferences: {
          email: user.notification_preferences?.email !== false,
          orders: user.notification_preferences?.orders !== false,
        },
      });
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Unable to load your profile.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const loadShopDetails = useCallback(async () => {
    setShopDetailsError('');
    try {
      const response = await api.get<unknown>('/receipt-settings');
      if (!isRecord(response.data)) {
        throw new Error('The server returned invalid shop details.');
      }
      const data = response.data;
      setShopDetails({
        shopName: recordString(data.shopName),
        logoUrl: recordString(data.logoUrl),
        address: recordString(data.address),
        gstNumber: recordString(data.gstNumber),
        phone: recordString(data.phone),
        email: recordString(data.email),
        footerMessage: recordString(data.footerMessage),
      });
    } catch (error) {
      setShopDetailsError(getErrorMessage(error, 'Unable to load shop details.'));
    } finally {
      setShopDetailsLoading(false);
    }
  }, []);

  const loadSubscriptionHistory = useCallback(async () => {
    setSubscriptionHistoryError('');
    try {
      const response = await api.get<unknown>('/subscriptions/history');
      if (!isRecord(response.data) || !isRecord(response.data.history)) {
        throw new Error('The server returned invalid subscription history.');
      }
      setSubscriptionHistory(parseSubscriptionHistory(response.data.history));
    } catch (error) {
      setSubscriptionHistoryError(
        getErrorMessage(error, 'Unable to load subscription details.'),
      );
    } finally {
      setSubscriptionHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShopDetails();
    loadSubscriptionHistory();
  }, [loadShopDetails, loadSubscriptionHistory]);

  const retryShopDetails = () => {
    setShopDetailsLoading(true);
    loadShopDetails();
  };

  const retrySubscriptionHistory = () => {
    setSubscriptionHistoryLoading(true);
    loadSubscriptionHistory();
  };

  const initials = useMemo(() => {
    const source = (profile.name || profile.username || 'A').trim();
    return source
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('');
  }, [profile.name, profile.username]);
  const roleLabel =
    (profile.role || 'Admin').charAt(0).toUpperCase() +
    (profile.role || 'Admin').slice(1);
  const activeSectionInfo =
    PROFILE_SECTIONS.find(section => section.id === activeSection) ||
    PROFILE_SECTIONS[0];
  const ActiveSectionIcon = activeSectionInfo.icon;
  const preferences = profile.notification_preferences || {
    email: true,
    orders: true,
  };

  const updateField = (field: EditableField, value: string) => {
    setProfile(current => ({ ...current, [field]: value }));
  };

  const saveProfile = async () => {
    if (
      !(profile.name || '').trim() ||
      !(profile.username || '').trim() ||
      !(profile.email || '').trim()
    ) {
      Alert.alert('Missing details', 'Name, username, and email are required.');
      return;
    }
    setSaving(true);
    try {
      const response = await api.put('/auth/me', {
        username: profile.username,
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        address: profile.address,
      });
      if (!response.data?.user) {
        throw new Error('The server did not return the saved profile.');
      }
      setProfile(current => ({ ...current, ...response.data.user }));
      Alert.alert('Saved', 'Profile saved successfully.');
    } catch (error) {
      Alert.alert(
        'Unable to save',
        getErrorMessage(error, 'Unable to save your profile.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!passwords.current) {
      Alert.alert('Password required', 'Enter your current password.');
      return;
    }
    if (passwords.next.length < 8) {
      Alert.alert(
        'Password too short',
        'New password must be at least 8 characters.',
      );
      return;
    }
    if (passwords.next !== passwords.confirm) {
      Alert.alert('Passwords do not match', 'Re-enter the new password.');
      return;
    }
    setChangingPassword(true);
    try {
      await api.put('/auth/me/password', {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      setPasswords({ current: '', next: '', confirm: '' });
      setVisiblePasswords({ current: false, next: false, confirm: false });
      Alert.alert('Updated', 'Password updated successfully.');
    } catch (error) {
      Alert.alert(
        'Unable to update',
        getErrorMessage(error, 'Unable to update your password.'),
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const chooseProfileImage = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 1400,
        maxHeight: 1400,
        quality: 0.8,
      });
      if (result.didCancel) return;
      if (result.errorMessage) {
        Alert.alert('Photo unavailable', result.errorMessage);
        return;
      }
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        Alert.alert(
          'Photo unavailable',
          'Choose a JPG, PNG, or WEBP image and try again.',
        );
        return;
      }
      const type = asset.type || 'image/jpeg';
      if (
        !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(type)
      ) {
        Alert.alert(
          'Unsupported photo',
          'Profile photos must be JPG, PNG, or WEBP images.',
        );
        return;
      }
      if ((asset.fileSize || 0) > 2 * 1024 * 1024) {
        Alert.alert(
          'Photo too large',
          'Choose a profile photo no larger than 2 MB.',
        );
        return;
      }
      const extension =
        type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
      const body = new FormData();
      body.append('image', {
        uri: asset.uri,
        name: asset.fileName || `profile-photo.${extension}`,
        type,
      });
      setUploadingImage(true);
      const response = await api.post('/auth/me/photo', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (!response.data?.user) {
        throw new Error('The server did not return the updated profile.');
      }
      setProfile(current => ({ ...current, ...response.data.user }));
    } catch (error) {
      Alert.alert(
        'Upload failed',
        getErrorMessage(error, 'Unable to upload your profile photo.'),
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const removeProfileImage = () => {
    Alert.alert(
      'Remove profile photo?',
      'Your profile photo will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setRemovingImage(true);
            try {
              const response = await api.delete('/auth/me/photo');
              if (!response.data?.user) {
                throw new Error(
                  'The server did not return the updated profile.',
                );
              }
              setProfile(current => ({ ...current, ...response.data.user }));
            } catch (error) {
              Alert.alert(
                'Unable to remove photo',
                getErrorMessage(error, 'Unable to remove your profile photo.'),
              );
            } finally {
              setRemovingImage(false);
            }
          },
        },
      ],
    );
  };

  const changePreference = async (key: 'email' | 'orders', value: boolean) => {
    const previous = preferences;
    const next = { ...previous, [key]: value };
    setProfile(current => ({ ...current, notification_preferences: next }));
    setSavingPreference(true);
    try {
      const response = await api.put('/auth/me/notifications', next);
      const savedPreferences = response.data?.user?.notification_preferences;
      if (!savedPreferences) {
        throw new Error('The server did not return the saved preferences.');
      }
      setProfile(current => ({
        ...current,
        notification_preferences: savedPreferences,
      }));
    } catch (error) {
      setProfile(current => ({
        ...current,
        notification_preferences: previous,
      }));
      Alert.alert(
        'Unable to save',
        getErrorMessage(error, 'Unable to save notification preference.'),
      );
    } finally {
      setSavingPreference(false);
    }
  };

  const deactivateAccount = async () => {
    if (!deactivationPassword) {
      Alert.alert(
        'Password required',
        'Enter your current password to continue.',
      );
      return;
    }
    setDeactivating(true);
    try {
      await api.post('/auth/me/deactivate', {
        currentPassword: deactivationPassword,
      });
      setShowDeactivationModal(false);
      setDeactivationPassword('');
      setShowDeactivationPassword(false);
      Alert.alert(
        'Account deactivated',
        'Your account has been deactivated. Contact an administrator if you need it reactivated.',
        [{ text: 'OK', onPress: onLogout }],
        { cancelable: false },
      );
    } catch (error) {
      Alert.alert(
        'Unable to deactivate account',
        getErrorMessage(error, 'Unable to deactivate your account.'),
      );
    } finally {
      setDeactivating(false);
    }
  };

  const confirmLogout = () => {
    showAlert('Log out?', 'End your current session on this device?', {
      variant: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log out', style: 'destructive', onPress: onLogout },
      ],
    });
  };

  const closeDeactivationModal = () => {
    if (deactivating) return;
    setShowDeactivationModal(false);
    setDeactivationPassword('');
    setShowDeactivationPassword(false);
  };

  if (loading) {
    return (
      <View className="flex-1 bg-[#F8F7F2] p-4">
        <AdminLoadingSkeleton variant="form" count={6} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View
        testID="admin-profile-load-error"
        className="flex-1 items-center justify-center bg-[#F8F7F2] px-6"
      >
        <Text
          accessibilityRole="alert"
          className="text-center font-bold text-[#991B1B]"
        >
          {loadError}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setLoading(true);
            loadProfile();
          }}
          className="mt-4 rounded-xl bg-[#00695C] px-5 py-3"
        >
          <Text className="font-bold text-white">Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <KeyboardAvoidingView
        className="flex-1 bg-[#F8F7F2]"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          testID="admin-profile"
          ref={scrollViewRef}
          className="flex-1 bg-[#F8F7F2]"
          contentContainerClassName="px-4 py-5"
          contentContainerStyle={
            isKeyboardVisible
              ? { paddingBottom: Math.max(insets.bottom + 280, 320) }
              : undefined
          }
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadProfile();
                retryShopDetails();
                retrySubscriptionHistory();
              }}
            />
          }
        >
          <View className="mt-2 overflow-hidden rounded-[26px] bg-[#07564B] p-5">
            <View className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[#08785A]" />
            <View className="absolute -bottom-12 right-20 h-28 w-28 rounded-full bg-[#0A6658]" />
            <View className="relative">
              <Text className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#EAD78A]">
                Account Center · Profile & Security
              </Text>
              <View className="mt-4 flex-row items-center">
              <View className="h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full border-2 border-[#EAD78A] bg-[#173F35]">
                {profile.profile_image ? (
                  <Image
                    source={{ uri: getProfileImageUri(profile.profile_image) }}
                    className="h-16 w-16"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-2xl font-extrabold text-white">
                    {initials}
                  </Text>
                )}
              </View>
              <View className="ml-3 flex-1">
                <Text numberOfLines={1} className="text-lg font-extrabold text-white">
                  {profile.name || profile.username || 'Admin'}
                </Text>
                <Text numberOfLines={1} className="mt-1 text-xs text-[#DCE8E4]">
                  {profile.gold_shop_name || 'Manage your workspace and account'}
                </Text>
                <View className="mt-2 self-start flex-row items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-1">
                  <ShieldCheck size={12} color="#EAD78A" />
                  <Text className="ml-1 text-[10px] font-bold text-[#F7E8AD]">
                    {roleLabel}
                  </Text>
                </View>
              </View>
            </View>
              <View className="mt-4 flex-row gap-2">
                <View className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/10 px-3 py-2.5">
                  <View className="flex-row items-center">
                    <Mail size={13} color="#EAD78A" />
                    <Text className="ml-1.5 text-[9px] font-bold uppercase text-[#DCE8E4]">Email</Text>
                  </View>
                  <Text numberOfLines={1} className="mt-1.5 text-[11px] font-semibold text-white">
                    {profile.email || 'Not set'}
                  </Text>
                </View>
                <View className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/10 px-3 py-2.5">
                  <View className="flex-row items-center">
                    <CalendarDays size={13} color="#EAD78A" />
                    <Text className="ml-1.5 text-[9px] font-bold uppercase text-[#DCE8E4]">Member since</Text>
                  </View>
                  <Text numberOfLines={1} className="mt-1.5 text-[11px] font-semibold text-white">
                    {dateLabel(profile.created_at)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Pressable
            testID="admin-profile-section-menu"
            accessibilityRole="button"
            accessibilityLabel={`Open profile sections. Current section: ${activeSectionInfo.label}`}
            onPress={() => setShowProfileSidebar(true)}
            className="mt-4 flex-row items-center justify-between rounded-2xl border border-[#E1E9E3] bg-white p-3.5 shadow-sm"
          >
            <View className="flex-row items-center">
              <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF3EF]">
                <ActiveSectionIcon size={20} color="#07564B" />
              </View>
              <View>
                <Text className="text-[10px] font-extrabold uppercase tracking-wide text-[#82918B]">
                  Profile section
                </Text>
                <Text className="mt-0.5 text-sm font-extrabold text-[#173F35]">
                  {activeSectionInfo.label}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center rounded-xl bg-[#07564B] px-3 py-2.5">
              <Menu size={16} color="#FFFFFF" />
              <Text className="ml-1.5 text-xs font-bold text-white">Sections</Text>
            </View>
          </Pressable>

          <Modal
            testID="admin-profile-section-sidebar-modal"
            visible={showProfileSidebar}
            transparent
            animationType="fade"
            onRequestClose={() => setShowProfileSidebar(false)}
          >
            <View className="flex-1 flex-row bg-black/45">
              <View className="h-full w-[86%] max-w-[360px] bg-[#F8F7F2] shadow-2xl">
                <View className="overflow-hidden bg-[#07564B] px-5 pb-5 pt-12">
                  <View className="absolute -right-7 -top-8 h-32 w-32 rounded-full bg-[#08785A]" />
                  <View className="relative flex-row items-start justify-between">
                    <View>
                      <Text className="text-[10px] font-extrabold uppercase tracking-[1.5px] text-[#EAD78A]">
                        Account center
                      </Text>
                      <Text className="mt-1 text-xl font-extrabold text-white">
                        Profile sections
                      </Text>
                      <Text className="mt-1 text-xs text-[#DCE8E4]">
                        Choose what you want to manage
                      </Text>
                    </View>
                    <Pressable
                      testID="admin-profile-section-close"
                      accessibilityRole="button"
                      accessibilityLabel="Close profile sections"
                      onPress={() => setShowProfileSidebar(false)}
                      className="h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10"
                    >
                      <X size={18} color="#FFFFFF" />
                    </Pressable>
                  </View>
                  <View className="mt-4 flex-row items-center rounded-2xl border border-white/10 bg-white/10 p-3">
                    <View className="mr-3 h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-[#EAD78A] bg-[#173F35]">
                      {profile.profile_image ? (
                        <Image
                          source={{ uri: getProfileImageUri(profile.profile_image) }}
                          className="h-10 w-10"
                          resizeMode="cover"
                        />
                      ) : (
                        <Text className="text-sm font-extrabold text-white">{initials}</Text>
                      )}
                    </View>
                    <View className="flex-1">
                      <Text numberOfLines={1} className="text-sm font-extrabold text-white">
                        {profile.name || profile.username || 'Admin'}
                      </Text>
                      <Text numberOfLines={1} className="mt-0.5 text-[10px] text-[#DCE8E4]">
                        {profile.email || roleLabel}
                      </Text>
                    </View>
                  </View>
                </View>
                <ScrollView
                  className="flex-1"
                  contentContainerClassName="px-4 py-4"
                  keyboardShouldPersistTaps="handled"
                >
                  <Text className="mb-3 ml-1 text-[9px] font-extrabold uppercase tracking-[1.2px] text-[#82918B]">
                    Manage your account
                  </Text>
                  {PROFILE_SECTIONS.map(section => {
                    const Icon = section.icon;
                    const isActive = activeSection === section.id;
                    return (
                      <Pressable
                        key={section.id}
                        accessibilityRole="button"
                        testID={`admin-profile-section-${section.id}`}
                        accessibilityState={{ selected: isActive }}
                        onPress={() => {
                          setActiveSection(section.id);
                          setShowProfileSidebar(false);
                        }}
                        className={`mb-2 flex-row items-center rounded-2xl border p-3 ${
                          isActive
                            ? 'border-[#B8DBC9] bg-[#ECF7F0]'
                            : 'border-[#E8ECE8] bg-white'
                        }`}
                      >
                        <View className={`mr-3 h-10 w-10 items-center justify-center rounded-xl ${
                          isActive ? 'bg-[#07564B]' : 'bg-[#F1F5F2]'
                        }`}>
                          <Icon size={18} color={isActive ? '#FFFFFF' : '#64736B'} />
                        </View>
                        <View className="flex-1">
                          <Text className={`text-sm font-extrabold ${
                            isActive ? 'text-[#07564B]' : 'text-[#344C43]'
                          }`}>
                            {section.label}
                          </Text>
                          <Text className="mt-0.5 text-[10px] text-[#82918B]">
                            {section.description}
                          </Text>
                        </View>
                        {isActive ? (
                          <Check size={17} color="#07564B" />
                        ) : (
                          <ChevronRight size={16} color="#9AA79F" />
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View className="border-t border-[#E7ECE7] bg-white px-5 py-3">
                  <Text className="text-center text-[10px] font-semibold text-[#82918B]">
                    {profile.gold_shop_name || 'Gold Products'} · Admin account
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close profile sections"
                onPress={() => setShowProfileSidebar(false)}
                className="flex-1"
              />
            </View>
          </Modal>

          {activeSection === 'personal' ? (
            <View className="mt-4 rounded-2xl border border-[#ECE7D8] bg-white p-4">
              <Text className="text-sm font-extrabold text-[#1F2937]">
                Personal Information
              </Text>
              <Text className="mt-1 text-xs text-[#6B7280]">
                Update your personal details and contact information.
              </Text>
              <View className="mt-4 gap-3">
                {(
                  [
                    ['name', 'Full Name *'],
                    ['email', 'Email Address *'],
                    ['phone', 'Mobile Number'],
                    ['address', 'Address'],
                  ] as const
                ).map(([field, label]) => (
                  <View key={field}>
                    <Text className="mb-1.5 text-xs font-semibold text-[#374151]">
                      {label}
                    </Text>
                    <TextInput
                      ref={input => {
                        profileInputRefs.current[field] = input;
                      }}
                      onFocus={() => {
                        const input = profileInputRefs.current[field];
                        if (input) onInputFocus(input);
                      }}
                      value={profile[field] || ''}
                      onChangeText={value => updateField(field, value)}
                      placeholder={
                        field === 'name'
                          ? 'Enter your full name'
                          : field === 'email'
                          ? 'Enter your email address'
                          : field === 'phone'
                          ? 'Enter your mobile number'
                          : 'Enter your address'
                      }
                      keyboardType={
                        field === 'email'
                          ? 'email-address'
                          : field === 'phone'
                          ? 'phone-pad'
                          : 'default'
                      }
                      autoCapitalize={field === 'email' ? 'none' : 'sentences'}
                      multiline={field === 'address'}
                      textAlignVertical={field === 'address' ? 'top' : 'auto'}
                      className={
                        field === 'address'
                          ? 'min-h-[86px] rounded-xl border border-[#E5E7EB] px-3 py-3 text-sm text-[#374151]'
                          : 'rounded-xl border border-[#E5E7EB] px-3 py-3 text-sm text-[#374151]'
                      }
                    />
                  </View>
                ))}
                <View>
                  <Text className="mb-1.5 text-xs font-semibold text-[#374151]">
                    Username
                  </Text>
                  <TextInput
                    value={profile.username || ''}
                    editable={false}
                    className="rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] px-3 py-3 text-sm text-[#6B7280]"
                  />
                </View>
              </View>
              <View className="mt-4 flex-row flex-wrap gap-2">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change profile photo"
                  onPress={chooseProfileImage}
                  disabled={uploadingImage}
                  className="flex-row items-center self-start rounded-xl bg-[#E8F3EF] px-3 py-2.5"
                >
                  {uploadingImage ? (
                    <ActivityIndicator size="small" color="#00695C" />
                  ) : (
                    <Camera size={15} color="#00695C" />
                  )}
                  <Text className="ml-2 text-xs font-bold text-[#00695C]">
                    {uploadingImage ? 'Uploading…' : 'Change photo'}
                  </Text>
                </Pressable>
                {profile.profile_image ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={removeProfileImage}
                    disabled={removingImage}
                    className="flex-row items-center self-start rounded-xl bg-[#FEF2F2] px-3 py-2.5"
                  >
                    {removingImage ? (
                      <ActivityIndicator size="small" color="#DC2626" />
                    ) : (
                      <Trash2 size={15} color="#DC2626" />
                    )}
                    <Text className="ml-2 text-xs font-bold text-[#DC2626]">
                      {removingImage ? 'Removing…' : 'Remove photo'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={saveProfile}
                disabled={saving}
                className="mt-5 items-center rounded-xl bg-[#00695C] py-3.5"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-bold text-white">
                    Save Changes
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {activeSection === 'shop' ? (
            <View
              testID="admin-profile-shop-details"
              className="mt-4 rounded-2xl border border-[#DDEBE3] bg-white p-4">
              <View className="mb-3 flex-row items-center border-b border-[#EDF4EF] pb-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EF]">
                  <Building2 size={18} color="#07564B" />
                </View>
                <View className="ml-3 flex-1">
                  <Text className="text-sm font-extrabold text-[#1F2937]">
                    Shop Information
                  </Text>
                  <Text className="mt-1 text-[11px] text-[#6B7280]">
                    Business details used on receipts.
                  </Text>
                </View>
              </View>
              {shopDetailsLoading ? (
                <View className="py-5">
                  <ActivityIndicator color="#07564B" />
                  <Text className="mt-2 text-center text-xs text-[#6B7280]">
                    Loading shop details...
                  </Text>
                </View>
              ) : shopDetailsError ? (
                <View className="py-2">
                  <Text accessibilityRole="alert" className="text-xs leading-5 text-[#B42332]">
                    {shopDetailsError}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={retryShopDetails}
                    className="mt-3 self-start">
                    <Text className="text-xs font-extrabold text-[#07564B]">Try again</Text>
                  </Pressable>
                </View>
              ) : (
                <View>
                  <ProfileDetailRow
                    label="Shop name"
                    value={profile.gold_shop_name || shopDetails?.shopName || 'No linked shop'}
                  />
                  <View className="flex-row items-start justify-between border-b border-[#F0F2F0] py-3">
                    <Text className="w-28 text-xs font-semibold text-[#6B7280]">Receipt logo</Text>
                    {shopDetails?.logoUrl ? (
                      <Image
                        source={{
                          uri: /^data:|^https?:\/\//i.test(shopDetails.logoUrl)
                            ? shopDetails.logoUrl
                            : getProfileImageUri(shopDetails.logoUrl),
                        }}
                        resizeMode="contain"
                        className="h-16 w-28 rounded-lg border border-[#E5E7EB] bg-white p-2"
                      />
                    ) : (
                      <Text className="flex-1 text-right text-xs font-medium text-[#374151]">Not set</Text>
                    )}
                  </View>
                  <ProfileDetailRow label="Address" value={shopDetails?.address || 'Not set'} />
                  <ProfileDetailRow label="GSTIN" value={shopDetails?.gstNumber || 'Not set'} />
                  <ProfileDetailRow label="Phone" value={shopDetails?.phone || 'Not set'} />
                  <ProfileDetailRow label="Email" value={shopDetails?.email || 'Not set'} />
                  <ProfileDetailRow label="Receipt footer" value={shopDetails?.footerMessage || 'Not set'} last />
                </View>
              )}
              <Text className="mt-3 text-[11px] leading-4 text-[#718078]">
                To change these details, open Receipt Settings from More.
              </Text>
            </View>
          ) : null}

          {activeSection === 'subscriptions' ? (
            <View testID="admin-profile-subscriptions" className="mt-4">
              <View className="rounded-2xl bg-[#07564B] p-4">
                <View className="flex-row items-center">
                  <CreditCard size={20} color="#EAD78A" />
                  <View className="ml-3 flex-1">
                    <Text className="text-[10px] font-extrabold uppercase tracking-wide text-[#EAD78A]">
                      Billing overview
                    </Text>
                    <Text className="mt-1 text-lg font-extrabold text-white">
                      Your subscriptions
                    </Text>
                    <Text className="mt-1 text-xs leading-5 text-[#DCE8E4]">
                      Current plan, scheduled plans, and subscription history.
                    </Text>
                  </View>
                </View>
                {!subscriptionHistoryLoading && !subscriptionHistoryError ? (
                  <View className="mt-4 gap-2">
                    {[
                      ['Current plan', subscriptionHistory.current?.plan_name || 'No active plan'],
                      ['Scheduled', `${subscriptionHistory.upcoming.length} ${subscriptionHistory.upcoming.length === 1 ? 'plan' : 'plans'}`],
                      ['Past plans', `${subscriptionHistory.previous.length} ${subscriptionHistory.previous.length === 1 ? 'plan' : 'plans'}`],
                    ].map(([label, value]) => (
                      <View key={label} className="rounded-xl border border-white/15 bg-white/10 px-3 py-2">
                        <Text className="text-[9px] font-bold uppercase tracking-wide text-[#DCE8E4]">{label}</Text>
                        <Text className="mt-1 text-sm font-extrabold text-white">{value}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
              {subscriptionHistoryLoading ? (
                <View className="mt-3 rounded-2xl border border-[#E5E7EB] bg-white py-8">
                  <ActivityIndicator color="#07564B" />
                  <Text className="mt-2 text-center text-xs text-[#6B7280]">
                    Loading subscription history...
                  </Text>
                </View>
              ) : subscriptionHistoryError ? (
                <View className="mt-3 rounded-2xl border border-[#F2C8C5] bg-white p-4">
                  <Text accessibilityRole="alert" className="text-xs leading-5 text-[#B42332]">
                    {subscriptionHistoryError}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={retrySubscriptionHistory}
                    className="mt-3 self-start">
                    <Text className="text-xs font-extrabold text-[#07564B]">Try again</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <SubscriptionPlanCard
                    title="Current subscription"
                    subscription={subscriptionHistory.current}
                  />
                  <View className="mt-4 rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-sm font-extrabold text-[#173F35]">
                        {subscriptionHistory.current?.plan_type.toLowerCase() === 'trial'
                          ? 'Plan after this trial'
                          : 'Upcoming plans'}
                      </Text>
                      <Text className="text-[10px] font-bold text-[#07564B]">
                        {subscriptionHistory.upcoming.length} scheduled
                      </Text>
                    </View>
                    {subscriptionHistory.upcoming.length ? (
                      subscriptionHistory.upcoming.map((subscription, index) => (
                        <SubscriptionPlanCard
                          key={subscription.subscription_id}
                          title={index === 0 ? 'Next scheduled plan' : 'Later scheduled plan'}
                          subscription={subscription}
                        />
                      ))
                    ) : (
                      <Text className="mt-3 text-xs text-[#6B7280]">
                        No future subscription is scheduled.
                      </Text>
                    )}
                  </View>
                  <View className="mt-3 rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-sm font-extrabold text-[#173F35]">
                        Previous subscriptions
                      </Text>
                      <Text className="text-[10px] font-bold text-[#6B7280]">
                        {subscriptionHistory.previous.length} recorded
                      </Text>
                    </View>
                    {subscriptionHistory.previous.length ? (
                      subscriptionHistory.previous.map(subscription => (
                        <SubscriptionPlanCard
                          key={subscription.subscription_id}
                          title="Previous plan"
                          subscription={subscription}
                        />
                      ))
                    ) : (
                      <Text className="mt-3 text-xs text-[#6B7280]">
                        No previous subscriptions are recorded.
                      </Text>
                    )}
                  </View>
                </>
              )}
            </View>
          ) : null}

          {activeSection === 'password' ? (
            <View className="mt-4 rounded-2xl border border-[#ECE7D8] bg-white p-4">
              <Text className="text-sm font-extrabold text-[#1F2937]">
                Change Password
              </Text>
              <Text className="mt-1 text-xs text-[#6B7280]">
                Update your password to keep your account secure.
              </Text>
              {(
                [
                  ['current', 'Current Password'],
                  ['next', 'New Password'],
                  ['confirm', 'Confirm New Password'],
                ] as const
              ).map(([key, label]) => (
                <View key={key} className="mt-3">
                  <Text className="mb-1.5 text-xs font-semibold text-[#374151]">
                    {label}
                  </Text>
                  <View className="flex-row items-center rounded-xl border border-[#E5E7EB] pr-3">
                    <TextInput
                      ref={input => {
                        passwordInputRefs.current[key] = input;
                      }}
                      onFocus={() => {
                        const input = passwordInputRefs.current[key];
                        if (input) onInputFocus(input);
                      }}
                      value={passwords[key]}
                      onChangeText={value =>
                        setPasswords(current => ({ ...current, [key]: value }))
                      }
                      secureTextEntry={!visiblePasswords[key]}
                      autoComplete={
                        key === 'current' ? 'current-password' : 'new-password'
                      }
                      placeholder={label}
                      className="flex-1 px-3 py-3 text-sm text-[#374151]"
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        visiblePasswords[key]
                          ? `Hide ${label}`
                          : `Show ${label}`
                      }
                      onPress={() =>
                        setVisiblePasswords(current => ({
                          ...current,
                          [key]: !current[key],
                        }))
                      }
                      hitSlop={8}
                    >
                      {visiblePasswords[key] ? (
                        <EyeOff size={18} color="#6B7280" />
                      ) : (
                        <Eye size={18} color="#6B7280" />
                      )}
                    </Pressable>
                  </View>
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={changePassword}
                disabled={changingPassword}
                className="mt-5 items-center rounded-xl bg-[#00695C] py-3.5"
              >
                {changingPassword ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-bold text-white">
                    Update Password
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {activeSection === 'notifications' ? (
            <View className="mt-4 rounded-2xl border border-[#ECE7D8] bg-white p-4">
              <Text className="text-sm font-extrabold text-[#1F2937]">
                Notification Preferences
              </Text>
              {(
                [
                  [
                    'email',
                    'Email Notifications',
                    'Receive important updates via email',
                  ],
                  [
                    'orders',
                    'Order Notifications',
                    'Get notified about orders and enquiries',
                  ],
                ] as const
              ).map(([key, label, description]) => (
                <View
                  key={key}
                  className="mt-4 flex-row items-center justify-between"
                >
                  <View className="mr-4 flex-1">
                    <Text className="text-xs font-bold text-[#374151]">
                      {label}
                    </Text>
                    <Text className="mt-1 text-[11px] text-[#6B7280]">
                      {description}
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel={label}
                    value={preferences[key]}
                    disabled={savingPreference}
                    onValueChange={value => changePreference(key, value)}
                    trackColor={{ false: '#CBD5E1', true: '#008577' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}
            </View>
          ) : null}

          {activeSection === 'activity' ? (
            <View className="mt-4 rounded-2xl border border-[#ECE7D8] bg-white p-4">
              <Text className="text-sm font-extrabold text-[#1F2937]">
                Activity Log
              </Text>
              <View className="mt-4 gap-3">
                <View className="flex-row items-center rounded-xl bg-[#F8FAF9] p-3">
                  <View className="h-8 w-8 items-center justify-center rounded-full bg-[#D1FAE5]">
                    <Check size={14} color="#047857" />
                  </View>
                  <View className="ml-3">
                    <Text className="text-xs font-bold text-[#374151]">
                      Account created
                    </Text>
                    <Text className="mt-1 text-[11px] text-[#6B7280]">
                      {dateTimeLabel(profile.created_at)}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center rounded-xl bg-[#F8FAF9] p-3">
                  <View className="h-8 w-8 items-center justify-center rounded-full bg-[#DBEAFE]">
                    <Activity size={14} color="#1D4ED8" />
                  </View>
                  <View className="ml-3">
                    <Text className="text-xs font-bold text-[#374151]">
                      Profile last updated
                    </Text>
                    <Text className="mt-1 text-[11px] text-[#6B7280]">
                      {dateTimeLabel(profile.updated_at)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {activeSection === 'account' ? (
            <View className="mt-4 gap-4">
              <View className="rounded-2xl border border-[#ECE7D8] bg-white p-4">
                <View className="flex-row items-center">
                  <ShieldCheck size={18} color="#00695C" />
                  <Text className="ml-2 text-sm font-extrabold text-[#1F2937]">
                    Account Information
                  </Text>
                </View>
                <View className="mt-3 gap-3">
                  {[
                    ['User ID', profile.user_id || 'Not available'],
                    ['Role', roleLabel],
                    ['Status', profile.status || 'Active'],
                    ['Member Since', dateLabel(profile.created_at)],
                  ].map(([label, value]) => (
                    <View
                      key={label}
                      className="flex-row justify-between gap-3 border-b border-[#F3F4F6] pb-2"
                    >
                      <Text className="text-xs text-[#6B7280]">{label}</Text>
                      <Text className="flex-1 text-right text-xs font-semibold text-[#374151]">
                        {value}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              <View className="rounded-2xl border border-[#ECE7D8] bg-white p-4">
                <View className="flex-row items-start">
                  <LogOut size={18} color="#6B7280" />
                  <View className="ml-3 flex-1">
                    <Text className="text-sm font-extrabold text-[#1F2937]">
                      Log out
                    </Text>
                    <Text className="mt-1 text-xs text-[#6B7280]">
                      End your current session on this device.
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={confirmLogout}
                  className="mt-4 items-center rounded-xl bg-[#FEF2F2] py-3"
                >
                  <Text className="text-sm font-bold text-[#B91C1C]">
                    Log Out
                  </Text>
                </Pressable>
              </View>
              {profile.role?.toLowerCase() === 'admin' ? (
                <View className="rounded-2xl border border-rose-200 bg-white p-4">
                  <View className="flex-row items-start">
                    <Trash2 size={18} color="#B91C1C" />
                    <View className="ml-3 flex-1">
                      <Text className="text-sm font-extrabold text-[#1F2937]">
                        Deactivate account
                      </Text>
                      <Text className="mt-1 text-xs leading-5 text-[#6B7280]">
                        Your account will be deactivated and you will be signed
                        out. An administrator can reactivate it later.
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowDeactivationModal(true)}
                    className="mt-4 items-center rounded-xl bg-[#B91C1C] py-3"
                  >
                    <Text className="text-sm font-bold text-white">
                      Deactivate Account
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showDeactivationModal}
        transparent
        animationType="fade"
        onRequestClose={closeDeactivationModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1 justify-center bg-black/60 px-5"
        >
          <View className="rounded-2xl bg-white p-5">
            <Text className="text-lg font-extrabold text-[#1F2937]">
              Deactivate your account?
            </Text>
            <Text className="mt-2 text-sm leading-5 text-[#6B7280]">
              You will be signed out immediately. Enter your current password to
              confirm.
            </Text>
            <Text className="mt-4 text-xs font-semibold text-[#374151]">
              Current Password *
            </Text>
            <View className="mt-2 flex-row items-center rounded-xl border border-[#E5E7EB] pr-3">
              <TextInput
                value={deactivationPassword}
                onChangeText={setDeactivationPassword}
                secureTextEntry={!showDeactivationPassword}
                autoComplete="current-password"
                placeholder="Enter your current password"
                editable={!deactivating}
                className="flex-1 px-3 py-3 text-sm text-[#374151]"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showDeactivationPassword
                    ? 'Hide current password'
                    : 'Show current password'
                }
                onPress={() => setShowDeactivationPassword(current => !current)}
                hitSlop={8}
              >
                {showDeactivationPassword ? (
                  <EyeOff size={18} color="#6B7280" />
                ) : (
                  <Eye size={18} color="#6B7280" />
                )}
              </Pressable>
            </View>
            <View className="mt-5 flex-row justify-end gap-3">
              <Pressable
                accessibilityRole="button"
                disabled={deactivating}
                onPress={closeDeactivationModal}
                className="min-w-[88px] items-center rounded-xl border border-[#E5E7EB] px-4 py-3"
              >
                <Text className="text-sm font-bold text-[#4B5563]">Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={deactivating}
                onPress={deactivateAccount}
                className="min-w-[110px] items-center rounded-xl bg-[#B91C1C] px-4 py-3"
              >
                {deactivating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-bold text-white">
                    Deactivate
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
