import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSelector } from 'react-redux';
import { getApiErrorMessage } from '../services/api';
import { pickAndUploadPhoto } from '../services/photoUpload';
import { COLORS } from '../theme/colors';
import { formatDateInput, getFormErrors } from '../utils/adminForms';
import LocationMap from './LocationMap';

const getInitialValues = form =>
  Object.fromEntries(
    form.fields.map(({ name, initial = '' }) => [name, initial]),
  );

const CreateFormModal = ({ form, onClose, onCreated }) => {
  const [values, setValues] = useState(() => getInitialValues(form));
  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const setValue = (name, value) => {
    setValues(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: null }));
  };

  const close = () => {
    if (!saving) {
      onClose();
    }
  };

  const pickImage = async () => {
    setUploading(true);
    const uploaded = await pickAndUploadPhoto();
    if (uploaded) {
      setImage(uploaded);
      setErrors(current => ({ ...current, image: null }));
    }
    setUploading(false);
  };

  const handleSubmit = async () => {
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [
        name,
        typeof value === 'string' ? value.trim() : value,
      ]),
    );
    const found = getFormErrors(form, trimmed, image?.imageUrl);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      Alert.alert('Check the form', Object.values(found).join('\n'));
      return;
    }
    setSaving(true);
    try {
      await form.create({
        ...trimmed,
        imageUrl: image?.imageUrl || null,
        imagePublicId: image?.imagePublicId || null,
      });
    } catch (requestError) {
      Alert.alert(
        'Could not save',
        getApiErrorMessage(requestError, 'Please try again.'),
      );
      setSaving(false);
      return;
    }
    onClose();
    onCreated();
    Alert.alert('Done', form.successMessage);
  };

  const renderField = field => {
    const value = values[field.name];
    return (
      <View key={field.name} style={styles.field}>
        <Text style={styles.label}>
          {field.label}
          {field.required ? ' *' : ''}
        </Text>
        {field.isMap ? (
          <>
            <Text style={styles.hint}>
              Tap the map to drop a pin. Drag it to adjust.
            </Text>
            <LocationMap
              pin={value}
              onPick={pin => setValue(field.name, pin)}
            />
          </>
        ) : field.options ? (
          <View style={styles.options}>
            {field.options.map(option => {
              const selected = option.value === value;
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => setValue(field.name, option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selected && styles.optionTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <TextInput
            style={[styles.input, field.multiline && styles.multiline]}
            accessibilityLabel={field.label}
            placeholder={field.isDate ? 'YYYY-MM-DD' : field.placeholder}
            placeholderTextColor={COLORS.textMuted}
            keyboardType={
              field.isDate ? 'number-pad' : field.keyboardType || 'default'
            }
            maxLength={field.maxLength}
            multiline={field.multiline}
            value={value}
            onChangeText={text =>
              setValue(field.name, field.isDate ? formatDateInput(text) : text)
            }
          />
        )}
        {errors[field.name] ? (
          <Text style={styles.error}>{errors[field.name]}</Text>
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{form.title}</Text>
            {form.fields.map(renderField)}

            <Text style={styles.label}>
              {form.image.label}
              {form.image.required ? ' *' : ''}
            </Text>
            {image ? (
              <Image source={{ uri: image.imageUrl }} style={styles.preview} />
            ) : null}
            <TouchableOpacity
              style={styles.photoButton}
              onPress={pickImage}
              disabled={uploading || saving}
            >
              {uploading ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : (
                <Text style={styles.photoButtonText}>
                  {image ? 'Change photo' : 'Choose photo'}
                </Text>
              )}
            </TouchableOpacity>
            {errors.image ? (
              <Text style={styles.error}>{errors.image}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.submitButton,
                (uploading || saving) && styles.disabled,
              ]}
              onPress={handleSubmit}
              disabled={uploading || saving}
            >
              {saving ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.submitText}>{form.submitLabel}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={close}
              disabled={saving}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/** Shows a create button and its form to admins, and nothing to players. */
const AdminCreate = ({ form, onCreated }) => {
  const isAdmin = useSelector(state => state.auth.user?.role === 'admin');
  const [open, setOpen] = useState(false);

  if (!isAdmin) {
    return null;
  }
  return (
    <>
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
      >
        <Text style={styles.createText}>{form.buttonLabel}</Text>
      </TouchableOpacity>
      {open ? (
        <CreateFormModal
          form={form}
          onClose={() => setOpen(false)}
          onCreated={onCreated}
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  createButton: {
    marginHorizontal: 20,
    marginTop: 14,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  createText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.overlay,
  },
  card: {
    maxHeight: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 14,
  },
  field: {
    marginBottom: 14,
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
  },
  multiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  optionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  optionText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: COLORS.white,
  },
  hint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 6,
  },
  error: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 4,
  },
  preview: {
    width: '100%',
    height: 150,
    borderRadius: 12,
    marginBottom: 8,
  },
  photoButton: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  photoButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  disabled: {
    opacity: 0.6,
  },
  submitText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default AdminCreate;
