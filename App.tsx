/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import api, { clearTokenCache, setTokenCache } from './src/api';
import Login, { LoginUser } from './src/Auth/Login';
import Welcome from './src/WelcomeScreen/Welcome';
import Register from './src/Auth/Register';
import AdminHome from './src/Admin/Home/Home';
import OrdersManagement from './src/Admin/Orders/OrdersManagement';
import AdminLoans from './src/Admin/Loans/Loans';
import CompleteLoan from './src/Admin/Loans/CompleteLoan';
import CreateLoan from './src/Admin/Loans/CreateLoan';
import CreateCustomer from './src/Admin/Loans/CreateCustomer';
import LoanStickerPrint from './src/Admin/Loans/LoanStickerPrint';
import LoanDetails from './src/Admin/Loans/LoanDetails';
import Products from './src/Admin/Products/Products';
import AddProduct from './src/Admin/Products/AddProduct';
import ProductDetails from './src/Admin/Products/ProductDetails';
import StockDetails from './src/Admin/Products/StockDetails';
import Categories from './src/Admin/Products/Categories';
import Metals from './src/Admin/Products/Metals';
import ProductNames from './src/Admin/Products/ProductNames';
import type { InventoryScreen } from './src/Admin/Products/inventory';
import AdminProfile from './src/Admin/Profile/Profile';
import More, { MoreScreen } from './src/Admin/More/More';
import FundManagement from './src/Admin/More/FundManagement';
import DailyGoldRate from './src/Admin/More/DailyGoldRate';
import ReceiptSettings from './src/Admin/More/ReceiptSettings';
import CodeSettingsScreen from './src/Admin/More/CodeSettings';
import UserManagement from './src/Admin/More/UserManagement';
import Dealers from './src/Admin/More/Dealers';
import DealerPurchases from './src/Admin/More/DealerPurchases';
import AdminReports from './src/Admin/More/AdminReports';
import Catalog from './src/Admin/More/Catalog';
import CustomerViewProducts from './src/Admin/More/CustomerViewProducts';
import CustomerViewProductDetail from './src/Admin/More/CustomerViewProductDetail';
import LoanCustomers from './src/Admin/More/LoanCustomers';
import LoanCustomerDetails from './src/Admin/More/LoanCustomerDetails';
import InnerHeader from './src/Components/InnerHeader';
import AdminHeader, {
  AdminDrawerTarget,
} from './src/Admin/Navigation/AdminHeader';
import AdminTabBar, {
  AdminTab,
  OrdersQuickOption,
} from './src/Admin/Navigation/AdminTabBar';
import BottomBar, {
  SuperAdminTab,
} from './src/SuperAdmin/Navigation/Bottombar';
import TopHeader, {
  SuperAdminDrawerTarget,
} from './src/SuperAdmin/Navigation/TopHeader';
import SuperAdminHome from './src/SuperAdmin/Home/Home';
import Profile, { ProfileDestination } from './src/SuperAdmin/More/Profile';
import Revenue from './src/SuperAdmin/Reports/Revenue';
import Subscriptions from './src/SuperAdmin/Subscription/Subscriptions';
import AllGoldShop from './src/SuperAdmin/Shops/AllGoldShop';

const WELCOME_STORAGE_KEY = 'hasSeenWelcomeScreen';
import {
  CustomAlertProvider,
  useCustomAlert,
} from './src/Components/CustomAlert';

type AccountRole = 'admin' | 'superadmin';
type AuthScreen = 'login' | 'register';
type AdminLoanScreen =
  | 'list'
  | 'createLoan'
  | 'createCustomer'
  | 'stickerPrint'
  | 'viewLoan'
  | 'editLoan';

const screenStyles = StyleSheet.create({
  visible: { flex: 1 },
  hidden: { display: 'none' },
});

function CachedScreen({
  cacheKey,
  visited,
  active,
  children,
}: {
  cacheKey: string;
  visited: boolean;
  active: boolean;
  children: ReactNode;
}) {
  if (!visited) return null;

  return (
    <View
      testID={`cached-screen-${cacheKey}`}
      style={active ? screenStyles.visible : screenStyles.hidden}
    >
      {children}
    </View>
  );
}

