import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';

const PaymentMethodPicker = ({ value, onChange, cashLabel, disabled }) => (
  <View style={styles.row}>
    {[
      { id: 'cash', label: `💵 ${cashLabel}` },
      { id: 'card', label: '💳 Card' },
    ].map(option => {
      const active = value === option.id;
      return (
        <TouchableOpacity
          key={option.id}
          style={[styles.option, active && styles.optionActive]}
          onPress={() => onChange(option.id)}
          disabled={disabled}
          accessibilityRole="radio"
          accessibilityState={{ checked: active, disabled }}
        >
          <Text style={[styles.label, active && styles.labelActive]}>
            {option.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  optionActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  labelActive: {
    color: COLORS.primary,
  },
});

export default PaymentMethodPicker;
