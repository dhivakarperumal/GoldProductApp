import React, { useState } from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AdminTabBar, {
  AdminTab,
  OrdersQuickOption,
} from '../src/Admin/Navigation/AdminTabBar';

jest.mock('react-native-safe-area-context', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');

  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const tabLabels: Array<{ tab: AdminTab; label: string }> = [
  { tab: 'Dashboard', label: 'Home' },
  { tab: 'Loans', label: 'Loans' },
  { tab: 'Orders', label: 'Orders' },
  { tab: 'Products', label: 'Products' },
  { tab: 'More', label: 'More' },
];

function AdminTabBarHarness({
  onOrdersOptionSelect,
}: {
  onOrdersOptionSelect?: (option: OrdersQuickOption) => void;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>('Dashboard');

  return (
    <SafeAreaProvider>
      <AdminTabBar
        activeTab={activeTab}
        onTabPress={setActiveTab}
        onOrdersOptionSelect={option => {
          onOrdersOptionSelect?.(option);
          setActiveTab('Orders');
        }}
      />
    </SafeAreaProvider>
  );
}

test('removes the empty spacer above the bottom bar while keeping the orders button floating', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(<AdminTabBarHarness />);
  });

  expect(
    renderer.root.findByProps({
      className: 'relative h-[64px] justify-end',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({
      testID: 'admin-tab-background-Orders',
    }).props.className,
  ).toBe('h-full w-[76px] items-center justify-end pb-[7px]');
  expect(
    renderer.root
      .findAllByType(Text)
      .filter(node => node.props.children === 'Orders'),
  ).toHaveLength(0);
  expect(
    renderer.root.findByProps({
      className: 'absolute rounded-full bg-[#F8F7F2] p-[3.5px]',
    }).props.style[0],
  ).toMatchObject({ left: '50%', top: -14 });
});

test('switches side tabs directly and opens bottom sheet on plus tap for Billing or Take Order', async () => {
  const onOrdersOptionSelect = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <AdminTabBarHarness onOrdersOptionSelect={onOrdersOptionSelect} />,
    );
  });

  const expectOnlyActive = (activeLabel: string) => {
    for (const { tab, label } of tabLabels) {
      const button = renderer.root.findByProps({ accessibilityLabel: label });
      expect(button.props.accessibilityState?.selected).toBe(
        label === activeLabel,
      );
      expect(
        renderer.root.findByProps({
          testID: `admin-tab-background-${tab}`,
        }).props.style,
      ).toMatchObject(
        tab === 'Orders'
          ? { backgroundColor: 'transparent' }
          : {
              borderRadius: 12,
              backgroundColor:
                label === activeLabel
                  ? 'rgba(244, 201, 93, 0.2)'
                  : 'transparent',
            },
      );
    }
  };
  const expectActiveIndicatorRounded = (label: string) => {
    const indicator = renderer.root.findByProps({
      testID: `admin-tab-indicator-${tabLabels.find(tab => tab.label === label)?.tab}`,
    });
    expect(indicator.props.style).toMatchObject({ borderRadius: 16 });
  };

  expectOnlyActive('Home');
  expectActiveIndicatorRounded('Home');

  for (const label of ['Loans', 'Products', 'More']) {
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: label }).props.onPress();
    });
    expectOnlyActive(label);
    expectActiveIndicatorRounded(label);
  }

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Orders' }).props.onPress();
  });
  expect(renderer.root.findByProps({ testID: 'orders-action-sheet' })).toBeTruthy();

  await act(async () => {
    renderer.root.findByProps({ testID: 'orders-sheet-billing' }).props.onPress();
  });
  expect(onOrdersOptionSelect).toHaveBeenCalledWith('billing');
  expectOnlyActive('Orders');

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Orders' }).props.onPress();
  });
  await act(async () => {
    renderer.root
      .findByProps({ testID: 'orders-sheet-tack-order' })
      .props.onPress();
  });
  expect(onOrdersOptionSelect).toHaveBeenCalledWith('orders');
  expectOnlyActive('Orders');

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Home' }).props.onPress();
  });
  expectOnlyActive('Home');
});

test('keeps the active Orders button yellow without a border', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <AdminTabBar activeTab="Orders" onTabPress={jest.fn()} />
      </SafeAreaProvider>,
    );
  });

  const ordersBackground = renderer.root.findByProps({
    testID: 'admin-tab-background-Orders',
  });
  expect(ordersBackground.props.style).toEqual({
    backgroundColor: 'transparent',
  });
  expect(ordersBackground.props.style.borderWidth).toBeUndefined();

  const ordersButton = renderer.root.findByProps({
    accessibilityLabel: 'Orders',
  });
  expect(ordersButton.props.className).toContain('bg-[#F4C95D]');
  expect(ordersButton.props.className).not.toContain('border-');

  const plusIcon = renderer.root.findByProps({ size: 25 });
  expect(plusIcon.props.color).toBe('#153B35');
});
