import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Image, Pressable, Text } from 'react-native';
import CreateCustomer from '../src/Admin/Loans/CreateCustomer';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockPost = jest.fn();
const mockLaunchCamera = jest.fn();
const mockLaunchImageLibrary = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: (...args: unknown[]) => mockLaunchCamera(...args),
  launchImageLibrary: (...args: unknown[]) => mockLaunchImageLibrary(...args),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

beforeEach(() => {
  mockPost.mockReset().mockResolvedValue({
    status: 201,
    data: { id: 25, photo_url: '/api/loan-customers/photos/customer.jpg' },
  });
  mockLaunchCamera.mockReset().mockResolvedValue({
    assets: [
      {
        uri: 'file:///guarantor.jpg',
        fileName: 'guarantor.jpg',
        type: 'image/jpeg',
      },
    ],
  });
  mockLaunchImageLibrary.mockReset();
});

test('uses Tirupattur defaults and saves with only name and mobile', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CreateCustomer onBack={jest.fn()} onCreated={jest.fn()} />
      </CustomAlertProvider>,
    );
  });

  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Village / City' }).props.value,
  ).toBe('Tirupattur');
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'District' }).props.value,
  ).toBe('Tirupattur');
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'PIN Code' }).props.value,
  ).toBe('635601');
  expect(
    renderer.root
      .findByProps({ accessibilityLabel: 'State' })
      .findAllByType(Text)
      .some(text => text.props.children === 'Tamil Nadu'),
  ).toBe(true);
  expect(
    renderer.root
      .findByProps({ accessibilityLabel: 'KYC status' })
      .findAllByType(Text)
      .some(text => text.props.children === 'Verified'),
  ).toBe(true);
  expect(renderer.root.findAllByProps({ accessibilityLabel: 'Upload guarantor photo' })).toHaveLength(1);
  expect(renderer.root.findAllByProps({ accessibilityLabel: 'Take guarantor photo' })).toHaveLength(1);

  const fieldLabels = renderer.root
    .findAllByType(Text)
    .map(text => (Array.isArray(text.props.children) ? text.props.children.join('') : text.props.children));
  expect(fieldLabels).toContain('Full name *');
  expect(fieldLabels).toContain('Mobile *');
  expect(fieldLabels).toContain('Gender');
  expect(fieldLabels).not.toContain('Gender *');
  expect(fieldLabels).not.toContain('Email *');
  expect(fieldLabels).not.toContain('Password (defaults to mobile)');
  expect(fieldLabels.indexOf('Customer photo')).toBeGreaterThan(
    fieldLabels.indexOf('Gender'),
  );

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Full name' }).props.onChangeText('A Customer');
    renderer.root.findByProps({ accessibilityLabel: 'Mobile' }).props.onChangeText('9876543210');
  });
  const submitButton = renderer.root
    .findAllByType(Pressable)
    .find(button => button.findAllByType(Text).some(text => text.props.children === 'Create Customer'));
  expect(submitButton).toBeDefined();
  await act(async () => {
    await submitButton?.props.onPress();
  });

  const createRequest = mockPost.mock.calls.find(([path]) => path === '/loan-customers');
  expect(createRequest).toBeDefined();
  expect(createRequest?.[1]).toMatchObject({
    full_name: 'A Customer',
    mobile: '9876543210',
    city: 'Tirupattur',
    district: 'Tirupattur',
    state: 'Tamil Nadu',
    pincode: '635601',
    kyc_status: 'Verified',
    guarantor_photo_url: '',
  });
});

test('takes and previews the guarantor photo', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CreateCustomer onBack={jest.fn()} onCreated={jest.fn()} />
      </CustomAlertProvider>,
    );
  });

  await act(async () => {
    await renderer.root.findByProps({ testID: 'take-guarantor-photo' }).props.onPress();
  });

  expect(mockLaunchCamera).toHaveBeenCalledTimes(1);
  expect(
    renderer.root
      .findAllByType(Image)
      .some(image => image.props.source?.uri === 'file:///guarantor.jpg'),
  ).toBe(true);
});
