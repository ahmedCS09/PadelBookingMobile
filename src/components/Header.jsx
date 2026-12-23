import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { logoutUser } from '../store/authSlice';
import { COLORS } from '../theme/colors';
import BrandLogo from './BrandLogo';

const Header = ({ title, subtitle, showLogo = false }) => {
  const [profileVisible, setProfileVisible] = useState(false);
  const dispatch = useDispatch();
  const user = useSelector(state => state.auth.user);
  const insets = useSafeAreaInsets();

  const displayName = user?.name || 'Padel Player';
  const displayEmail = user?.email || 'No email on account';
  const accountRole = user?.role || 'Player';
  const initials = displayName
    .split(' ')
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = () => {
    setProfileVisible(false);
    dispatch(logoutUser());
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: Math.max(14, insets.top + 8) },
      ]}
    >
      <View style={styles.titleBlock}>
        {showLogo ? <BrandLogo width={150} style={styles.logo} /> : null}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      <TouchableOpacity
        style={styles.profileButton}
        onPress={() => setProfileVisible(true)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Open profile"
        accessibilityHint="Shows your account details and logout option"
      >
        <View style={styles.avatarButton}>
          <Text style={styles.avatarText}>{initials || 'P'}</Text>
        </View>
        <Text style={styles.profileButtonText}>Profile</Text>
      </TouchableOpacity>

      <View style={styles.brandStripe}>
        <View style={styles.stripeBlue} />
        <View style={styles.stripeLime} />
      </View>

      <Modal
        visible={profileVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProfileVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setProfileVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Close profile"
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalAvatar}>
                <Text style={styles.modalAvatarText}>{initials || 'P'}</Text>
              </View>
              <View style={styles.modalUserInfo}>
                <Text style={styles.modalName}>{displayName}</Text>
                <Text style={styles.modalEmail}>{displayEmail}</Text>
              </View>
            </View>

            <Text style={styles.profileTitle}>Profile</Text>
            <View style={styles.divider} />

            <View style={styles.profileMetaRow}>
              <Text style={styles.metaLabel}>Account type</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{accountRole}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
              activeOpacity={0.85}
            >
              <Text style={styles.logoutText}>Log out</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setProfileVisible(false)}
            >
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  logo: {
    marginBottom: 10,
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
  avatarButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    paddingRight: 11,
    paddingLeft: 3,
    paddingVertical: 3,
  },
  profileButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  avatarText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 22,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  modalAvatarText: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: '700',
  },
  modalUserInfo: {
    flex: 1,
  },
  modalName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalEmail: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  profileTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 18,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  profileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metaLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  badge: {
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '600',
  },
  logoutButton: {
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  closeButton: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  closeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default Header;
