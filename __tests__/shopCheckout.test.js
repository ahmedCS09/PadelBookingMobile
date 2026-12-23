import React from 'react';
import { Alert, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { presentPaymentSheet } from '@stripe/stripe-react-native';
import ShopScreen from '../src/screens/ShopScreen';
import {
  bookingsAPI,
  courtsAPI,
  ordersAPI,
  paymentsAPI,
  shopAPI,
} from '../src/services/api';

const mockUser = { id: 7, name: 'Test Player', email: 'player@example.com' };
jest.mock('react-redux', () => ({
  useSelector: selector => selector({ auth: { user: mockUser } }),
}));
jest.mock('../src/components/Header', () => () => null);

const textOf = node =>
  typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
const press = async (root, label) => {
  const button = root
    .findAllByType(TouchableOpacity)
    .find(node => textOf(node).includes(label) && !node.props.disabled);
  if (!button) {
    throw new Error(`No enabled button: ${label}`);
  }
  await act(async () => button.props.onPress());
};
let renderer;
const render = async element => {
  await act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};

jest.setTimeout(30000);

afterEach(async () => {
  await act(async () => renderer.unmount());
});

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  presentPaymentSheet.mockReset().mockResolvedValue({});
  const intent = async () => ({ data: { clientSecret: 'pi_9_secret_x' } });
  jest
    .spyOn(paymentsAPI, 'createCourtPaymentIntent')
    .mockImplementation(intent);
  jest.spyOn(paymentsAPI, 'createShopPaymentIntent').mockImplementation(intent);
  for (const [api, name] of [
    [bookingsAPI, 'create'],
    [paymentsAPI, 'confirmCourtBooking'],
    [paymentsAPI, 'confirmShopOrder'],
    [paymentsAPI, 'createCODOrder'],
  ]) {
    jest.spyOn(api, name).mockReset().mockResolvedValue({ data: {} });
  }
  jest.spyOn(courtsAPI, 'getBookingsByCourtId').mockResolvedValue({ data: [] });
  jest.spyOn(ordersAPI, 'getMine').mockResolvedValue({ data: [{ id: 1 }] });
  const item = { id: 1, name: 'Racket', price: '200.00', quantity: 2 };
  jest.spyOn(shopAPI, 'getProducts').mockResolvedValue({ data: [item] });
  jest
    .spyOn(shopAPI, 'getCart')
    .mockResolvedValue({ data: [{ ...item, id: 5, product_id: 1 }] });
});

test('places a shop order by card', async () => {
  const { root } = await render(<ShopScreen />);
  await press(root, 'Checkout');
  await press(root, 'Card');
  await press(root, 'Pay PKR 400');
  expect(paymentsAPI.confirmShopOrder).toHaveBeenCalledWith({
    userId: 7,
    paymentIntentId: 'pi_9',
  });
  expect(paymentsAPI.createCODOrder).not.toHaveBeenCalled();
});

test('places a cash-on-delivery shop order', async () => {
  const { root } = await render(<ShopScreen />);
  await press(root, 'Checkout');
  for (const [placeholder, value] of [
    ['Phone', '0300'],
    ['Street address', 'Street 1'],
    ['City', 'Karachi'],
    ['Postal code', '75300'],
  ]) {
    const input = root
      .findAllByType(TextInput)
      .find(node => node.props.placeholder === placeholder);
    await act(async () => input.props.onChangeText(value));
  }
  await press(root, 'Place COD order');
  expect(paymentsAPI.createCODOrder).toHaveBeenCalledWith(
    expect.objectContaining({
      userId: 7,
      city: 'Karachi',
      postalCode: '75300',
    }),
  );
  expect(presentPaymentSheet).not.toHaveBeenCalled();
});

test('reports a card order as placed when the reply is lost', async () => {
  ordersAPI.getMine
    .mockResolvedValueOnce({ data: [{ id: 1 }] })
    .mockResolvedValue({ data: [{ id: 1 }, { id: 2 }] });
  paymentsAPI.confirmShopOrder.mockRejectedValue(new Error('Network Error'));
  const { root } = await render(<ShopScreen />);
  await press(root, 'Checkout');
  await press(root, 'Card');
  await press(root, 'Pay PKR 400');
  expect(paymentsAPI.confirmShopOrder).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Order placed',
    expect.any(String),
  );
});
