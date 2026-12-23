import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { pickAndUploadPhoto } from '../services/photoUpload';
import { logoutUser, updateProfile } from '../store/authSlice';
import { COLORS } from '../theme/colors';
import Avatar from './Avatar';

const ProfileModal = ({ onClose }) => {
  const dispatch = useDispatch();
  const user = useSelector(state => state.auth.user);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [photo, setPhoto] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = uploading || saving;

  const startEditing = () => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setPhoto(null);
    setEditing(true);
  };

  const close = () => {
    if (!saving) {
      onClose();
    }
  };

  const handleLogout = () => {
    onClose();
    dispatch(logoutUser());
  };

  const changePhoto = async () => {
    setUploading(true);
    const uploaded = await pickAndUploadPhoto();
    if (uploaded) {
      setPhoto(uploaded);
    }
    setUploading(false);
  };

  const handleSave = async () => {
    const newName = name.trim();
    const newEmail = email.trim().toLowerCase();
    if (!newName) {
      Alert.alert('Check your details', 'Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      Alert.alert('Check your details', 'Enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      await dispatch(
        updateProfile({
          name: newName,
          email: newEmail,
          imageUrl: photo?.imageUrl || user?.imageUrl || null,
          imagePublicId: photo?.imagePublicId || user?.imagePublicId || null,
        }),
      ).unwrap();
      setEditing(false);
      Alert.alert('Profile updated', 'Your changes have been saved.');
    } catch (message) {
      Alert.alert('Could not update profile', String(message));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close profile"
        />
        <View style={styles.card}>
          <View style={styles.avatar}>
            <Avatar
              name={editing ? name : user?.name}
              imageUrl={photo?.imageUrl || user?.imageUrl}
              size={84}
            />
          </View>

          {editing ? (
            <>
              <TouchableOpacity
                style={styles.textButton}
                onPress={changePhoto}
                disabled={busy}
              >
                {uploading ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : (
                  <Text style={styles.photoText}>
                    {photo || user?.imageUrl ? 'Change photo' : 'Upload photo'}
                  </Text>
                )}
              </TouchableOpacity>
              <Text style={styles.label}>Full name</Text>
              <TextInput
                style={styles.input}
                placeholder="Your full name"
                placeholderTextColor={COLORS.textMuted}
                value={name}
                onChangeText={setName}
              />
              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                placeholder="name@domain.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
              />
              <TouchableOpacity
                style={[styles.primaryButton, busy && styles.disabled]}
                onPress={handleSave}
                disabled={busy}
              >
                {saving ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.buttonText}>Save changes</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.textButton}
                onPress={() => {
                  setPhoto(null);
                  setEditing(false);
                }}
                disabled={busy}
              >
                <Text style={styles.closeText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.name}>{user?.name || 'Padel Player'}</Text>
              <Text style={styles.email}>
                {user?.email || 'No email on account'}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Account type</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{user?.role || 'Player'}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={startEditing}
              >
                <Text style={styles.buttonText}>Update profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, styles.logoutButton]}
                onPress={handleLogout}
              >
                <Text style={styles.buttonText}>Log out</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.textButton} onPress={close}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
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
  avatar: {
    alignItems: 'center',
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 12,
  },
  email: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 16,
    paddingTop: 16,
    marginBottom: 10,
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
    textTransform: 'capitalize',
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  logoutButton: {
    backgroundColor: COLORS.danger,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  textButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  photoText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  closeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ProfileModal;
