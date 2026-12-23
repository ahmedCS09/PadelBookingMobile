import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import Header from '../components/Header';
import {
  bookingsAPI,
  getApiErrorMessage,
  getApiList,
} from '../services/api';
import { COLORS } from '../theme/colors';
import { formatPrice, isActiveBooking } from '../utils/booking';

const HistoryScreen = () => {
  const user = useSelector(state => state.auth.user);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchHistory = useCallback(async () => {
    setError(null);
    try {
      const userId = user?.id || user?._id || user?.userId;
      if (!userId) {
        throw new Error('Your account profile is missing its user ID.');
      }
      const res = await bookingsAPI.getMyBookings(userId);
      setBookings(getApiList(res, 'bookings', 'bookings'));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load your bookings.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [fetchHistory]),
  );

  const handleCancel = item => {
    const id = item._id || item.id;
    Alert.alert(
      'Cancel Booking',
      'Are you sure you want to cancel this booking?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await bookingsAPI.cancel(id, 'Cancelled from the mobile app');
              fetchHistory();
            } catch (requestError) {
              Alert.alert(
                'Error',
                getApiErrorMessage(requestError, 'Could not cancel booking.'),
              );
            }
          },
        },
      ],
    );
  };

  const renderItem = ({ item, index }) => {
    const isClosed = !isActiveBooking(item);
    return (
      <View style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.courtName}>
            {item.court_name || `Booking #${index + 1}`}
          </Text>
          <View
            style={[
              styles.statusBadge,
              isClosed ? styles.cancelledBadge : styles.confirmedBadge,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isClosed ? styles.cancelledText : styles.confirmedText,
              ]}
            >
              {item.status || 'Confirmed'}
            </Text>
          </View>
        </View>

        <Text style={styles.meta}>
          📅 {String(item.date || 'Scheduled').slice(0, 10)} · 🕒{' '}
          {item.time_slot || 'Slot'}
        </Text>
        <Text style={styles.meta}>
          {item.match_type || 'Public'} · {item.gender || 'All'} ·{' '}
          {formatPrice(item.total_price)}
        </Text>

        {!isClosed ? (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => handleCancel(item)}
          >
            <Text style={styles.cancelBtnText}>Cancel Booking</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Header title="History" subtitle="Your past & upcoming bookings" />

      {loading ? (
        <ActivityIndicator
          color={COLORS.primary}
          size="large"
          style={{ marginTop: 40 }}
        />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={fetchHistory}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item, idx) => String(item._id || item.id || idx)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchHistory();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No bookings yet.</Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  list: {
    padding: 20,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  courtName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
    paddingRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  confirmedBadge: {
    backgroundColor: COLORS.successLight,
  },
  cancelledBadge: {
    backgroundColor: COLORS.dangerLight,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  confirmedText: {
    color: COLORS.success,
  },
  cancelledText: {
    color: COLORS.danger,
  },
  meta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cancelBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 13,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    padding: 8,
  },
  retryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default HistoryScreen;
