const CLOSED_STATUSES = ['cancelled', 'canceled', 'rejected', 'outdated'];
const DAY_MINUTES = 24 * 60;

// Mirrors the web app's rates: the API does not return a court price.
export const LOWEST_HOURLY_PRICE = 1500;

const parseClock = value => {
  const match = String(value || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return null;
  }
  const hour = (Number(match[1]) % 12) + (/pm/i.test(match[3]) ? 12 : 0);
  return hour * 60 + Number(match[2]);
};

// A booking may hold several ranges: "8:00 AM - 10:00 AM, 1:00 PM - 2:00 PM".
export const parseTimeRanges = value =>
  String(value || '')
    .split(',')
    .map(range => {
      const [start, end] = range.split('-').map(parseClock);
      if (start == null || end == null) {
        return null;
      }
      return { start, end: end <= start ? end + DAY_MINUTES : end };
    })
    .filter(Boolean);

export const isActiveBooking = booking =>
  !CLOSED_STATUSES.includes(String(booking?.status || '').toLowerCase());

export const isSlotBooked = (bookings, dateKey, slotLabel) => {
  const [slot] = parseTimeRanges(slotLabel);
  if (!slot) {
    return false;
  }
  return bookings
    .filter(
      booking =>
        isActiveBooking(booking) &&
        String(booking.date || '').slice(0, 10) === dateKey,
    )
    .flatMap(booking => parseTimeRanges(booking.time_slot))
    .some(range => slot.start < range.end && range.start < slot.end);
};

export const isSlotPast = (date, slotLabel, now = new Date()) => {
  const [slot] = parseTimeRanges(slotLabel);
  if (!slot) {
    return false;
  }
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setMinutes(slot.start);
  return start <= now;
};

export const getSlotPrice = (date, slotLabel) => {
  const [slot] = parseTimeRanges(slotLabel);
  if (!slot) {
    return null;
  }
  const hour = slot.start / 60;
  if (hour >= 12 && hour < 16) {
    return 1500;
  }
  if (hour >= 7 && hour < 19) {
    return 2500;
  }
  // Friday, Saturday and Sunday nights cost more.
  return [0, 5, 6].includes(date.getDay()) ? 4500 : 3500;
};

export const formatPrice = value => {
  const amount = Number(value);
  return value == null || value === '' || Number.isNaN(amount)
    ? 'Price not listed'
    : `PKR ${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
};
