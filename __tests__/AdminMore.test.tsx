import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import More from '../src/Admin/More/More';

test('shows Admin Profile first and Customer View Products below it in More', () => {
  const onNavigate = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<More onNavigate={onNavigate} />);
  });

  const firstOption = renderer.root.findByProps({
    testID: 'admin-more-option-profile',
  });
  expect(firstOption.findAllByType(Text)[0].props.children).toBe(
    'Admin Profile',
  );
  const catalogOption = renderer.root.findByProps({
    testID: 'admin-more-option-customerViewProducts',
  });
  expect(catalogOption.findAllByType(Text)[0].props.children).toBe(
    'Customer View Products',
  );
  const productCatalogOption = renderer.root.findByProps({
    testID: 'admin-more-option-catalog',
  });
  expect(productCatalogOption.findAllByType(Text)[0].props.children).toBe(
    'Product Catalog',
  );
  const productNamesOption = renderer.root.findByProps({
    testID: 'admin-more-option-productNames',
  });
  expect(productNamesOption.findAllByType(Text)[0].props.children).toBe(
    'Product Names',
  );
  const billingOption = renderer.root.findByProps({
    testID: 'admin-more-option-billing',
  });
  expect(billingOption.findAllByType(Text)[0].props.children).toBe('Billing');
  const completeLoansOption = renderer.root.findByProps({
    testID: 'admin-more-option-completeLoans',
  });
  expect(completeLoansOption.findAllByType(Text)[0].props.children).toBe(
    'Complete Loan',
  );
  const stickerPrintOption = renderer.root.findByProps({
    testID: 'admin-more-option-stickerPrint',
  });
  const codeSettingsOption = renderer.root.findByProps({
    testID: 'admin-more-option-codeSettings',
  });
  const userManagementOption = renderer.root.findByProps({
    testID: 'admin-more-option-userManagement',
  });
  expect(stickerPrintOption.findAllByType(Text)[0].props.children).toBe(
    'Loan Sticker Print',
  );
  const customersOption = renderer.root.findByProps({
    testID: 'admin-more-option-loanCustomers',
  });
  expect(customersOption.findAllByType(Text)[0].props.children).toBe(
    'Customers',
  );

  act(() => {
    firstOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('profile');

  act(() => {
    catalogOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenCalledWith('customerViewProducts');
  act(() => {
    productCatalogOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('catalog');
  act(() => {
    productNamesOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('productNames');

  act(() => {
    billingOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('billing');

  act(() => {
    completeLoansOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('completeLoans');

  act(() => {
    customersOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('loanCustomers');

  act(() => {
    stickerPrintOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('stickerPrint');

  act(() => {
    codeSettingsOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('codeSettings');

  act(() => {
    userManagementOption.props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('userManagement');
});

test('renders More menu option cards at a consistent height', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<More onNavigate={jest.fn()} />);
  });
  const cards = renderer.root.findAll(
    node =>
      typeof node.props.testID === 'string' &&
      node.props.testID.startsWith('admin-more-option-'),
  );
  expect(cards.length).toBeGreaterThan(1);
  expect(cards.map(card => card.props.style.height)).toEqual(
    cards.map(() => 72),
  );
  expect(
    cards.every(card =>
      card.findAllByType(Text).some(text => text.props.numberOfLines === 1),
    ),
  ).toBe(true);
});

test('places Reports immediately below Receipt Settings and navigates to it', () => {
  const onNavigate = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  act(() => {
    renderer = ReactTestRenderer.create(<More onNavigate={onNavigate} />);
  });

  const optionIds = Array.from(new Set(
    renderer.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('admin-more-option-'),
    ).map(option => option.props.testID),
  ));
  const receiptSettingsIndex = optionIds.indexOf('admin-more-option-receiptSettings');
  const reportsIndex = optionIds.indexOf('admin-more-option-reports');
  expect(reportsIndex).toBe(receiptSettingsIndex + 1);

  act(() => {
    renderer.root.findByProps({ testID: 'admin-more-option-reports' }).props.onPress();
  });
  expect(onNavigate).toHaveBeenLastCalledWith('reports');
});
