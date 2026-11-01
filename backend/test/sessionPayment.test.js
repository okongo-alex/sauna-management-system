const test = require('node:test');
const assert = require('node:assert/strict');

const { shouldCollectPaymentForSession } = require('../src/routes/sessions');

test('existing members do not require payment at check-in', () => {
  assert.equal(shouldCollectPaymentForSession({ member_id: 'member-1', price: 1200, payment_status: 'unpaid' }), false);
  assert.equal(shouldCollectPaymentForSession({ member_id: null, price: 1200, payment_status: 'unpaid' }), true);
  assert.equal(shouldCollectPaymentForSession({ member_id: null, price: 0, payment_status: 'unpaid' }), false);
});