function LoadingScreen({ message }: { message: string }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${message}. Sri GoldSuite is loading.`}
      className="flex-1 items-center justify-center bg-[#F7F5EF] px-8"
    >
      <View className="mb-7 h-24 w-24 overflow-hidden rounded-[30px] border border-[#E8D596] bg-white shadow-lg">
        <Image
          accessibilityLabel="Sri GoldSuite logo"
          source={require('./src/Assert/Images/App icon.png')}
          resizeMode="cover"
          className="h-full w-full"
        />
      </View>
      <Text className="text-center text-2xl font-bold text-[#173F35]">
        Sri GoldSuite
      </Text>
      <Text className="mt-2 text-center text-sm text-[#6B7280]">
        {message}
      </Text>
      <View className="mt-8 flex-row items-center">
        <ActivityIndicator size="small" color="#B8860B" />
        <Text className="ml-3 text-xs font-medium text-[#8A8067]">
          Your gold business, all in one place
        </Text>
      </View>
      <View className="mt-12 h-1 w-12 rounded-full bg-[#D4AF37]" />
    </View>
  );
}

function normalizeRole(role: unknown): AccountRole | null {
  if (typeof role !== 'string') return null;
  const normalizedRole = role
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  return normalizedRole === 'admin' || normalizedRole === 'superadmin'
    ? normalizedRole
    : null;
}

function getApiErrorDetails(error: unknown) {
  if (typeof error !== 'object' || error === null) return {};

  const status =
    'status' in error && typeof error.status === 'number'
      ? error.status
      : undefined;
  const message =
    'message' in error && typeof error.message === 'string'
      ? error.message
      : undefined;
  const data =
    'data' in error && typeof error.data === 'object' && error.data !== null
      ? error.data
      : null;
  const code =
    data && 'code' in data && typeof data.code === 'string'
      ? data.code
      : undefined;

  return { status, code, message };
}

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <CustomAlertProvider>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        <AppContent />
      </CustomAlertProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { showAlert } = useCustomAlert();
  const [superAdminTab, setSuperAdminTab] = useState<SuperAdminTab>('Home');
  const [visitedSuperAdminScreens, setVisitedSuperAdminScreens] = useState<
    Set<SuperAdminTab>
  >(() => new Set(['Home']));
  const [isPlanFormVisible, setIsPlanFormVisible] = useState(false);
  const [isShopPageFullscreenVisible, setIsShopPageFullscreenVisible] =
    useState(false);
  const [isMyProfileVisible, setIsMyProfileVisible] = useState(false);
  const [isUsersManagementVisible, setIsUsersManagementVisible] =
    useState(false);
  const [isPaymentManagementVisible, setIsPaymentManagementVisible] =
    useState(false);
  const [profileDestinationRequest, setProfileDestinationRequest] = useState<{
    destination: ProfileDestination;
    key: number;
  }>({ destination: 'cards', key: 0 });
  const [adminTab, setAdminTab] = useState<AdminTab>('Dashboard');
  const [visitedAdminScreens, setVisitedAdminScreens] = useState<Set<string>>(
    () => new Set(['Dashboard']),
  );
  const [adminLoanScreen, setAdminLoanScreen] =
    useState<AdminLoanScreen>('list');
  const [adminLoanId, setAdminLoanId] = useState<number | string | null>(null);
  const [adminLoanReturnToCustomer, setAdminLoanReturnToCustomer] = useState(false);
  const [adminProductScreen, setAdminProductScreen] =
    useState<InventoryScreen>('all');
  const [adminProductId, setAdminProductId] = useState<number | string | null>(
    null,
  );
  const [adminMoreScreen, setAdminMoreScreen] = useState<MoreScreen>('home');
  const [openMoreMetalAddForm, setOpenMoreMetalAddForm] = useState(false);
  const [adminBillingMoreRefreshKey, setAdminBillingMoreRefreshKey] =
    useState(0);
  const [adminReportBillingId, setAdminReportBillingId] = useState<
    number | string | null
  >(null);
  const [adminCustomerProductId, setAdminCustomerProductId] = useState<
    number | string | null
  >(null);
  const [adminLoanCustomerId, setAdminLoanCustomerId] = useState<
    number | string | null
  >(null);
  const [adminLoanCustomerRefreshKey, setAdminLoanCustomerRefreshKey] =
    useState(0);
  const [isOrdersFormOpen, setIsOrdersFormOpen] = useState(false);
  const [ordersSectionRequest, setOrdersSectionRequest] = useState<{
    section: OrdersQuickOption;
    key: number;
  }>({ section: 'billing', key: 0 });
  const [authScreen, setAuthScreen] = useState<AuthScreen>('login');
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [registrationMessage, setRegistrationMessage] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [showWelcomeFromLogin, setShowWelcomeFromLogin] = useState(false);
  const [hasSeenWelcome, setHasSeenWelcome] = useState<boolean | null>(null);
  const [welcomeCheckError, setWelcomeCheckError] = useState<string | null>(
    null,
  );
  const [welcomeCheckAttempt, setWelcomeCheckAttempt] = useState(0);
  const [accountRole, setAccountRole] = useState<AccountRole | null>(null);
  const [adminName, setAdminName] = useState('Super Admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [todayRegistrationCount, setTodayRegistrationCount] = useState<
    number | null
  >(null);

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(WELCOME_STORAGE_KEY)
      .then(value => {
        if (isMounted) {
          setHasSeenWelcome(value === 'true');
        }
      })
      .catch(error => {
        if (isMounted) {
          setWelcomeCheckError(
            error instanceof Error
              ? error.message
              : 'Unable to check the welcome screen status.',
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [welcomeCheckAttempt]);

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem('userToken')
      .then(token => {
        if (isMounted) {
          if (token) {
            setTokenCache(token);
          }
          setIsAuthenticated(Boolean(token));
        }
      })
      .catch(error => {
        if (isMounted) {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Unable to restore the saved session.',
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [sessionCheckAttempt]);

  useEffect(() => {
    if (!isAuthenticated || accountRole || typeof api.get !== 'function') {
      return;
    }

    let isMounted = true;
    api
      .get('/auth/me')
      .then(response => {
        if (!isMounted) return;
        const user = response.data?.user;
        const role = normalizeRole(user?.role);
        if (!role) {
          AsyncStorage.removeItem('userToken')
            .then(() => {
              if (!isMounted) return;
              clearTokenCache();
              setIsAuthenticated(false);
            })
            .catch(error => {
              if (__DEV__) {
                console.warn(
                  '[Auth] Could not clear an unsupported session:',
                  error,
                );
              }
              if (isMounted) {
                setSessionError(
                  'This account cannot access the mobile admin app.',
                );
              }
            });
          return;
        }
        setAccountRole(role);
        setSessionError(null);
        setAdminName(role === 'superadmin' ? 'Super Admin' : 'Admin');
        if (typeof user?.email === 'string') {
          setAdminEmail(user.email);
        }
        const name = user?.name || user?.username || user?.email;
        if (typeof name === 'string' && name.trim()) {
          setAdminName(name.trim());
        }
      })
      .catch(error => {
        if (__DEV__) {
          console.warn(
            '[Profile] Could not load the saved account details:',
            error,
          );
        }
        if (!isMounted) return;

        const errorDetails = getApiErrorDetails(error);
        const requiresSignIn =
          errorDetails.status === 401 ||
          errorDetails.status === 403 ||
          errorDetails.code === 'TRIAL_EXPIRED' ||
          errorDetails.code === 'SUBSCRIPTION_REQUIRED';

        if (requiresSignIn) {
          AsyncStorage.removeItem('userToken')
            .then(() => {
              if (!isMounted) return;
              clearTokenCache();
              setAccountRole(null);
              setAdminName('Super Admin');
              setAdminEmail('');
              setSessionError(null);
              setIsAuthenticated(false);
            })
            .catch(storageError => {
              if (__DEV__) {
                console.warn(
                  '[Auth] Could not clear an expired saved session:',
                  storageError,
                );
              }
              if (isMounted) {
                setSessionError(
                  'The saved session is no longer valid, but it could not be cleared. Please retry.',
                );
              }
            });
          return;
        }

        setSessionError(
          errorDetails.message ||
            'Unable to verify the saved account. Please try again.',
        );
      });

    return () => {
      isMounted = false;
    };
  }, [accountRole, isAuthenticated, sessionCheckAttempt]);

  const handleLogin = (user: LoginUser) => {
    const role = normalizeRole(user.role);
    if (!role) {
      showAlert(
        'Sign in failed',
        'Only Admin and Super Admin accounts can access this app.',
        { variant: 'error' },
      );
      return;
    }
    setAccountRole(role);
    setAdminName(
      user.name?.trim() ||
        user.email?.trim() ||
        (role === 'superadmin' ? 'Super Admin' : 'Admin'),
    );
    setAdminEmail(user.email?.trim() || '');
    setSessionError(null);
    setIsAuthenticated(true);
  };

  const handleWelcomeContinue = async () => {
    try {
      await AsyncStorage.setItem(WELCOME_STORAGE_KEY, 'true');
      setHasSeenWelcome(true);
      setShowWelcomeFromLogin(false);
    } catch (error) {
      Alert.alert(
        'Unable to continue',
        error instanceof Error
          ? error.message
          : 'Could not save your welcome screen preference.',
      );
    }
  };

  const handleTabChange = (tab: SuperAdminTab) => {
    setSuperAdminTab(tab);
    setVisitedSuperAdminScreens(current => new Set(current).add(tab));
    if (tab !== 'G Shops') {
      setIsShopPageFullscreenVisible(false);
    }
    if (tab !== 'Plans') {
      setIsPlanFormVisible(false);
    }
    if (tab === 'More') {
      setProfileDestinationRequest(prev => ({
        destination: 'cards',
        key: prev.key + 1,
      }));
    } else {
      setIsMyProfileVisible(false);
      setIsUsersManagementVisible(false);
      setIsPaymentManagementVisible(false);
      setProfileDestinationRequest({ destination: 'cards', key: 0 });
    }
  };

  const handleSuperAdminDrawerNavigate = (target: SuperAdminDrawerTarget) => {
    if (target.kind === 'tab') {
      handleTabChange(target.tab);
      return;
    }
    setSuperAdminTab('More');
    setVisitedSuperAdminScreens(current => new Set(current).add('More'));
    setIsShopPageFullscreenVisible(false);
    setIsPlanFormVisible(false);
    setProfileDestinationRequest(prev => ({
      destination: target.screen,
      key: prev.key + 1,
    }));
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('userToken');
      clearTokenCache();
      setIsAuthenticated(false);
      setAccountRole(null);
      setAdminName('Super Admin');
      setAdminEmail('');
      setTodayRegistrationCount(null);
      setSuperAdminTab('Home');
      setVisitedSuperAdminScreens(new Set(['Home']));
      setAdminTab('Dashboard');
      setAdminLoanScreen('list');
      setAdminProductScreen('all');
      setAdminProductId(null);
      setAdminLoanCustomerId(null);
      setAdminMoreScreen('home');
      setVisitedAdminScreens(new Set(['Dashboard']));
      setIsPlanFormVisible(false);
      setIsShopPageFullscreenVisible(false);
      setIsMyProfileVisible(false);
      setIsUsersManagementVisible(false);
      setIsPaymentManagementVisible(false);
      setProfileDestinationRequest({ destination: 'cards', key: 0 });
    } catch (error) {
      showAlert(
        'Logout failed',
        error instanceof Error ? error.message : 'Unable to end this session.',
        { variant: 'error' },
      );
    }
  };

  const handleBackToSignIn = async () => {
    try {
      await AsyncStorage.removeItem('userToken');
    } catch (error) {
      if (__DEV__) {
        console.warn('[Auth] Could not clear the saved session:', error);
      }
    }
    clearTokenCache();
    setAccountRole(null);
    setAdminName('Super Admin');
    setAdminEmail('');
    setTodayRegistrationCount(null);
    setSessionError(null);
    setAuthScreen('login');
    setShowWelcomeFromLogin(false);
    setIsAuthenticated(false);
  };

  const navigateAdminTab = (tab: AdminTab) => {
    setAdminTab(tab);
    setAdminLoanScreen('list');
    setAdminLoanId(null);
    setAdminProductScreen('all');
    setAdminProductId(null);
    setAdminMoreScreen('home');
    const defaultRoute =
      tab === 'Loans'
        ? 'Loans:list'
        : tab === 'Products'
        ? 'Products:all'
        : tab === 'More'
        ? 'More:home'
        : tab;
    setVisitedAdminScreens(current => new Set(current).add(defaultRoute));
  };

  const navigateAdminLoan = (screen: AdminLoanScreen) => {
    setAdminLoanScreen(screen);
    setVisitedAdminScreens(current => new Set(current).add(`Loans:${screen}`));
  };

  const navigateAdminProduct = (
    screen: InventoryScreen,
    productId?: number | string,
  ) => {
    setAdminProductScreen(screen);
    setAdminProductId(productId ?? null);
    setVisitedAdminScreens(current =>
      new Set(current).add(`Products:${screen}`),
    );
  };

  const navigateAdminMore = (screen: MoreScreen) => {
    setAdminMoreScreen(screen);
    if (screen === 'billing') {
      setAdminBillingMoreRefreshKey(key => key + 1);
    }
    setVisitedAdminScreens(current => new Set(current).add(`More:${screen}`));
  };

  const navigateAdminCustomerProduct = (productId: number | string) => {
    setAdminCustomerProductId(productId);
    navigateAdminMore('customerViewProductDetail');
  };

  const handleAdminDrawerNavigate = (target: AdminDrawerTarget) => {
    if (target.kind === 'tab') {
      navigateAdminTab(target.tab);
      return;
    }
    if (target.kind === 'loan') {
      navigateAdminTab('Loans');
      navigateAdminLoan(target.screen);
      return;
    }
    if (target.kind === 'product') {
      navigateAdminTab('Products');
      navigateAdminProduct(target.screen);
      return;
    }
    navigateAdminTab('More');
    navigateAdminMore(target.screen);
  };

  const handleOrdersOptionSelect = (section: OrdersQuickOption) => {
    setIsOrdersFormOpen(false);
    setOrdersSectionRequest(prev => ({ section, key: prev.key + 1 }));
    navigateAdminTab('Orders');
  };

  useEffect(() => {
    if (!isAuthenticated || !accountRole) return undefined;

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (accountRole === 'admin') {
          if (adminTab === 'Loans' && adminLoanScreen !== 'list') {
            setAdminLoanScreen('list');
            setAdminLoanId(null);
            return true;
          }
          if (adminTab === 'Products' && adminProductScreen !== 'all') {
            setAdminProductScreen('all');
            setAdminProductId(null);
            return true;
          }
          if (adminTab === 'More' && adminMoreScreen !== 'home') {
            setAdminMoreScreen(
              adminMoreScreen === 'customerViewProductDetail'
                ? 'customerViewProducts'
                : adminMoreScreen === 'loanCustomerDetail' ||
                    adminMoreScreen === 'editLoanCustomer'
                  ? 'loanCustomers'
                  : 'home',
            );
            return true;
          }
          if (adminTab !== 'Dashboard') {
            setAdminTab('Dashboard');
            setAdminLoanScreen('list');
            setAdminLoanId(null);
            setAdminProductScreen('all');
            setAdminProductId(null);
            setAdminMoreScreen('home');
            return true;
          }
        } else if (superAdminTab !== 'Home') {
          setSuperAdminTab('Home');
          return true;
        }

        showAlert('Exit app?', 'Are you sure you want to exit the app?', {
          variant: 'warning',
          buttons: [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Exit',
              style: 'destructive',
              onPress: () => BackHandler.exitApp(),
            },
          ],
        });
        return true;
      },
    );

    return () => subscription.remove();
  }, [
    accountRole,
    adminLoanScreen,
    adminMoreScreen,
    adminProductScreen,
    adminTab,
    isAuthenticated,
    showAlert,
    superAdminTab,
  ]);

  if (hasSeenWelcome === null) {
    if (welcomeCheckError) {
      return (
        <View className="flex-1 items-center justify-center bg-[#F8F7F2] px-8">
          <Text className="mb-2 text-center text-lg font-bold text-[#173F35]">
            Unable to load the welcome screen
          </Text>
          <Text className="mb-5 text-center text-sm text-[#6B7280]">
            {welcomeCheckError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setWelcomeCheckError(null);
              setWelcomeCheckAttempt(attempt => attempt + 1);
            }}
            className="rounded-xl bg-[#B8860B] px-6 py-3"
          >
            <Text className="font-bold text-white">Retry</Text>
          </Pressable>
        </View>
      );
    }

    return <LoadingScreen message="Getting your experience ready" />;
  }

  if (!hasSeenWelcome || showWelcomeFromLogin) {
    return <Welcome onContinue={handleWelcomeContinue} />;
  }

  if (isAuthenticated === null) {
    if (sessionError) {
      return (
        <View className="flex-1 items-center justify-center bg-[#F8F7F2] px-8">
          <Text className="mb-2 text-center text-lg font-bold text-[#173F35]">
            Unable to restore your session
          </Text>
          <Text className="mb-5 text-center text-sm text-[#6B7280]">
            {sessionError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSessionError(null);
              setSessionCheckAttempt(attempt => attempt + 1);
            }}
            className="rounded-xl bg-[#B8860B] px-6 py-3"
          >
            <Text className="font-bold text-white">Retry</Text>
          </Pressable>
        </View>
      );
    }

    return <LoadingScreen message="Checking your sign-in" />;
  }

  if (!isAuthenticated) {
    if (authScreen === 'register') {
      return (
        <Register
          onBack={() => setAuthScreen('login')}
          onSubmitted={email => {
            setRegistrationEmail(email);
            setRegistrationMessage(
              'Registration submitted. You can sign in after approval.',
            );
            setAuthScreen('login');
          }}
        />
      );
    }
    return (
      <Login
        onLogin={handleLogin}
        onWelcomePress={() => setShowWelcomeFromLogin(true)}
        onRegister={() => {
          setRegistrationMessage('');
          setAuthScreen('register');
        }}
        initialIdentifier={registrationEmail}
        registrationMessage={registrationMessage}
      />
    );
  }

  if (!accountRole) {
    if (!sessionError) {
      return <LoadingScreen message="Preparing your secure workspace" />;
    }

    return (
      <View className="flex-1 items-center justify-center bg-[#F8F7F2] px-8">
        <Text className="mb-2 text-center text-lg font-bold text-[#173F35]">
          Unable to verify your account
        </Text>
        <Text className="mb-5 text-center text-sm text-[#6B7280]">
          {sessionError}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setSessionError(null);
            setSessionCheckAttempt(attempt => attempt + 1);
          }}
          className="rounded-xl bg-[#B8860B] px-6 py-3"
        >
          <Text className="font-bold text-white">Retry</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={handleBackToSignIn}
          className="mt-3 rounded-xl border border-[#B8860B] px-6 py-3"
        >
          <Text className="font-bold text-[#8A6812]">Back to sign in</Text>
        </Pressable>
      </View>
    );
  }

  const activeAdminScreen =
    adminTab === 'Loans'
      ? `Loans:${adminLoanScreen}`
      : adminTab === 'Products'
      ? `Products:${adminProductScreen}`
      : adminTab === 'More'
      ? `More:${adminMoreScreen}`
      : adminTab;

  if (accountRole === 'admin') {
    const isInnerAdminScreen =
      (adminTab === 'Loans' && adminLoanScreen !== 'list') ||
      (adminTab === 'Products' && adminProductScreen !== 'all') ||
      (adminTab === 'More' && adminMoreScreen !== 'home') ||
      (adminTab === 'Orders' && isOrdersFormOpen);

    return (
      <View className="flex-1 bg-white">
        <View
          testID="admin-header-container"
          style={isInnerAdminScreen ? screenStyles.hidden : undefined}
        >
          <AdminHeader
            adminName={adminName}
            adminEmail={adminEmail}
            activeScreen={activeAdminScreen}
            onNavigate={handleAdminDrawerNavigate}
            onLogout={handleLogout}
            onProfilePress={() => {
              navigateAdminTab('More');
              navigateAdminMore('profile');
            }}
          />
        </View>

        <SafeAreaView
          edges={isInnerAdminScreen ? ['bottom'] : []}
          style={screenStyles.visible}
        >
          <CachedScreen
            cacheKey="admin-Dashboard"
            visited={visitedAdminScreens.has('Dashboard')}
            active={activeAdminScreen === 'Dashboard'}
          >
            <AdminHome onNavigate={navigateAdminTab} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Orders"
            visited={visitedAdminScreens.has('Orders')}
            active={activeAdminScreen === 'Orders'}
          >
            <OrdersManagement
              requestedSection={ordersSectionRequest.section}
              sectionRequestKey={ordersSectionRequest.key}
              onFormVisibilityChange={setIsOrdersFormOpen}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-list"
            visited={visitedAdminScreens.has('Loans:list')}
            active={activeAdminScreen === 'Loans:list'}
          >
            <AdminLoans
              onCreateLoan={() => navigateAdminLoan('createLoan')}
              onCreateCustomer={() => navigateAdminLoan('createCustomer')}
              onOpenStickerPrint={() => navigateAdminLoan('stickerPrint')}
              onViewLoan={loanId => {
                setAdminLoanReturnToCustomer(false);
                setAdminLoanId(loanId);
                navigateAdminLoan('viewLoan');
              }}
              onEditLoan={loanId => {
                setAdminLoanId(loanId);
                navigateAdminLoan('editLoan');
              }}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-createLoan"
            visited={visitedAdminScreens.has('Loans:createLoan')}
            active={activeAdminScreen === 'Loans:createLoan'}
          >
            <CreateLoan
              onBack={() => navigateAdminLoan('list')}
              onCreated={() => {
                setAdminLoanId(null);
                navigateAdminLoan('list');
              }}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-createCustomer"
            visited={visitedAdminScreens.has('Loans:createCustomer')}
            active={activeAdminScreen === 'Loans:createCustomer'}
          >
            <CreateCustomer
              onBack={() => navigateAdminLoan('list')}
              onCreated={() => navigateAdminLoan('list')}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-stickerPrint"
            visited={visitedAdminScreens.has('Loans:stickerPrint')}
            active={activeAdminScreen === 'Loans:stickerPrint'}
          >
            <LoanStickerPrint onBack={() => navigateAdminLoan('list')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-viewLoan"
            visited={
              visitedAdminScreens.has('Loans:viewLoan') && adminLoanId !== null
            }
            active={
              activeAdminScreen === 'Loans:viewLoan' && adminLoanId !== null
            }
          >
            {adminLoanId !== null ? (
              <LoanDetails
                loanId={adminLoanId}
                onBack={() => {
                  setAdminLoanId(null);
                  if (adminLoanReturnToCustomer) {
                    setAdminLoanReturnToCustomer(false);
                    navigateAdminTab('More');
                    navigateAdminMore('loanCustomerDetail');
                  } else {
                    navigateAdminLoan('list');
                  }
                }}
                onEdit={() => navigateAdminLoan('editLoan')}
              />
            ) : null}
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Loans-editLoan"
            visited={
              visitedAdminScreens.has('Loans:editLoan') && adminLoanId !== null
            }
            active={
              activeAdminScreen === 'Loans:editLoan' && adminLoanId !== null
            }
          >
            {adminLoanId !== null ? (
              <CreateLoan
                loanId={adminLoanId}
                onBack={() => navigateAdminLoan('viewLoan')}
                onCreated={() => {
                  setAdminLoanId(null);
                  navigateAdminLoan('list');
                }}
              />
            ) : null}
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-all"
            visited={visitedAdminScreens.has('Products:all')}
            active={activeAdminScreen === 'Products:all'}
          >
            <Products onNavigate={navigateAdminProduct} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-viewProduct"
            visited={
              visitedAdminScreens.has('Products:viewProduct') &&
              adminProductId !== null
            }
            active={
              activeAdminScreen === 'Products:viewProduct' &&
              adminProductId !== null
            }
          >
            {adminProductId !== null ? (
              <ProductDetails
                productId={adminProductId}
                onBack={() => navigateAdminProduct('all')}
                onEdit={() => navigateAdminProduct('addProduct', adminProductId)}
              />
            ) : null}
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-addProduct"
            visited={visitedAdminScreens.has('Products:addProduct')}
            active={activeAdminScreen === 'Products:addProduct'}
          >
            <AddProduct
              productId={adminProductId ?? undefined}
              onBack={() => navigateAdminProduct('all')}
              onSaved={() => navigateAdminProduct('all')}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-stock"
            visited={visitedAdminScreens.has('Products:stock')}
            active={activeAdminScreen === 'Products:stock'}
          >
            <StockDetails onBack={() => navigateAdminProduct('all')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-categories"
            visited={visitedAdminScreens.has('Products:categories')}
            active={activeAdminScreen === 'Products:categories'}
          >
            <Categories onBack={() => navigateAdminProduct('all')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-metals"
            visited={visitedAdminScreens.has('Products:metals')}
            active={activeAdminScreen === 'Products:metals'}
          >
            <Metals onBack={() => navigateAdminProduct('all')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-Products-productNames"
            visited={visitedAdminScreens.has('Products:productNames')}
            active={activeAdminScreen === 'Products:productNames'}
          >
            <ProductNames onBack={() => navigateAdminProduct('all')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-home"
            visited={visitedAdminScreens.has('More:home')}
            active={activeAdminScreen === 'More:home'}
          >
            <More onNavigate={navigateAdminMore} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-billing"
            visited={visitedAdminScreens.has('More:billing')}
            active={activeAdminScreen === 'More:billing'}
          >
            <OrdersManagement
              requestedSection="billing"
              onBack={() => navigateAdminMore('home')}
              refreshKey={adminBillingMoreRefreshKey}
              requestedBillId={adminReportBillingId}
              onRequestedBillHandled={() => setAdminReportBillingId(null)}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-funds"
            visited={visitedAdminScreens.has('More:funds')}
            active={activeAdminScreen === 'More:funds'}
          >
            <FundManagement onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-dailyRates"
            visited={visitedAdminScreens.has('More:dailyRates')}
            active={activeAdminScreen === 'More:dailyRates'}
          >
            <DailyGoldRate
              onBack={() => navigateAdminMore('home')}
              onAddMetal={() => {
                setOpenMoreMetalAddForm(true);
                navigateAdminMore('metals');
              }}
              active={activeAdminScreen === 'More:dailyRates'}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-receiptSettings"
            visited={visitedAdminScreens.has('More:receiptSettings')}
            active={activeAdminScreen === 'More:receiptSettings'}
          >
            <ReceiptSettings onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-codeSettings"
            visited={visitedAdminScreens.has('More:codeSettings')}
            active={activeAdminScreen === 'More:codeSettings'}
          >
            <CodeSettingsScreen onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-userManagement"
            visited={visitedAdminScreens.has('More:userManagement')}
            active={activeAdminScreen === 'More:userManagement'}
          >
            <UserManagement onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-dealers"
            visited={visitedAdminScreens.has('More:dealers')}
            active={activeAdminScreen === 'More:dealers'}
          >
            <Dealers onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-dealerPurchases"
            visited={visitedAdminScreens.has('More:dealerPurchases')}
            active={activeAdminScreen === 'More:dealerPurchases'}
          >
            <DealerPurchases onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-metals"
            visited={visitedAdminScreens.has('More:metals')}
            active={activeAdminScreen === 'More:metals'}
          >
            <Metals
              onBack={() => navigateAdminMore('home')}
              openAddMetal={openMoreMetalAddForm}
              onAddMetalRequestHandled={() => setOpenMoreMetalAddForm(false)}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-categories"
            visited={visitedAdminScreens.has('More:categories')}
            active={activeAdminScreen === 'More:categories'}
          >
            <Categories onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-stockDetails"
            visited={visitedAdminScreens.has('More:stockDetails')}
            active={activeAdminScreen === 'More:stockDetails'}
          >
            <StockDetails onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-reports"
            visited={visitedAdminScreens.has('More:reports')}
            active={activeAdminScreen === 'More:reports'}
          >
            <AdminReports
              onBack={() => navigateAdminMore('home')}
              onViewLoan={loanId => {
                setAdminLoanReturnToCustomer(false);
                navigateAdminTab('Loans');
                setAdminLoanId(loanId);
                navigateAdminLoan('viewLoan');
              }}
              onViewBilling={billId => {
                setAdminReportBillingId(billId);
                navigateAdminMore('billing');
              }}
              onViewDealer={() => navigateAdminMore('dealers')}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-completeLoans"
            visited={visitedAdminScreens.has('More:completeLoans')}
            active={activeAdminScreen === 'More:completeLoans'}
          >
            <>
              <InnerHeader
                title="Complete Loan"
                sectionLabel="More"
                onBack={() => navigateAdminMore('home')}
              />
              <CompleteLoan />
            </>
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-stickerPrint"
            visited={visitedAdminScreens.has('More:stickerPrint')}
            active={activeAdminScreen === 'More:stickerPrint'}
          >
            <LoanStickerPrint
              sectionLabel="More"
              onBack={() => navigateAdminMore('home')}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-loanCustomers"
            visited={visitedAdminScreens.has('More:loanCustomers')}
            active={activeAdminScreen === 'More:loanCustomers'}
          >
            <LoanCustomers
              refreshKey={adminLoanCustomerRefreshKey}
              onBack={() => navigateAdminMore('home')}
              onViewCustomer={customerId => {
                setAdminLoanCustomerId(customerId);
                navigateAdminMore('loanCustomerDetail');
              }}
              onEditCustomer={customerId => {
                setAdminLoanCustomerId(customerId);
                navigateAdminMore('editLoanCustomer');
              }}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-loanCustomerDetail"
            visited={
              visitedAdminScreens.has('More:loanCustomerDetail') &&
              adminLoanCustomerId !== null
            }
            active={
              activeAdminScreen === 'More:loanCustomerDetail' &&
              adminLoanCustomerId !== null
            }
          >
            {adminLoanCustomerId !== null ? (
              <LoanCustomerDetails
                customerId={adminLoanCustomerId}
                refreshKey={adminLoanCustomerRefreshKey}
                onBack={() => navigateAdminMore('loanCustomers')}
                onEdit={() => navigateAdminMore('editLoanCustomer')}
                onViewLoan={loanId => {
                  setAdminLoanReturnToCustomer(true);
                  navigateAdminTab('Loans');
                  setAdminLoanId(loanId);
                  navigateAdminLoan('viewLoan');
                }}
              />
            ) : null}
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-editLoanCustomer"
            visited={
              visitedAdminScreens.has('More:editLoanCustomer') &&
              adminLoanCustomerId !== null
            }
            active={
              activeAdminScreen === 'More:editLoanCustomer' &&
              adminLoanCustomerId !== null
            }
          >
            {adminLoanCustomerId !== null ? (
              <CreateCustomer
                customerId={adminLoanCustomerId}
                onBack={() => navigateAdminMore('loanCustomers')}
                onCreated={() => {
                  setAdminLoanCustomerRefreshKey(key => key + 1);
                  navigateAdminMore('loanCustomers');
                }}
              />
            ) : null}
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-profile"
            visited={visitedAdminScreens.has('More:profile')}
            active={activeAdminScreen === 'More:profile'}
          >
            <>
              <InnerHeader
                title="Admin Profile"
                sectionLabel="More"
                onBack={() => navigateAdminMore('home')}
              />
              <AdminProfile onLogout={handleLogout} />
            </>
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-catalog"
            visited={visitedAdminScreens.has('More:catalog')}
            active={activeAdminScreen === 'More:catalog'}
          >
            <Catalog onBack={() => navigateAdminMore('home')} />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-productNames"
            visited={visitedAdminScreens.has('More:productNames')}
            active={activeAdminScreen === 'More:productNames'}
          >
            <ProductNames
              onBack={() => navigateAdminMore('home')}
              sectionLabel="More"
              backAccessibilityLabel="Back to More"
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-customerViewProducts"
            visited={visitedAdminScreens.has('More:customerViewProducts')}
            active={activeAdminScreen === 'More:customerViewProducts'}
          >
            <CustomerViewProducts
              onBack={() => navigateAdminMore('home')}
              onProductPress={navigateAdminCustomerProduct}
            />
          </CachedScreen>
          <CachedScreen
            cacheKey="admin-More-customerViewProductDetail"
            visited={
              visitedAdminScreens.has('More:customerViewProductDetail') &&
              adminCustomerProductId !== null
            }
            active={
              activeAdminScreen === 'More:customerViewProductDetail' &&
              adminCustomerProductId !== null
            }
          >
            {adminCustomerProductId !== null ? (
              <CustomerViewProductDetail
                productId={adminCustomerProductId}
                onBack={() => navigateAdminMore('customerViewProducts')}
              />
            ) : null}
          </CachedScreen>
        </SafeAreaView>

        <View
          testID="admin-tab-bar-container"
          style={isInnerAdminScreen ? screenStyles.hidden : undefined}
        >
          <AdminTabBar
            activeTab={adminTab}
            onTabPress={navigateAdminTab}
            onOrdersOptionSelect={handleOrdersOptionSelect}
          />
        </View>
      </View>
    );
  }

  const isSuperAdminFullscreen =
    (superAdminTab === 'Plans' && isPlanFormVisible) ||
    (superAdminTab === 'G Shops' && isShopPageFullscreenVisible) ||
    (superAdminTab === 'More' &&
      (isMyProfileVisible ||
        isUsersManagementVisible ||
        isPaymentManagementVisible));

  const activeSuperAdminScreen =
    superAdminTab === 'More'
      ? isMyProfileVisible
        ? 'Profile:my-profile'
        : isUsersManagementVisible
          ? 'Profile:users'
          : isPaymentManagementVisible
            ? 'Profile:payments'
            : 'More'
      : superAdminTab;

  return (
    <View className="flex-1 bg-white">
      <View style={isSuperAdminFullscreen ? screenStyles.hidden : undefined}>
        <TopHeader
          adminName={adminName}
          adminEmail={adminEmail}
          activeScreen={activeSuperAdminScreen}
          onNavigate={handleSuperAdminDrawerNavigate}
          onTodayRegistrationsChange={setTodayRegistrationCount}
          onLogout={handleLogout}
          onProfilePress={() => handleTabChange('More')}
        />
      </View>

      <CachedScreen
        cacheKey="superadmin-Home"
        visited={visitedSuperAdminScreens.has('Home')}
        active={superAdminTab === 'Home'}
      >
        <SuperAdminHome
          onNavigate={handleTabChange}
          todayRegistrationCount={todayRegistrationCount}
        />
      </CachedScreen>
      <CachedScreen
        cacheKey="superadmin-G-Shops"
        visited={visitedSuperAdminScreens.has('G Shops')}
        active={superAdminTab === 'G Shops'}
      >
        <AllGoldShop
          onFullScreenShopPageChange={setIsShopPageFullscreenVisible}
        />
      </CachedScreen>
      <CachedScreen
        cacheKey="superadmin-Plans"
        visited={visitedSuperAdminScreens.has('Plans')}
        active={superAdminTab === 'Plans'}
      >
        <Subscriptions onPlanFormVisibilityChange={setIsPlanFormVisible} />
      </CachedScreen>
      <CachedScreen
        cacheKey="superadmin-Revenue"
        visited={visitedSuperAdminScreens.has('Revenue')}
        active={superAdminTab === 'Revenue'}
      >
        <Revenue />
      </CachedScreen>
      <CachedScreen
        cacheKey="superadmin-More"
        visited={visitedSuperAdminScreens.has('More')}
        active={superAdminTab === 'More'}
      >
        <Profile
          requestedDestination={profileDestinationRequest.destination}
          destinationRequestKey={profileDestinationRequest.key}
          onMyProfileVisibilityChange={setIsMyProfileVisible}
          onUsersManagementVisibilityChange={setIsUsersManagementVisible}
          onPaymentManagementVisibilityChange={setIsPaymentManagementVisible}
          onLogout={handleLogout}
        />
      </CachedScreen>

      <View style={isSuperAdminFullscreen ? screenStyles.hidden : undefined}>
        <BottomBar activeTab={superAdminTab} onTabPress={handleTabChange} />
      </View>
    </View>
  );
}

export default App;
