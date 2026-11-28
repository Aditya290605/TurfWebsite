/**
 * Runnable verification check for CA Sports Arena booking & pricing logic.
 * Run: node test-booking.js
 */
'use strict';

const assert = require('assert');
const logic = require('./app.js');

// 1. Multi-hour slot range labels (the exact 8-9 PM -> 8-10 PM bug & midnight boundary)
assert.strictEqual(logic.getSlotRangeLabel(20, 1), '08:00 PM – 09:00 PM');
assert.strictEqual(logic.getSlotRangeLabel(20, 2), '08:00 PM – 10:00 PM');
assert.strictEqual(logic.getSlotRangeLabel(20, 3), '08:00 PM – 11:00 PM');
assert.strictEqual(logic.getSlotRangeLabel(20, 4), '08:00 PM – 12:00 AM');
assert.strictEqual(logic.getSlotRangeLabel(11, 2), '11:00 AM – 01:00 PM');
assert.strictEqual(logic.getSlotRangeLabel(23, 1), '11:00 PM – 12:00 AM');

// 2. Multi-hour slot IDs to lock on payment
assert.deepStrictEqual(logic.getSlotIdsForRange(20, 1), ['h20']);
assert.deepStrictEqual(logic.getSlotIdsForRange(20, 2), ['h20', 'h21']);
assert.deepStrictEqual(logic.getSlotIdsForRange(6, 3), ['h06', 'h07', 'h08']);

// 3. Max consecutive available duration (booked neighbor + midnight closing)
const mockDaySlots = logic.HOURLY_SLOTS.map(s => ({
  ...s,
  isBooked: s.id === 'h20' // 08:00 PM booked
}));

// Starting at 7 PM with 8 PM booked -> max 1 hr
const at7pm = logic.getMaxAvailableDuration(19, mockDaySlots);
assert.strictEqual(at7pm.maxDuration, 1);
assert.ok(at7pm.limitReason.includes('08:00 PM'));

// Starting at 6 PM with 8 PM booked -> max 2 hrs (6-8 PM)
const at6pm = logic.getMaxAvailableDuration(18, mockDaySlots);
assert.strictEqual(at6pm.maxDuration, 2);

// Starting at 9 PM -> 9, 10, 11 PM open, closes at 12 AM -> max 3 hrs
const at9pm = logic.getMaxAvailableDuration(21, mockDaySlots);
assert.strictEqual(at9pm.maxDuration, 3);
assert.ok(at9pm.limitReason.includes('12:00 AM'));

// Starting at 11 PM -> max 1 hr
const at11pm = logic.getMaxAvailableDuration(23, mockDaySlots);
assert.strictEqual(at11pm.maxDuration, 1);

// Starting at 10 AM -> capped at MAX_BOOKING_HOURS (4)
const at10am = logic.getMaxAvailableDuration(10, mockDaySlots);
assert.strictEqual(at10am.maxDuration, 4);
assert.strictEqual(at10am.limitReason, '');

// 4. Weekday pricing progression (1h -> 4h, advance & full)
const weekday = new Date(2026, 10, 30); // Monday, Nov 30 2026
assert.strictEqual(logic.isWeekendDate(weekday), false);

const wd1 = logic.computePricing(weekday, 1, 'advance');
assert.strictEqual(wd1.total, 500);
assert.strictEqual(wd1.advance, 200); // min ₹200 applied (25% = 125)
assert.strictEqual(wd1.minApplied, true);
assert.strictEqual(wd1.payNow, 200);
assert.strictEqual(wd1.balanceAtVenue, 300);

const wd2 = logic.computePricing(weekday, 2, 'advance');
assert.strictEqual(wd2.total, 1000);
assert.strictEqual(wd2.advance, 250);
assert.strictEqual(wd2.minApplied, false);
assert.strictEqual(wd2.payNow, 250);
assert.strictEqual(wd2.balanceAtVenue, 750);

const wd3 = logic.computePricing(weekday, 3, 'advance');
assert.strictEqual(wd3.total, 1500);
assert.strictEqual(wd3.advance, 375);
assert.strictEqual(wd3.balanceAtVenue, 1125);

const wd2Full = logic.computePricing(weekday, 2, 'full');
assert.strictEqual(wd2Full.total, 1000);
assert.strictEqual(wd2Full.payNow, 1000);
assert.strictEqual(wd2Full.balanceAtVenue, 0);

// 5. Weekend pricing progression (1h -> 4h)
const weekend = new Date(2026, 10, 28); // Saturday, Nov 28 2026
assert.strictEqual(logic.isWeekendDate(weekend), true);

const we1 = logic.computePricing(weekend, 1, 'advance');
assert.strictEqual(we1.total, 800);
assert.strictEqual(we1.advance, 200);
assert.strictEqual(we1.balanceAtVenue, 600);

const we2 = logic.computePricing(weekend, 2, 'advance');
assert.strictEqual(we2.total, 1600);
assert.strictEqual(we2.advance, 400);
assert.strictEqual(we2.balanceAtVenue, 1200);

const we3 = logic.computePricing(weekend, 3, 'full');
assert.strictEqual(we3.total, 2400);
assert.strictEqual(we3.payNow, 2400);
assert.strictEqual(we3.balanceAtVenue, 0);

console.log('All booking & pricing assertions passed!');
