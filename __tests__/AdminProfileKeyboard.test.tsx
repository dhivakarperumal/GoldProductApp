import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Keyboard, StyleSheet, type KeyboardEvent } from 'react-native';
import Profile from '../src/Admin/Profile/Profile';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockApiGet = jest.fn();

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');

  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, null, children),
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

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

beforeEach(() => {
  mockApiGet.mockResolvedValue({
    data: {
      user: {
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
      },
    },
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('adds bottom scroll space only while the profile keyboard is open', async () => {
  let onKeyboardShow: ((event: KeyboardEvent) => void) | undefined;
  jest
    .spyOn(Keyboard, 'addListener')
    .mockImplementation((eventName, listener) => {
      if (eventName === 'keyboardDidShow') {
        onKeyboardShow = listener;
      }

      return { remove: jest.fn() };
    });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <CustomAlertProvider>
          <Profile onLogout={jest.fn()} />
        </CustomAlertProvider>,
      );
      await new Promise<void>(resolve => setImmediate(resolve));
    });

    const profileScrollView = () =>
      renderer.root.findByProps({ testID: 'admin-profile' });
    expect(profileScrollView().props.contentContainerStyle).toBeUndefined();

    await act(async () => {
      onKeyboardShow?.({
        duration: 0,
        easing: 'keyboard',
        endCoordinates: { width: 0, height: 300, screenX: 0, screenY: 500 },
      });
    });

    expect(
      StyleSheet.flatten(profileScrollView().props.contentContainerStyle),
    ).toMatchObject({ paddingBottom: 192 });
  } finally {
    if (renderer) {
      act(() => renderer.unmount());
    }
  }
});
