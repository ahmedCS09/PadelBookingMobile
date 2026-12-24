import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { COLORS } from '../theme/colors';
import { API_URL } from '../utils/Constants';
import { buildMapHtml, getPin } from '../utils/location';

const parseMessage = data => {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

const openOutside = ({ url }) => {
  if (url.startsWith('about:') || url.startsWith(API_URL)) {
    return true;
  }
  Linking.openURL(url).catch(() => {});
  return false;
};

/** A Leaflet map showing a pin. Pass onPick to let the user place it. */
const LocationMap = ({ pin, label, onPick, style }) => {
  const webView = useRef(null);
  const canPick = Boolean(onPick);
  const buildHtml = () => buildMapHtml({ pin, label, canPick });
  // Built once, since new HTML would reload the map after every pick.
  const [html, setHtml] = useState(buildHtml);
  const [failed, setFailed] = useState(false);

  const handleMessage = event => {
    const message = parseMessage(event.nativeEvent.data);
    if (message?.type === 'error') {
      setFailed(true);
    } else if (message?.type === 'pick') {
      const picked = getPin(message);
      if (picked) {
        onPick?.(picked);
      }
    }
  };

  const retry = () => {
    setHtml(buildHtml());
    setFailed(false);
  };

  const clear = () => {
    webView.current?.injectJavaScript(
      'window.clearPin && window.clearPin(); true;',
    );
    onPick(null);
  };

  return (
    <View>
      <View style={[styles.map, style]}>
        {failed ? (
          <View style={styles.message}>
            <Text style={styles.messageText}>
              Could not load the map. Check your connection.
            </Text>
            <TouchableOpacity style={styles.button} onPress={retry}>
              <Text style={styles.buttonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <WebView
            ref={webView}
            // OpenStreetMap needs a Referer, which the base URL provides.
            source={{ html, baseUrl: API_URL }}
            originWhitelist={['*']}
            onMessage={handleMessage}
            onError={() => setFailed(true)}
            // The phone can stop the web page to free memory.
            onRenderProcessGone={() => setFailed(true)}
            onContentProcessDidTerminate={() => setFailed(true)}
            onShouldStartLoadWithRequest={openOutside}
            setSupportMultipleWindows={false}
            nestedScrollEnabled
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.message]}>
                <ActivityIndicator color={COLORS.primary} />
              </View>
            )}
          />
        )}
      </View>
      {canPick && pin ? (
        <TouchableOpacity style={styles.button} onPress={clear}>
          <Text style={styles.buttonText}>Clear pin</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  map: {
    height: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: COLORS.surfaceMuted,
  },
  messageText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  button: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default LocationMap;
