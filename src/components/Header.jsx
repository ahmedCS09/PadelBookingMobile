import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import Avatar from './Avatar';
import BrandLogo from './BrandLogo';
import ProfileModal from './ProfileModal';

const Header = ({ title, subtitle, showLogo = false }) => {
  const [profileVisible, setProfileVisible] = useState(false);
  const user = useSelector(state => state.auth.user);
  const insets = useSafeAreaInsets();
  const paddingTop = Math.max(14, insets.top + 8);

  return (
    <View style={[styles.container, { paddingTop }]}>
      {showLogo ? (
        // Fills the header so the logo is centered whatever is beside it
        <View
          style={[StyleSheet.absoluteFill, styles.logoLayer, { paddingTop }]}
          pointerEvents="none"
        >
          <BrandLogo width={150} />
        </View>
      ) : null}

      <View style={styles.titleBlock}>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      <TouchableOpacity
        onPress={() => setProfileVisible(true)}
        activeOpacity={0.8}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Open profile"
        accessibilityHint="Shows your account details, profile editing and logout"
      >
        <Avatar name={user?.name} imageUrl={user?.imageUrl} />
      </TouchableOpacity>

      <View style={styles.brandStripe}>
        <View style={styles.stripeBlue} />
        <View style={styles.stripeLime} />
      </View>

      {profileVisible ? (
        <ProfileModal onClose={() => setProfileVisible(false)} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
  },
  brandStripe: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    flexDirection: 'row',
  },
  stripeBlue: {
    flex: 1,
    backgroundColor: COLORS.brandBlue,
  },
  stripeLime: {
    flex: 1,
    backgroundColor: COLORS.brandLime,
  },
  logoLayer: {
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});

export default Header;
