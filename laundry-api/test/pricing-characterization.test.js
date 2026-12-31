// Test bao quanh src/pricing.js: ghi lại hành vi đang có trước khi dọn, kể cả chỗ lạ (ghi lại, chưa sửa).
// Kết quả mong đợi chép từ đầu ra thật của mã cũ, không tính theo README.
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculatePrice, invoiceLine } = require('../src/pricing');

test('bao quanh: giặt sấy 3,5 kg, tiền và dòng hóa đơn', () => {
    const d = { service: 'wash_dry', kg: 3.5 };
    assert.equal(calculatePrice(d), 53000);
    assert.equal(invoiceLine(d), 'Giặt sấy 3,5 kg x 15.000đ = 53.000đ');
});

test('bao quanh: giặt ủi 3,5 kg, tiền và dòng hóa đơn', () => {
    const d = { service: 'wash_iron', kg: 3.5 };
    assert.equal(calculatePrice(d), 88000);
    assert.equal(invoiceLine(d), 'Giặt ủi 3,5 kg x 25.000đ = 88.000đ');
});

test('bao quanh: giặt khô tính theo món, tiền và dòng hóa đơn', () => {
    const d = { service: 'dry_clean', item_count: 2 };
    assert.equal(calculatePrice(d), 120000);
    assert.equal(invoiceLine(d), 'Giặt khô 2 món x 60.000đ = 120.000đ');
});

test('bao quanh: dưới mức tối thiểu thì tính 3 kg (giặt sấy, giặt ủi) hoặc 2 kg (ủi)', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 1 }), 45000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 2 }), 75000);
    assert.equal(calculatePrice({ service: 'iron', kg: 1 }), 24000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 1 }), 'Giặt sấy 3 kg x 15.000đ = 45.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 2 }), 'Giặt ủi 3 kg x 25.000đ = 75.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 1 }), 'Ủi 2 kg x 12.000đ = 24.000đ');
});

test('bao quanh: cân làm tròn lên 0,5 kg', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 3.1 }), 53000);
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 3.6 }), 60000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 4.2 }), 113000);
    assert.equal(calculatePrice({ service: 'iron', kg: 2.3 }), 30000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 3.1 }), 'Giặt sấy 3,5 kg x 15.000đ = 53.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 4.2 }), 'Giặt ủi 4,5 kg x 25.000đ = 113.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 2.3 }), 'Ủi 2,5 kg x 12.000đ = 30.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 3.1 }), 'Ủi 3,5 kg x 12.000đ = 42.000đ');
});

test('bao quanh: gấp cộng 50% cho giặt sấy, giặt ủi, giặt khô', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 4, rush: true }), 90000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 4, rush: true }), 150000);
    assert.equal(calculatePrice({ service: 'dry_clean', item_count: 2, rush: true }), 180000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 4, rush: true }), 'Giặt sấy 4 kg x 15.000đ, gấp +50% = 90.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 4, rush: true }), 'Giặt ủi 4 kg x 25.000đ, gấp +50% = 150.000đ');
    assert.equal(invoiceLine({ service: 'dry_clean', item_count: 2, rush: true }), 'Giặt khô 2 món x 60.000đ, gấp +50% = 180.000đ');
});

test('bao quanh: ủi gấp chỉ cộng 30%', () => {
    const d = { service: 'iron', kg: 3, rush: true };
    assert.equal(calculatePrice(d), 47000);
    assert.equal(invoiceLine(d), 'Ủi 3 kg x 12.000đ, gấp +30% = 47.000đ');
});

test('bao quanh: thành viên trên 5 kg hoặc trên 5 món giảm 10%', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 6, member: true }), 81000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 6, member: true }), 135000);
    assert.equal(calculatePrice({ service: 'iron', kg: 6, member: true }), 65000);
    assert.equal(calculatePrice({ service: 'dry_clean', item_count: 6, member: true }), 324000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 6, member: true }), 'Giặt sấy 6 kg x 15.000đ, thành viên -10% = 81.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 6, member: true }), 'Giặt ủi 6 kg x 25.000đ, thành viên -10% = 135.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 6, member: true }), 'Ủi 6 kg x 12.000đ, thành viên -10% = 65.000đ');
    assert.equal(invoiceLine({ service: 'dry_clean', item_count: 6, member: true }), 'Giặt khô 6 món x 60.000đ, thành viên -10% = 324.000đ');
});

