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
});
