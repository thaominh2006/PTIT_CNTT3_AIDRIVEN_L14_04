// Test bao quanh src/pricing.js: ghi lại hành vi đang có trước khi dọn, kể cả chỗ lạ (ghi lại, chưa sửa).
// Chép thành tệp mới trong test/ (ví dụ test/pricing-characterization.test.js). Kết quả mong đợi chép từ đầu ra thật của mã cũ:
//   node -e "const {calculatePrice,invoiceLine}=require('./src/pricing'); const d={service:'wash_dry',kg:3.5}; console.log(calculatePrice(d), invoiceLine(d))"
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculatePrice, invoiceLine } = require('../src/pricing');

test('bao quanh: giặt sấy 3,5 kg (đơn số 5)', () => {
  assert.equal(calculatePrice({ service: 'wash_dry', kg: 3.5 }), 53000);
  assert.equal(invoiceLine({ service: 'wash_dry', kg: 3.5 }), 'Giặt sấy 3,5 kg x 15.000đ = 53.000đ');
});

test('bao quanh: ... (chỗ lạ, ghi lại, chưa sửa)', () => {
  // ...
});
