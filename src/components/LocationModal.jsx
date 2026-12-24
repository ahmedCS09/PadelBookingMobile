import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { getDirectionsUrl } from '../utils/location';
import LocationMap from './LocationMap';

const LocationModal = ({ pin, venue, onClose }) => {
  const { height } = useWindowDimensions();

  const openDirections = async () => {
    try {
      await Linking.openURL(getDirectionsUrl(pin));
    } catch {
      Alert.alert(
        'Could not open directions',
        'No maps app or browser is available on this phone.',
      );
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title} numberOfLines={2}>
            {venue || 'Tournament location'}
          </Text>
          <LocationMap
            pin={pin}
            label={venue}
            style={{ height: Math.min(360, height * 0.45) }}
          />
          <TouchableOpacity
            style={styles.directionsButton}
            onPress={openDirections}
            activeOpacity={0.85}
          >
            <Text style={styles.directionsText}>Get directions</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.overlay,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  directionsButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
  },
  directionsText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  closeButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default LocationModal;
