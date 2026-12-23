import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSelector } from 'react-redux';
import Header from '../components/Header';
import {
  courtsAPI,
  getApiErrorMessage,
  getApiList,
  tournamentsAPI,
} from '../services/api';
import { COLORS } from '../theme/colors';
import { formatPrice, LOWEST_HOURLY_PRICE } from '../utils/booking';

const Dashboard = ({ navigation }) => {
  const user = useSelector(state => state.auth.user);
  const [courts, setCourts] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [courtsError, setCourtsError] = useState(null);
  const [tournamentsError, setTournamentsError] = useState(null);

  const loadData = async () => {
    setCourtsError(null);
    setTournamentsError(null);
    try {
      const [courtsRes, tourRes] = await Promise.allSettled([
        courtsAPI.getAll(),
        tournamentsAPI.getAll(),
      ]);
      if (courtsRes.status === 'fulfilled') {
        try {
          setCourts(getApiList(courtsRes.value, 'courts', 'courts'));
        } catch (error) {
          setCourtsError(getApiErrorMessage(error, 'Could not load courts.'));
        }
      } else {
        setCourtsError(
          getApiErrorMessage(courtsRes.reason, 'Could not load courts.'),
        );
      }
      if (tourRes.status === 'fulfilled') {
        try {
          setTournaments(
            getApiList(tourRes.value, 'tournaments', 'tournaments'),
          );
        } catch (error) {
          setTournamentsError(
            getApiErrorMessage(error, 'Could not load tournaments.'),
          );
        }
      } else {
        setTournamentsError(
          getApiErrorMessage(
            tourRes.reason,
            'Could not load tournaments.',
          ),
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  return (
    <View style={styles.container}>
      <Header
        title={`Hi, ${user?.name?.split(' ')[0] || 'Player'}`}
        subtitle="Ready for your next padel match?"
        showLogo
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroBadge}>COURT BOOKING</Text>
          <Text style={styles.heroTitle}>Book Your Court in Seconds</Text>
          <Text style={styles.heroSubtitle}>
            Choose your preferred date, time slot, and match type.
          </Text>
          <TouchableOpacity
            style={styles.heroButton}
            onPress={() => navigation.navigate('Courts')}
            activeOpacity={0.85}
          >
            <Text style={styles.heroButtonText}>Book a Court</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Tournaments')}
          >
            <Text style={styles.actionEmoji}>🏆</Text>
            <Text style={styles.actionTitle}>Tournaments</Text>
            <Text style={styles.actionCount}>
              {tournamentsError || `${tournaments.length} active`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Shop')}
          >
            <Text style={styles.actionEmoji}>🎾</Text>
            <Text style={styles.actionTitle}>Pro Shop</Text>
            <Text style={styles.actionCount}>Rackets & gear</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('History')}
          >
            <Text style={styles.actionEmoji}>📅</Text>
            <Text style={styles.actionTitle}>History</Text>
            <Text style={styles.actionCount}>My bookings</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Courts</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Courts')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator
            color={COLORS.primary}
            style={{ marginVertical: 24 }}
          />
        ) : courts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {courtsError ||
                'No courts available yet. Pull down to refresh or tap Browse Courts.'}
            </Text>
            {courtsError ? (
              <TouchableOpacity onPress={loadData} style={styles.retryButton}>
                <Text style={styles.seeAll}>Try again</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          courts.slice(0, 3).map((court, idx) => (
            <TouchableOpacity
              key={court._id || court.id || idx}
              style={styles.courtCard}
              onPress={() => navigation.navigate('BookSlot', { court })}
              activeOpacity={0.85}
            >
              <View style={styles.courtInfo}>
                <Text style={styles.courtName}>
                  {court.name || `Padel Court ${idx + 1}`}
                </Text>
                <Text style={styles.courtMeta}>
                  {court.venue || court.clubName || court.location || 'Venue not listed'} ·{' '}
                  From {formatPrice(LOWEST_HOURLY_PRICE)} / hour
                </Text>
              </View>
              <View style={styles.bookPill}>
                <Text style={styles.bookPillText}>Book</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 22,
    padding: 22,
    marginBottom: 20,
  },
  heroBadge: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  heroSubtitle: {
    color: COLORS.onPrimaryMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  heroButton: {
    backgroundColor: COLORS.accent,
    alignSelf: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  heroButtonText: {
    color: COLORS.primaryDark,
    fontWeight: '700',
    fontSize: 14,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 10,
  },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  actionEmoji: {
    fontSize: 24,
    marginBottom: 6,
  },
  actionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  actionCount: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 10,
  },
  courtCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courtInfo: {
    flex: 1,
    paddingRight: 12,
  },
  courtName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  courtMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  bookPill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bookPillText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
  },
});

export default Dashboard;
