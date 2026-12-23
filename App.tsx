import React, { useEffect } from 'react';
import { Linking, StatusBar } from 'react-native';
import { StripeProvider, useStripe } from '@stripe/stripe-react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import store from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import { COLORS } from './src/theme/colors';
import {
  STRIPE_PUBLISHABLE_KEY,
  STRIPE_URL_SCHEME,
} from './src/utils/Constants';

// Returns the user to the payment sheet after bank (3D Secure) approval.
function StripeRedirectHandler() {
  const { handleURLCallback } = useStripe();

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleURLCallback(url);
    });
    return () => subscription.remove();
  }, [handleURLCallback]);

  return null;
}

function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
        <StripeProvider
          publishableKey={STRIPE_PUBLISHABLE_KEY}
          urlScheme={STRIPE_URL_SCHEME}
        >
          <StripeRedirectHandler />
          <AppNavigator />
        </StripeProvider>
      </SafeAreaProvider>
    </Provider>
  );
}

export default App;
