import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import logo from '../assets/mainLogo.png';

// The PNG has wide transparent margins, so show only the wordmark area.
const IMAGE = { width: 2172, height: 724 };
const WORDMARK = { left: 32, top: 274, width: 2108, height: 162 };

const BrandLogo = ({ width = 240, style }) => {
  const scale = width / WORDMARK.width;
  return (
    <View
      style={[styles.crop, { width, height: WORDMARK.height * scale }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Padel Pulse"
    >
      <Image
        source={logo}
        style={[
          styles.image,
          {
            width: IMAGE.width * scale,
            height: IMAGE.height * scale,
            left: -WORDMARK.left * scale,
            top: -WORDMARK.top * scale,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  crop: {
    overflow: 'hidden',
  },
  image: {
    position: 'absolute',
  },
});

export default BrandLogo;
