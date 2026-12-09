import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import Profile from '../src/Admin/Profile/Profile';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockApiGet = jest.fn();
jest.setTimeout(20000);

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockApiGet(...args),
    put: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
  },
  API_BASE_URL: 'https://example.com/api',
}));

test('displays the linked shop details and subscription plan history', async () => {
  mockApiGet.mockImplementation(async (path: string) => {
    if (path === '/auth/me') {
      return {
        data: {
          user: {
            user_id: 'admin-1',
            name: 'Admin User',
            username: 'admin',
            email: 'admin@example.com',
            gold_shop_name: 'Asha Jewellers',
          },
        },
      };
    }
    if (path === '/receipt-settings') {
      return {
        data: {
          shopName: 'Asha Jewellers',
          logoUrl: '',
          address: '12 Main Road',
          gstNumber: 'GST-123',
          phone: '9876543210',
          email: 'shop@example.com',
          footerMessage: 'Thank you',
        },
      };
    }
    if (path === '/subscriptions/history') {
      return {
        data: {
          history: {
            current: {
              subscription_id: 7,
              plan_name: 'Gold Plus',
              plan_type: 'live',
              duration: 'yearly',
              amount: 12000,
              start_date: '2026-01-01',
              end_date: '2026-12-31',
              payment_status: 'paid',
              subscription_status: 'active',
            },
            upcoming: [{
              subscription_id: 8,
              plan_name: 'Gold Pro',
              plan_type: 'live',
              duration: 'yearly',
              amount: 18000,
              start_date: '2027-01-01',
              end_date: '2027-12-31',
              payment_status: 'pending',
              subscription_status: 'pending',
            }],
            previous: [],
          },
        },
      };
    }
    throw new Error(`Unexpected request: ${path}`);
  });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <Profile onLogout={jest.fn()} />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-menu' }).props.onPress());
  expect(renderer.root.findByProps({ testID: 'admin-profile-section-sidebar-modal' }).props.visible).toBe(true);
  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-close' }).props.onPress());
  expect(renderer.root.findByProps({ testID: 'admin-profile-section-sidebar-modal' }).props.visible).toBe(false);

  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-menu' }).props.onPress());
  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-shop' }).props.onPress());
  expect(renderer.root.findByProps({ testID: 'admin-profile-section-sidebar-modal' }).props.visible).toBe(false);
  expect(renderer.root.findByProps({ testID: 'admin-profile-shop-details' })).toBeDefined();
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'GST-123')).toBe(true);

  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-menu' }).props.onPress());
  act(() => renderer.root.findByProps({ testID: 'admin-profile-section-subscriptions' }).props.onPress());
  expect(renderer.root.findByProps({ testID: 'admin-profile-subscriptions' })).toBeDefined();
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Gold Plus')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => text.props.children === 'Gold Pro')).toBe(true);
});
