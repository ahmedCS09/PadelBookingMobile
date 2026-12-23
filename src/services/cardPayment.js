import { Alert } from 'react-native';
import {
  initPaymentSheet,
  PaymentSheetError,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import { STRIPE_URL_SCHEME } from '../utils/Constants';
import { getApiErrorMessage } from './api';
import { checkSaved, saveAndVerify } from './verifiedSave';

/**
 * Collects a card payment. Resolves to the payment intent ID once the card is
 * charged, or null if the user closed the sheet. Throws if the payment failed.
 */
export const payByCard = async (createIntent, user) => {
  const { data } = await createIntent();
  const clientSecret = data?.clientSecret;
  if (!clientSecret) {
    throw new Error('The server did not return payment details.');
  }

  const setup = await initPaymentSheet({
    merchantDisplayName: 'Padel Pulse',
    paymentIntentClientSecret: clientSecret,
    returnURL: `${STRIPE_URL_SCHEME}://stripe-redirect`,
    defaultBillingDetails: {
      ...(user?.name ? { name: user.name } : {}),
      ...(user?.email ? { email: user.email } : {}),
    },
  });
  if (setup.error) {
    throw new Error(setup.error.message);
  }

  const result = await presentPaymentSheet();
  if (result.error) {
    if (result.error.code === PaymentSheetError.Canceled) {
      return null;
    }
    throw new Error(result.error.message);
  }
  return clientSecret.split('_secret_')[0];
};

/**
 * Records a payment that has already been charged. On failure the user can
 * retry saving without paying again. Resolves to whether it was saved.
 * `wasSaved` looks the record up, so a lost reply never saves it twice.
 */
export const recordPayment = async (paymentIntentId, save, wasSaved) => {
  try {
    await saveAndVerify(() => save(paymentIntentId), wasSaved);
    return true;
  } catch (error) {
    // 409 is final: for example, the slot was taken and the card refunded.
    if (error?.response?.status === 409) {
      throw error;
    }
    const retry = await new Promise(resolve => {
      Alert.alert(
        'Payment received, but not saved',
        `Do not pay again. ${getApiErrorMessage(
          error,
          'Please retry saving.',
        )}\n\nIf this continues, contact support with reference ${paymentIntentId}.`,
        [
          { text: 'Close', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Retry', onPress: () => resolve(true) },
        ],
        { cancelable: false },
      );
    });
    if (!retry) {
      return false;
    }
    return (
      (await checkSaved(wasSaved)) ||
      recordPayment(paymentIntentId, save, wasSaved)
    );
  }
};
