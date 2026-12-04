import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import CreateCustomer from '../src/Admin/Loans/CreateCustomer';
import { CustomAlertProvider } from '../src/Components/CustomAlert';

const mockPost = jest.fn();
const mockGet = jest.fn();
const mockPut = jest.fn();

jest.mock('../src/api', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
  },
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
  mockGet.mockReset();
  mockPut.mockReset();
  mockPost.mockReset().mockResolvedValue({
    status: 201,
    data: { id: 25, photo_url: '/api/loan-customers/photos/customer.jpg' },
  });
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
  expect(renderer.root.findByProps({ testID: 'upload-customer-photo' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'take-customer-photo' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'upload-guarantor-photo' })).toBeDefined();
  expect(renderer.root.findByProps({ testID: 'take-guarantor-photo' })).toBeDefined();

  const fieldLabels = renderer.root
    .findAllByType(Text)
    .map(text => (Array.isArray(text.props.children) ? text.props.children.join('') : text.props.children));
  expect(fieldLabels).toContain('Full name *');
  expect(fieldLabels).toContain('Mobile *');
  expect(fieldLabels).toContain('Gender');
  expect(fieldLabels).not.toContain('Gender *');
  expect(fieldLabels).not.toContain('Email *');
  expect(fieldLabels).not.toContain('Password (defaults to mobile)');
  expect(
    fieldLabels.filter(
      (label): label is string =>
        typeof label === 'string' && label.endsWith(' *'),
    ),
  ).toEqual(['Full name *', 'Mobile *']);
  expect(fieldLabels.indexOf('Customer photo')).toBeGreaterThan(
    fieldLabels.indexOf('Gender'),
  );

  await act(async () => {
    renderer.root.findByProps({ accessibilityLabel: 'Full name' }).props.onChangeText('A Customer');
    renderer.root.findByProps({ accessibilityLabel: 'Mobile' }).props.onChangeText('9876543210');
  });
  const submitButton = renderer.root.findByProps({
    testID: 'create-customer-submit',
  });
  await act(async () => {
    await submitButton.props.onPress();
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

test('loads and updates an existing customer without sending a password', async () => {
  const onSaved = jest.fn();
  mockGet.mockResolvedValue({
    data: {
      id: 25,
      full_name: 'Existing Customer',
      mobile: '9876543210',
      gender: 'Female',
      city: 'Tirupattur',
      district: 'Tirupattur',
      state: 'Tamil Nadu',
      pincode: '635601',
      kyc_status: 'Verified',
      customer_type: 'Individual',
      guarantor_email: 'guarantor@example.com',
    },
  });
  mockPut.mockResolvedValue({
    status: 200,
    data: { id: 25 },
  });
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(
      <CustomAlertProvider>
        <CreateCustomer
          customerId={25}
          onBack={jest.fn()}
          onCreated={onSaved}
        />
      </CustomAlertProvider>,
    );
    await new Promise<void>(resolve => setImmediate(resolve));
  });

  expect(mockGet).toHaveBeenCalledWith('/loan-customers/25');
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Full name' }).props.value,
  ).toBe('Existing Customer');
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Guarantor email' }).props.value,
  ).toBe('guarantor@example.com');

  await act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Full name' })
      .props.onChangeText('Updated Customer');
    renderer.root
      .findByProps({ accessibilityLabel: 'Guarantor email' })
      .props.onChangeText('updated@example.com');
  });
  await act(async () => {
    await renderer.root
      .findByProps({ testID: 'create-customer-submit' })
      .props.onPress();
  });

  expect(mockPut).toHaveBeenCalledWith(
    '/loan-customers/25',
    expect.objectContaining({
      full_name: 'Updated Customer',
      mobile: '9876543210',
      customer_type: 'Individual',
      guarantor_email: 'updated@example.com',
    }),
  );
  expect(mockPut.mock.calls[0][1]).not.toHaveProperty('password');
});
