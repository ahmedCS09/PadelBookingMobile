import { Alert } from 'react-native';
import {
  initPaymentSheet,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import { payByCard, recordPayment } from '../src/services/cardPayment';

jest.mock('axios', () => ({ create: () => ({}) }));
jest.mock('@stripe/stripe-react-native', () => ({
  initPaymentSheet: jest.fn(),
  presentPaymentSheet: jest.fn(),
  PaymentSheetError: { Canceled: 'Canceled' },
}));

const createIntent = async () => ({
  data: { clientSecret: 'pi_123_secret_abc' },
});

beforeEach(() => {
  initPaymentSheet.mockResolvedValue({});
  presentPaymentSheet.mockResolvedValue({});
});

test('returns the payment intent ID after a successful charge', async () => {
  await expect(payByCard(createIntent)).resolves.toBe('pi_123');
});

test('returns null when the user closes the sheet', async () => {
  presentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled' } });
  await expect(payByCard(createIntent)).resolves.toBeNull();
});

test('throws when the card is declined or the intent is missing', async () => {
  presentPaymentSheet.mockResolvedValue({
    error: { code: 'Failed', message: 'Card declined' },
  });
  await expect(payByCard(createIntent)).rejects.toThrow('Card declined');
  await expect(payByCard(async () => ({ data: {} }))).rejects.toThrow(
    'payment details',
  );
});

test('retries saving a charged payment without charging again', async () => {
  presentPaymentSheet.mockClear();
  jest
    .spyOn(Alert, 'alert')
    .mockImplementation((title, message, buttons) => buttons[1].onPress());
  const save = jest
    .fn()
    .mockRejectedValueOnce({ response: { status: 500 } })
    .mockResolvedValueOnce({});
  await expect(recordPayment('pi_123', save, async () => false)).resolves.toBe(
    true,
  );
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith('pi_123');
  expect(presentPaymentSheet).not.toHaveBeenCalled();
});
