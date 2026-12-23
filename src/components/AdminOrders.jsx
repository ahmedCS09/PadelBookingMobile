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
import { getApiErrorMessage, getApiList, ordersAPI } from '../services/api';
import { COLORS } from '../theme/colors';
import { formatPrice } from '../utils/booking';

/** Every customer's orders, with the web app's Shipped/Delivered actions. */
const AdminOrders = ({ onDelivered }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchOrders = useCallback(async () => {
    setError(null);
    try {
      const list = getApiList(await ordersAPI.getAll(), 'orders', 'orders');
      // The web app hides cancelled orders too.
      setOrders(list.filter(order => order.status !== 'cancelled'));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load orders.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [fetchOrders]),
  );

  const updateStatus = async (order, status) => {
    setUpdatingId(order.id);
    try {
      await ordersAPI.updateStatus(order.id, status);
      if (status === 'delivered') {
        onDelivered();
      }
    } catch (requestError) {
      Alert.alert(
        'Could not update order',
        getApiErrorMessage(requestError, 'Please try again.'),
      );
    }
    await fetchOrders();
    setUpdatingId(null);
  };

  const confirmDelivered = order =>
    Alert.alert(
      `Mark order #${order.id} as delivered?`,
      'This reduces stock and cannot be undone.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, delivered',
          onPress: () => updateStatus(order, 'delivered'),
        },
      ],
    );

  const renderOrder = ({ item }) => {
    const isDelivered = item.status === 'delivered';
    const isShipped = item.status === 'shipped' || isDelivered;
    const isBusy = updatingId !== null;
    const address = [item.address, item.city, item.postal_code]
      .filter(Boolean)
      .join(', ');
    return (
      <View style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.orderId}>Order #{item.id}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item.status || 'pending'}</Text>
          </View>
        </View>
        <Text style={styles.total}>
          {formatPrice(item.total_amount)}
          {item.payment_method ? ` · ${item.payment_method}` : ''}
        </Text>
        {[
          item.name,
          item.phone,
          address,
          String(item.created_at || '').slice(0, 10),
        ]
          .filter(Boolean)
          .map(line => (
            <Text key={line} style={styles.meta}>
              {line}
            </Text>
          ))}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.action,
              styles.shipped,
              (isShipped || isBusy) && styles.disabled,
            ]}
            onPress={() => updateStatus(item, 'shipped')}
            disabled={isShipped || isBusy}
          >
            <Text style={styles.actionText}>Shipped</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.action,
              styles.delivered,
              (isDelivered || isBusy) && styles.disabled,
            ]}
            onPress={() => confirmDelivered(item)}
            disabled={isDelivered || isBusy}
          >
            <Text style={styles.actionText}>Delivered</Text>
          </TouchableOpacity>
        </View>
        {updatingId === item.id ? (
          <ActivityIndicator color={COLORS.primary} style={styles.updating} />
        ) : null}
      </View>
    );
  };

  if (loading) {
    return (
      <ActivityIndicator
        color={COLORS.primary}
        size="large"
        style={styles.loading}
      />
    );
  }
  return (
    <FlatList
      data={error ? [] : orders}
      keyExtractor={item => String(item.id)}
      renderItem={renderOrder}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchOrders();
          }}
          tintColor={COLORS.primary}
        />
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error || 'No orders yet.'}</Text>
          {error ? (
            <TouchableOpacity style={styles.retry} onPress={fetchOrders}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      }
    />
  );
};

const styles = StyleSheet.create({
  loading: {
    marginTop: 40,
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
  },
  orderId: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  badge: {
    backgroundColor: COLORS.accentLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    color: COLORS.accentDark,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  total: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  meta: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  action: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  shipped: {
    backgroundColor: COLORS.primary,
  },
  delivered: {
    backgroundColor: COLORS.success,
  },
  disabled: {
    opacity: 0.4,
  },
  actionText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  updating: {
    marginTop: 10,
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
  retry: {
    marginTop: 12,
    padding: 8,
  },
  retryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default AdminOrders;
