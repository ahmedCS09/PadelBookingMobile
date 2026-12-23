import React from 'react';
import { Alert, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { presentPaymentSheet } from '@stripe/stripe-react-native';
import BookSlotScreen from '../src/screens/BookSlotScreen';
import {
  bookingsAPI,
  courtsAPI,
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
  const item = { id: 1, name: 'Racket', price: '200.00', quantity: 2 };
  jest.spyOn(shopAPI, 'getProducts').mockResolvedValue({ data: [item] });
  jest
    .spyOn(shopAPI, 'getCart')
    .mockResolvedValue({ data: [{ ...item, id: 5, product_id: 1 }] });
});

const openCourt = async () => {
  const { root } = await render(
    <BookSlotScreen
      route={{ params: { court: { id: 3, name: 'Black Court' } } }}
      navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
    />,
  );
  await press(root, '>'); // Next month, so no slot is in the past.
  await press(root, '1:00 PM - 2:00 PM');
  return root;
};

test('books a court with payment at the venue', async () => {
  const root = await openCourt();
  await press(root, 'Book Court');
  expect(bookingsAPI.create).toHaveBeenCalledWith(
    7,
    3,
    expect.objectContaining({
      timeSlot: '1:00 PM - 2:00 PM',
      paymentMethod: 'cash_on_visit',
      totalPrice: 1500,
    }),
  );
  expect(presentPaymentSheet).not.toHaveBeenCalled();
});

test('books a court by card', async () => {
  const root = await openCourt();
  await press(root, 'Card');
  await press(root, 'Pay & Book');
  expect(paymentsAPI.createCourtPaymentIntent).toHaveBeenCalledWith({
    userId: 7,
    courtId: 3,
    totalPrice: 1500,
  });
  expect(paymentsAPI.confirmCourtBooking).toHaveBeenCalledWith(
    expect.objectContaining({ userId: 7, courtId: 3, paymentIntentId: 'pi_9' }),
  );
  expect(bookingsAPI.create).not.toHaveBeenCalled();
});

test('does not book when the card sheet is closed', async () => {
  presentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled' } });
  const root = await openCourt();
  await press(root, 'Card');
  await press(root, 'Pay & Book');
  expect(paymentsAPI.confirmCourtBooking).not.toHaveBeenCalled();
  expect(bookingsAPI.create).not.toHaveBeenCalled();
});

test('confirms a saved booking when the reply is lost', async () => {
  const root = await openCourt();
  bookingsAPI.create.mockImplementation(async (userId, courtId, booking) => {
    courtsAPI.getBookingsByCourtId.mockResolvedValue({
      data: [
        {
          user_id: userId,
          date: booking.date,
          time_slot: booking.timeSlot,
          status: 'confirmed',
        },
      ],
    });
    throw new Error('Network Error');
  });
  await press(root, 'Book Court');
  expect(bookingsAPI.create).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Booking Confirmed',
    expect.any(String),
    expect.any(Array),
  );
});

test('reports a real rejection from the server', async () => {
  const root = await openCourt();
  bookingsAPI.create.mockRejectedValue({
    response: { status: 500, data: { message: 'Failed to book court' } },
  });
  await press(root, 'Book Court');
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Booking Failed',
    'Failed to book court',
  );
});
