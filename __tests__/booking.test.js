import {
  formatPrice,
  getSlotPrice,
  isSlotBooked,
  isSlotPast,
} from '../src/utils/booking';

const booking = {
  date: '2026-12-23',
  time_slot: '8:00 AM - 10:00 AM, 1:00 PM - 2:00 PM',
  status: 'confirmed',
};

test('marks slots overlapping an active API booking as booked', () => {
  const booked = slot => isSlotBooked([booking], '2026-12-23', slot);
  expect(booked('8:00 AM - 9:00 AM')).toBe(true);
  expect(booked('9:00 AM - 10:00 AM')).toBe(true);
  expect(booked('1:00 PM - 2:00 PM')).toBe(true);
  expect(booked('10:00 AM - 11:00 AM')).toBe(false);
  expect(isSlotBooked([booking], '2026-12-24', '8:00 AM - 9:00 AM')).toBe(
    false,
  );
});

test.each(['cancelled', 'outdated', 'rejected'])(
  'ignores %s bookings',
  status => {
    expect(
      isSlotBooked([{ ...booking, status }], '2026-12-23', '8:00 AM - 9:00 AM'),
    ).toBe(false);
  },
);

test('prices slots by period and night of the week', () => {
  const wednesday = new Date(2026, 11, 23);
  const friday = new Date(2026, 11, 25);
  expect(getSlotPrice(wednesday, '11:00 AM - 12:00 PM')).toBe(2500);
  expect(getSlotPrice(wednesday, '12:00 PM - 1:00 PM')).toBe(1500);
  expect(getSlotPrice(wednesday, '4:00 PM - 5:00 PM')).toBe(2500);
  expect(getSlotPrice(wednesday, '7:00 PM - 8:00 PM')).toBe(3500);
  expect(getSlotPrice(friday, '7:00 PM - 8:00 PM')).toBe(4500);
});

test('detects slots that have already started', () => {
  const now = new Date(2026, 11, 23, 11, 30);
  expect(isSlotPast(now, '11:00 AM - 12:00 PM', now)).toBe(true);
  expect(isSlotPast(now, '12:00 PM - 1:00 PM', now)).toBe(false);
  expect(isSlotPast(new Date(2026, 11, 24), '8:00 AM - 9:00 AM', now)).toBe(
    false,
  );
});

test('formats prices returned as strings', () => {
  expect(formatPrice('4500.00')).toBe('PKR 4,500');
  expect(formatPrice(null)).toBe('Price not listed');
});
