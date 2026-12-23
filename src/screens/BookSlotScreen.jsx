import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSelector } from 'react-redux';
import {
  bookingsAPI,
  courtsAPI,
  getApiErrorMessage,
  getApiList,
  paymentsAPI,
} from '../services/api';
import { payByCard, recordPayment } from '../services/cardPayment';
import { saveAndVerify } from '../services/verifiedSave';
import PaymentMethodPicker from '../components/PaymentMethodPicker';
import { COLORS } from '../theme/colors';
import {
  formatPrice,
  getSlotPrice,
  isSlotBooked,
  isSlotPast,
  LOWEST_HOURLY_PRICE,
} from '../utils/booking';

// The API stores these values; the labels are what the user sees.
const GENDER_VALUES = { Men: 'Male', Women: 'Female' };

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const createTimeSlots = () =>
  Array.from({ length: 13 }, (_, index) => {
    const startHour = index + 8;
    const endHour = startHour + 1;
    const formatHour = hour => {
      const period = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:00 ${period}`;
    };
    return {
      id: `${startHour}`,
      label: `${formatHour(startHour)} - ${formatHour(endHour)}`,
      available: true,
    };
  });

const BookSlotScreen = ({ route, navigation }) => {
  const user = useSelector(state => state.auth.user);
  const court = route?.params?.court || {
    name: 'Padel Court A',
    clubName: 'Sportefy Arena By PR',
    creditsPerHour: 1650,
  };
  const courtId = court._id || court.id || court.courtId;

  const today = useMemo(() => new Date(), []);
  const [currentMonth, setCurrentMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [matchType, setMatchType] = useState('Public');
  const [gender, setGender] = useState('All');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState(null);
  const [slotRetryCount, setSlotRetryCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const monthDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list = [];
    const firstDay =
      year === today.getFullYear() && month === today.getMonth()
        ? today.getDate()
        : 1;
    for (let d = firstDay; d <= daysInMonth; d += 1) {
      list.push(new Date(year, month, d));
    }
    return list;
  }, [currentMonth, today]);

  const formattedDateParam = useMemo(() => {
    const y = selectedDate.getFullYear();
    const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [selectedDate]);

  useEffect(() => {
    let active = true;
    const loadSlots = async () => {
      if (!courtId) {
        setSlots([]);
        setSlotError(
          'This court is missing an ID and cannot load availability.',
        );
        return;
      }
      setLoadingSlots(true);
      setSlotError(null);
      try {
        const res = await courtsAPI.getBookingsByCourtId(courtId);
        const bookings = getApiList(res, 'bookings', 'court bookings');
        if (active) {
          setSlots(
            createTimeSlots().map(slot => ({
              ...slot,
              available:
                !isSlotBooked(bookings, formattedDateParam, slot.label) &&
                !isSlotPast(selectedDate, slot.label),
            })),
          );
        }
      } catch (error) {
        if (active) {
          setSlots([]);
          setSlotError(
            getApiErrorMessage(
              error,
              'Could not load available times. Try again.',
            ),
          );
        }
      } finally {
        if (active) {
          setLoadingSlots(false);
        }
      }
    };
    loadSlots();
    return () => {
      active = false;
    };
  }, [courtId, formattedDateParam, selectedDate, slotRetryCount]);

  const slotPrice = selectedSlot
    ? getSlotPrice(selectedDate, selectedSlot.label)
    : null;

  const changeMonth = delta => {
    const next = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + delta,
      1,
    );
    const currentMonthStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      1,
    );
    if (next < currentMonthStart) {
      return;
    }
    setCurrentMonth(next);
    const firstDate = new Date(
      next.getFullYear(),
      next.getMonth(),
      next.getFullYear() === today.getFullYear() &&
      next.getMonth() === today.getMonth()
        ? today.getDate()
        : 1,
    );
    setSelectedDate(firstDate);
    setSelectedSlot(null);
  };

  const retryLoadSlots = () => {
    setSelectedSlot(null);
    setSlotRetryCount(count => count + 1);
  };

  const handleContinue = async () => {
    if (!selectedSlot) {
      Alert.alert('Select a time', 'Please pick an available time slot.');
      return;
    }
    if (!courtId) {
      Alert.alert('Booking failed', 'This court is missing its ID.');
      return;
    }
    const userId = user?.id || user?._id || user?.userId;
    if (!userId) {
      Alert.alert(
        'Booking failed',
        'Your account profile is missing its user ID.',
      );
      return;
    }
    setSubmitting(true);
    try {
      // The server accepts double bookings, so re-check just before booking.
      const latest = await courtsAPI.getBookingsByCourtId(courtId);
      const unavailable =
        isSlotPast(selectedDate, selectedSlot.label) ||
        isSlotBooked(
          getApiList(latest, 'bookings', 'court bookings'),
          formattedDateParam,
          selectedSlot.label,
        );
      if (unavailable) {
        retryLoadSlots();
        Alert.alert(
          'Slot unavailable',
          'This time is no longer available. Please pick another one.',
        );
        return;
      }
      const bookingData = {
        date: formattedDateParam,
        timeSlot: selectedSlot.label,
        duration: '60',
        matchType,
        gender: GENDER_VALUES[gender] || gender,
        totalPrice: slotPrice,
      };
      // The slot was free a moment ago, so a booking by this user is this one.
      const wasSaved = async () => {
        const res = await courtsAPI.getBookingsByCourtId(courtId);
        return isSlotBooked(
          getApiList(res, 'bookings', 'court bookings').filter(
            booking => String(booking.user_id) === String(userId),
          ),
          formattedDateParam,
          selectedSlot.label,
        );
      };
      if (paymentMethod === 'card') {
        const paymentIntentId = await payByCard(
          () =>
            paymentsAPI.createCourtPaymentIntent({
              userId,
              courtId,
              totalPrice: slotPrice,
            }),
          user,
        );
        if (!paymentIntentId) {
          return;
        }
        const saved = await recordPayment(
          paymentIntentId,
          id =>
            paymentsAPI.confirmCourtBooking({
              userId,
              courtId,
              paymentIntentId: id,
              bookingData,
            }),
          wasSaved,
        );
        if (!saved) {
          retryLoadSlots();
          return;
        }
      } else {
        await saveAndVerify(
          () =>
            bookingsAPI.create(userId, courtId, {
              ...bookingData,
              userId,
              courtId,
              paymentMethod: 'cash_on_visit',
              paymentStatus: 'pending',
            }),
          wasSaved,
        );
      }
      retryLoadSlots();
      Alert.alert(
        'Booking Confirmed',
        `${court.name} booked for ${
          SHORT_DAYS[selectedDate.getDay()]
        }, ${selectedDate.getDate()} ${
          SHORT_MONTHS[selectedDate.getMonth()]
        } (${selectedSlot.label}). ${
          paymentMethod === 'card'
            ? `${formatPrice(slotPrice)} paid by card.`
            : `Pay ${formatPrice(slotPrice)} at the venue.`
        }`,
        [
          {
            text: 'View History',
            onPress: () =>
              navigation.navigate('MainTabs', { screen: 'History' }),
          },
        ],
      );
    } catch (error) {
      const msg = getApiErrorMessage(
        error,
        'Could not complete booking. Please try again.',
      );
      Alert.alert('Booking Failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const isSameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backArrow}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Book a slot</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.courtCard}>
          <View style={styles.courtThumb}>
            <Text style={styles.courtThumbText}>🎾</Text>
          </View>
          <View style={styles.courtDetails}>
            <Text style={styles.courtTitle}>
              {court.name || 'Padel Court A'}
            </Text>
            <Text style={styles.courtSub}>
              {court.environment || 'Padel'} ·{' '}
              {court.venue ||
                court.clubName ||
                court.location ||
                'Venue not listed'}
            </Text>
          </View>
        </View>

        <View style={styles.monthRow}>
          <Text style={styles.monthTitle}>
            {MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}
          </Text>
          <View style={styles.monthArrows}>
            <TouchableOpacity
              style={styles.circleArrow}
              onPress={() => changeMonth(-1)}
              disabled={
                currentMonth.getFullYear() === today.getFullYear() &&
                currentMonth.getMonth() === today.getMonth()
              }
            >
              <Text
                style={[
                  styles.arrowText,
                  currentMonth.getFullYear() === today.getFullYear() &&
                    currentMonth.getMonth() === today.getMonth() &&
                    styles.disabledArrowText,
                ]}
              >
                {'<'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.circleArrow}
              onPress={() => changeMonth(1)}
            >
              <Text style={styles.arrowText}>{'>'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.datesRow}
        >
          {monthDays.map(dateObj => {
            const active = isSameDay(dateObj, selectedDate);
            return (
              <TouchableOpacity
                key={dateObj.toISOString()}
                style={[styles.dateCard, active && styles.dateCardActive]}
                onPress={() => {
                  setSelectedDate(dateObj);
                  setSelectedSlot(null);
                }}
                activeOpacity={0.85}
              >
                <Text style={[styles.dayName, active && styles.dayNameActive]}>
                  {SHORT_DAYS[dateObj.getDay()]}
                </Text>
                <Text style={[styles.dayNum, active && styles.dayNumActive]}>
                  {dateObj.getDate()}
                </Text>
                {active ? <View style={styles.activeDot} /> : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.slotsHeader}>
          <Text style={styles.sectionTitle}>Available times</Text>
          <View style={styles.fullLegend}>
            <View style={styles.fullBox} />
            <Text style={styles.fullText}>Full</Text>
          </View>
        </View>
        <Text style={styles.slotScheduleNote}>
          Hourly slots are shown from 8 AM to 9 PM. Booked and past times are
          disabled.
        </Text>

        {loadingSlots ? (
          <ActivityIndicator
            color={COLORS.primary}
            style={{ marginVertical: 20 }}
          />
        ) : slotError ? (
          <View style={styles.slotMessage}>
            <Text style={styles.slotMessageText}>{slotError}</Text>
            {court._id || court.id ? (
              <TouchableOpacity onPress={retryLoadSlots}>
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : slots.length === 0 ? (
          <View style={styles.slotMessage}>
            <Text style={styles.slotMessageText}>
              No times are available for this date.
            </Text>
          </View>
        ) : (
          <View style={styles.slotsGrid}>
            {slots.map((slot, idx) => {
              const available = slot.available !== false;
              const isSelected =
                selectedSlot &&
                (selectedSlot.id || selectedSlot.label) ===
                  (slot.id || slot.label);
              return (
                <TouchableOpacity
                  key={slot.id || idx}
                  disabled={!available}
                  onPress={() => setSelectedSlot(slot)}
                  style={[
                    styles.slotPill,
                    !available && styles.slotDisabled,
                    isSelected && styles.slotSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      !available && styles.slotTextDisabled,
                      isSelected && styles.slotTextSelected,
                    ]}
                  >
                    {slot.label || slot.time}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.creditsRow}>
          <Text style={styles.creditsText}>
            🕒{' '}
            {slotPrice
              ? formatPrice(slotPrice)
              : `From ${formatPrice(LOWEST_HOURLY_PRICE)}`}{' '}
            / hour
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Payment</Text>
        <PaymentMethodPicker
          value={paymentMethod}
          onChange={setPaymentMethod}
          cashLabel="Pay at venue"
          disabled={submitting}
        />

        <Text style={styles.sectionTitle}>Match type</Text>
        <View style={styles.segmentContainer}>
          {['Private', 'Public'].map(type => {
            const active = matchType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => setMatchType(type)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {type === 'Private' ? '🔒 Private' : '🌐 Public'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Gender</Text>
        <View style={styles.genderRow}>
          {['All', 'Men', 'Women', 'Mixed'].map(g => {
            const active = gender === g;
            return (
              <TouchableOpacity
                key={g}
                style={[styles.genderPill, active && styles.genderPillActive]}
                onPress={() => setGender(g)}
              >
                <Text
                  style={[styles.genderText, active && styles.genderTextActive]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.bottomDate}>
            {SHORT_DAYS[selectedDate.getDay()]}, {selectedDate.getDate()}{' '}
            {SHORT_MONTHS[selectedDate.getMonth()]}
          </Text>
          <Text style={styles.bottomTime}>
            {selectedSlot
              ? selectedSlot.label || selectedSlot.time
              : 'Pick a time'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.continueBtn, submitting && { opacity: 0.7 }]}
          onPress={handleContinue}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.continueText}>
              {paymentMethod === 'card' ? 'Pay & Book' : 'Book Court'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backArrow: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  topSpacer: {
    width: 38,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  courtCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  courtThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  courtThumbText: {
    fontSize: 24,
  },
  courtDetails: {
    flex: 1,
  },
  courtTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  courtSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
  },
  monthArrows: {
    flexDirection: 'row',
    gap: 8,
  },
  circleArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  arrowText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  disabledArrowText: {
    color: COLORS.textMuted,
  },
  datesRow: {
    paddingBottom: 18,
    gap: 10,
  },
  dateCard: {
    width: 62,
    height: 78,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateCardActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayName: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginBottom: 4,
  },
  dayNameActive: {
    color: 'rgba(255,255,255,0.85)',
  },
  dayNum: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
  },
  dayNumActive: {
    color: COLORS.white,
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.white,
    marginTop: 4,
  },
  slotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  fullLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullBox: {
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceMuted,
  },
  fullText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  slotScheduleNote: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
    marginTop: -4,
    marginBottom: 10,
  },
  slotMessage: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  slotMessageText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  slotPill: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  slotDisabled: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.surfaceMuted,
  },
  slotSelected: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: COLORS.primaryLight,
  },
  slotText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  slotTextDisabled: {
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  slotTextSelected: {
    color: COLORS.primary,
  },
  creditsRow: {
    marginBottom: 20,
  },
  creditsText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surface,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.text,
    fontWeight: '700',
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderPill: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  genderPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  genderText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  genderTextActive: {
    color: COLORS.white,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  bottomDate: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  bottomTime: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  continueBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    paddingHorizontal: 32,
    paddingVertical: 14,
    minWidth: 140,
    alignItems: 'center',
  },
  continueText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
});

export default BookSlotScreen;
