import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

/** Round profile photo, or the first letter of the name without one. */
const Avatar = ({ name, imageUrl, size = 40 }) => {
  const [failedUrl, setFailedUrl] = useState(null);
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={shape}
        onError={() => setFailedUrl(imageUrl)}
      />
    );
  }
  return (
    <View style={[styles.letterCircle, shape]}>
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>
        {(name?.trim()[0] || 'P').toUpperCase()}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  letterCircle: {
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    color: COLORS.white,
    fontWeight: '700',
  },
});

export default Avatar;
