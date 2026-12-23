import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AdminCreate from '../components/AdminCreate';
import Header from '../components/Header';
import {
  courtsAPI,
  getApiErrorMessage,
  getApiList,
} from '../services/api';
import { COLORS } from '../theme/colors';
import { courtForm } from '../utils/adminForms';
import { formatPrice, LOWEST_HOURLY_PRICE } from '../utils/booking';

const CourtsScreen = ({ navigation }) => {
  const [courts, setCourts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchCourts = async () => {
    setError(null);
    try {
      const res = await courtsAPI.getAll();
      setCourts(getApiList(res, 'courts', 'courts'));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load courts.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCourts();
  }, []);

  const filtered = courts.filter(c => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.clubName || c.location || '').toLowerCase().includes(q)
    );
  });

  const renderCourt = ({ item, index }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('BookSlot', { court: item })}
      activeOpacity={0.85}
    >
      <View style={styles.cardTop}>
        <View style={styles.courtBadge}>
          <Text style={styles.courtBadgeText}>
            {item.environment || item.type || item.surface || 'Padel'}
          </Text>
        </View>
        <Text style={styles.priceText}>
          From {formatPrice(LOWEST_HOURLY_PRICE)} / hour
        </Text>
      </View>

      <Text style={styles.courtName}>
        {item.name || `Padel Court ${index + 1}`}
      </Text>
      <Text style={styles.courtLocation}>
        {item.venue || item.clubName || item.location || 'Venue not listed'}
      </Text>

      <View style={styles.cardFooter}>
        <Text style={styles.availableLabel}>Tap to view available slots</Text>
        <View style={styles.bookBtn}>
          <Text style={styles.bookBtnText}>Book Court</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Header title="Courts" subtitle="Select a court to book a slot" />
      <AdminCreate form={courtForm} onCreated={fetchCourts} />

      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search courts or clubs..."
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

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
            onPress={fetchCourts}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, idx) => String(item._id || item.id || idx)}
          renderItem={renderCourt}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchCourts();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No courts found.</Text>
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
  searchWrap: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  list: {
    padding: 20,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  courtBadge: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  courtBadgeText: {
    color: COLORS.accentDark,
    fontSize: 12,
    fontWeight: '700',
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  courtName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  courtLocation: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  availableLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  bookBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bookBtnText: {
    color: COLORS.white,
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

export default CourtsScreen;