test('bao quanh: khách thường 6 kg hoặc 6 món không được giảm', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 6 }), 90000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 6 }), 150000);
    assert.equal(calculatePrice({ service: 'iron', kg: 6 }), 72000);
    assert.equal(calculatePrice({ service: 'dry_clean', item_count: 6 }), 360000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 6 }), 'Giặt sấy 6 kg x 15.000đ = 90.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 6 }), 'Giặt ủi 6 kg x 25.000đ = 150.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 6 }), 'Ủi 6 kg x 12.000đ = 72.000đ');
    assert.equal(invoiceLine({ service: 'dry_clean', item_count: 6 }), 'Giặt khô 6 món x 60.000đ = 360.000đ');
});

test('bao quanh: thành viên xét theo cân đã làm tròn, 5,1 kg thành 5,5 kg nên được giảm', () => {
    const d = { service: 'wash_dry', kg: 5.1, member: true };
    assert.equal(calculatePrice(d), 74000);
    assert.equal(invoiceLine(d), 'Giặt sấy 5,5 kg x 15.000đ, thành viên -10% = 74.000đ');
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 5.1, member: true }), 124000);
    assert.equal(calculatePrice({ service: 'iron', kg: 5.1, member: true }), 59000);
});

test('bao quanh: thành viên và gấp cùng lúc, giảm 10% trước rồi mới cộng phần gấp', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 6, member: true, rush: true }), 122000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 6, member: true, rush: true }), 203000);
    assert.equal(calculatePrice({ service: 'iron', kg: 6, member: true, rush: true }), 84000);
    assert.equal(calculatePrice({ service: 'dry_clean', item_count: 6, member: true, rush: true }), 486000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 6, member: true, rush: true }), 'Giặt sấy 6 kg x 15.000đ, thành viên -10%, gấp +50% = 122.000đ');
});

test('bao quanh: tổng làm tròn đến nghìn gần nhất (52.500 lên 53.000; 74.250 xuống 74.000)', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 3.5 }), 53000);
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 5.5, member: true }), 74000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 6.5, member: true }), 146000);
});

test('bao quanh: thành viên đúng 5 kg hoặc 5 món không được giảm (chỗ lạ, README nói từ 5, chưa sửa)', () => {
    assert.equal(calculatePrice({ service: 'wash_dry', kg: 5, member: true }), 75000);
    assert.equal(calculatePrice({ service: 'wash_iron', kg: 5, member: true }), 125000);
    assert.equal(calculatePrice({ service: 'iron', kg: 5, member: true }), 60000);
    assert.equal(calculatePrice({ service: 'dry_clean', item_count: 5, member: true }), 300000);
    assert.equal(invoiceLine({ service: 'wash_dry', kg: 5, member: true }), 'Giặt sấy 5 kg x 15.000đ = 75.000đ');
    assert.equal(invoiceLine({ service: 'wash_iron', kg: 5, member: true }), 'Giặt ủi 5 kg x 25.000đ = 125.000đ');
    assert.equal(invoiceLine({ service: 'iron', kg: 5, member: true }), 'Ủi 5 kg x 12.000đ = 60.000đ');
    assert.equal(invoiceLine({ service: 'dry_clean', item_count: 5, member: true }), 'Giặt khô 5 món x 60.000đ = 300.000đ');
});

test('bao quanh: dịch vụ không có trong bảng giá trả -1, không báo lỗi (chỗ lạ, chưa sửa)', () => {
    const d = { service: 'shoe_wash', kg: 3 };
    assert.equal(calculatePrice(d), -1);
    assert.equal(invoiceLine(d), 'Dịch vụ không rõ: shoe_wash');
});

test('bao quanh: giặt khô thiếu số món thì tính 0 đồng (chỗ lạ, chưa sửa)', () => {
    const d = { service: 'dry_clean' };
    assert.equal(calculatePrice(d), 0);
    assert.equal(invoiceLine(d), 'Giặt khô 0 món x 60.000đ = 0đ');
});