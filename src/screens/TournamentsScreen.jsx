import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import AdminCreate from '../components/AdminCreate';
import Header from '../components/Header';
import LocationModal from '../components/LocationModal';
import {
  getApiErrorMessage,
  getApiList,
  paymentsAPI,
  tournamentsAPI,
} from '../services/api';
import { payByCard, recordPayment } from '../services/cardPayment';
import { saveAndVerify } from '../services/verifiedSave';
import { COLORS } from '../theme/colors';
import { tournamentForm } from '../utils/adminForms';
import { getPin } from '../utils/location';

const TournamentsScreen = () => {
  const user = useSelector(state => state.auth.user);
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [teamStatuses, setTeamStatuses] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [inviteFor, setInviteFor] = useState(null);
  const [emails, setEmails] = useState('');
  const [locationFor, setLocationFor] = useState(null);
  const [error, setError] = useState(null);

  const userId = user?.id || user?._id || user?.userId;

  const fetchTournaments = useCallback(async () => {
    setError(null);
    try {
      const res = await tournamentsAPI.getAll();
      const list = getApiList(res, 'tournaments', 'tournaments');
      setTournaments(list);
      if (userId) {
        const results = await Promise.allSettled(
          list.map(item =>
            tournamentsAPI.getTeamApprovalStatus({
              tournamentId: item.id,
              userId,
            }),
          ),
        );
        const statuses = {};
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            statuses[list[index].id] = result.value.data;
          }
        });
        setTeamStatuses(statuses);
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load tournaments.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      fetchTournaments();
    }, [fetchTournaments]),
  );

  const getTeamStatus = async tournamentId =>
    (await tournamentsAPI.getTeamApprovalStatus({ tournamentId, userId })).data;

  const openInvite = item => {
    setEmails('');
    setInviteFor(item);
  };

  const handleInvite = async () => {
    const list = emails
      .split(/[\s,]+/)
      .map(email => email.trim().toLowerCase())
      .filter(Boolean);
    if (
      list.length < 1 ||
      list.length > 3 ||
      new Set(list).size !== list.length ||
      list.some(email => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    ) {
      Alert.alert(
        'Check the emails',
        'Enter 1 to 3 different, valid teammate emails separated by commas.',
      );
      return;
    }
    setBusyId(inviteFor.id);
    try {
      const invitedBefore = teamStatuses[inviteFor.id]?.totalInvited || 0;
      await saveAndVerify(
        () =>
          tournamentsAPI.sendInvites({
            emails: list,
            tournamentId: inviteFor.id,
            inviterId: userId,
          }),
        async () =>
          (await getTeamStatus(inviteFor.id)).totalInvited > invitedBefore,
      );
      setInviteFor(null);
      Alert.alert(
        'Invites sent',
        'You can pay the entry fee once every teammate confirms by email.',
      );
      fetchTournaments();
    } catch (requestError) {
      Alert.alert(
        'Could not send invites',
        getApiErrorMessage(requestError, 'Please try again.'),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePay = async item => {
    setBusyId(item.id);
    try {
      const paymentIntentId = await payByCard(
        () =>
          paymentsAPI.createTournamentPaymentIntent({
            userId,
            tournamentId: item.id,
          }),
        user,
      );
      if (!paymentIntentId) {
        return;
      }
      const saved = await recordPayment(
        paymentIntentId,
        id =>
          paymentsAPI.confirmTournamentPayment({
            userId,
            tournamentId: item.id,
            paymentIntentId: id,
          }),
        async () => (await getTeamStatus(item.id)).isPaid,
      );
      if (saved) {
        Alert.alert(
          'Team registered',
          'Your entry fee is paid and your team is registered.',
        );
      }
      fetchTournaments();
    } catch (requestError) {
      Alert.alert(
        'Payment failed',
        getApiErrorMessage(requestError, 'Unable to pay right now.'),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAction = (item, status) => {
    if (!userId) {
      Alert.alert(
        'Unable to register',
        'Your account profile is missing its user ID.',
      );
    } else if (status?.allConfirmed) {
      handlePay(item);
    } else {
      openInvite(item);
    }
  };

  const getActionLabel = status => {
    if (status?.isPaid) {
      return 'Team registered & paid';
    }
    if (status?.allConfirmed) {
      return 'Pay entry fee by card';
    }
    if (status?.hasInvites) {
      return `Awaiting teammates (${status.confirmedCount}/${status.totalInvited})`;
    }
    return 'Register team';
  };

  const renderItem = ({ item, index }) => {
    const status = teamStatuses[item.id];
    const isBusy = busyId === item.id;
    const pin = getPin(item);
    return (
      <View style={styles.card}>
        <View style={styles.rowTop}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {item.category || item.level || 'Open'}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {String(item.start_date || 'Upcoming').slice(0, 10)}
          </Text>
        </View>

        <Text style={styles.title}>
          {item.title || item.name || `Padel Open #${index + 1}`}
        </Text>
        <Text style={styles.meta}>
          {item.venue || item.location || 'Venue not listed'} · Entry:{' '}
          {item.entry_fee || 'Not listed'}
        </Text>

        {pin ? (
          <TouchableOpacity
            style={styles.locationBtn}
            onPress={() =>
              setLocationFor({ pin, venue: item.venue || item.location })
            }
            activeOpacity={0.85}
          >
            <Text style={styles.locationBtnText}>View location</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.joinBtn, status?.isPaid && styles.paidBtn]}
          onPress={() => handleAction(item, status)}
          disabled={isBusy || status?.isPaid}
          activeOpacity={0.85}
        >
          {isBusy ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.joinBtnText}>{getActionLabel(status)}</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Header title="Tournaments" subtitle="Compete in local padel events" />
      <AdminCreate form={tournamentForm} onCreated={fetchTournaments} />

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
            onPress={fetchTournaments}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={tournaments}
          keyExtractor={(item, idx) => String(item._id || item.id || idx)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTournaments();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                No tournaments available right now.
              </Text>
            </View>
          }
        />
      )}

      {locationFor ? (
        <LocationModal
          pin={locationFor.pin}
          venue={locationFor.venue}
          onClose={() => setLocationFor(null)}
        />
      ) : null}

      <Modal
        visible={Boolean(inviteFor)}
        transparent
        animationType="fade"
        onRequestClose={() => setInviteFor(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Invite teammates</Text>
            <Text style={styles.meta}>
              Enter up to 3 emails, separated by commas. Each teammate confirms
              by email before you pay the entry fee.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="teammate@example.com"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={emails}
              onChangeText={setEmails}
            />
            <TouchableOpacity
              style={styles.joinBtn}
              onPress={handleInvite}
              disabled={busyId !== null}
            >
              {busyId !== null ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.joinBtnText}>Send invites</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setInviteFor(null)}
              disabled={busyId !== null}
            >
              <Text style={styles.retryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badge: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    color: COLORS.accentDark,
    fontSize: 12,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  locationBtn: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 10,
  },
  locationBtnText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  joinBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  paidBtn: {
    backgroundColor: COLORS.success,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.overlay,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
  closeBtn: {
    alignItems: 'center',
    paddingTop: 14,
  },
  joinBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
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

export default TournamentsScreen;
