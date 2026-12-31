# Bài 4: Ghi chú test bao quanh src/pricing.js

- Họ tên: Đỗ Thảo Minh
- Lớp: HN-KS24-CNTT3

Mức AI: AI-0 (tự hỏi mã bằng `node -e`, tự viết test, không hỏi agent).

## Điều README nói và điều mã làm

Mỗi dòng một điều của bảng giá trong `README.md` em đã thử. Cột "Lệnh" ghi lệnh `node -e` đã chạy (trong dấu backtick). Cột cuối ghi `Khớp` hoặc `Chỗ lạ`.

| Điều trong README | Lệnh | Mã trả về | Khớp hay Chỗ lạ |
|---|---|---|---|
| Giặt sấy 15.000đ/kg, tổng làm tròn đến nghìn đồng | `node -e "const p=require('./src/pricing'); const d={service:'wash_dry',kg:3.5}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 53000 Giặt sấy 3,5 kg x 15.000đ = 53.000đ | Khớp |
| Giặt sấy tối thiểu 3 kg | `node -e "const p=require('./src/pricing'); const d={service:'wash_dry',kg:1}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 45000 Giặt sấy 3 kg x 15.000đ = 45.000đ | Khớp |
| Giặt ủi 25.000đ/kg, cân làm tròn lên 0,5 kg | `node -e "const p=require('./src/pricing'); const d={service:'wash_iron',kg:4.2}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 113000 Giặt ủi 4,5 kg x 25.000đ = 113.000đ | Khớp |
| Ủi 12.000đ/kg, tối thiểu 2 kg | `node -e "const p=require('./src/pricing'); const d={service:'iron',kg:1}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 24000 Ủi 2 kg x 12.000đ = 24.000đ | Khớp |
| Gấp trong ngày: cộng 50% | `node -e "const p=require('./src/pricing'); const d={service:'wash_dry',kg:4,rush:true}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 90000 Giặt sấy 4 kg x 15.000đ, gấp +50% = 90.000đ | Khớp |
| Ủi gấp cộng 30% | `node -e "const p=require('./src/pricing'); const d={service:'iron',kg:3,rush:true}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 47000 Ủi 3 kg x 12.000đ, gấp +30% = 47.000đ | Khớp |
| Giặt khô 60.000đ/món | `node -e "const p=require('./src/pricing'); const d={service:'dry_clean',item_count:2}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 120000 Giặt khô 2 món x 60.000đ = 120.000đ | Khớp |
| Thành viên giảm 10% cho đơn từ 5 kg (thử 6 kg) | `node -e "const p=require('./src/pricing'); const d={service:'wash_dry',kg:6,member:true}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 81000 Giặt sấy 6 kg x 15.000đ, thành viên -10% = 81.000đ | Khớp |
| Thành viên giảm 10% cho đơn từ 5 kg (thử đúng 5 kg) | `node -e "const p=require('./src/pricing'); const d={service:'wash_dry',kg:5,member:true}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 75000 Giặt sấy 5 kg x 15.000đ = 75.000đ | Chỗ lạ |
| Giặt khô: thành viên giảm từ 5 món (thử đúng 5 món) | `node -e "const p=require('./src/pricing'); const d={service:'dry_clean',item_count:5,member:true}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 300000 Giặt khô 5 món x 60.000đ = 300.000đ | Chỗ lạ |
| Bảng giá chỉ có bốn dịch vụ (thử dịch vụ không có) | `node -e "const p=require('./src/pricing'); const d={service:'shoe_wash',kg:3}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | -1 Dịch vụ không rõ: shoe_wash | Chỗ lạ |
| Giặt khô tính theo món (thử thiếu số món) | `node -e "const p=require('./src/pricing'); const d={service:'dry_clean'}; console.log(p.calculatePrice(d), p.invoiceLine(d))"` | 0 Giặt khô 0 món x 60.000đ = 0đ | Chỗ lạ |

## Kết quả

- Tệp test bao quanh, số test: test/pricing-characterization.test.js, 15 test, xanh hết trên mã cũ
- Chỗ lạ đã ghi lại (chưa sửa), test nào ghi: (1) thành viên đúng 5 kg hoặc 5 món không được giảm dù README nói "từ 5", test "thành viên đúng 5 kg hoặc 5 món không được giảm"; (2) dịch vụ không có trong bảng giá trả -1, test "dịch vụ không có trong bảng giá trả -1"; (3) giặt khô thiếu số món thì tính 0 đồng, test "giặt khô thiếu số món thì tính 0 đồng"
- Kết quả lệnh broken (bản sai nào đỏ, bản nào xanh): đỏ cả 3/3 (broken_1_member_from_5, broken_2_round_up, broken_3_iron_rush_50), không bản nào còn xanh