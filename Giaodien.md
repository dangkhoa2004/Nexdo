# Chủ đề giao diện — Kính mờ và ánh sáng dịu

Phong cách này kết hợp nền chuyển sắc nhẹ, các lớp kính mờ và màu nhấn đơn sắc. Bản tối dùng nền than pha tím với ánh oải hương ở rìa. Bản sáng dùng nền trắng ngà pha tím, các bảng kính trắng và chữ màu mực. Cả hai giữ cùng bố cục, kiểu chữ và hình dáng thành phần.

Các thông số dưới đây là bộ giá trị khởi đầu để áp dụng cho nhiều dự án. Khi đổi nhận diện thương hiệu, hãy thay bảng màu nhấn trước và giữ nguyên các cấp độ sáng tối.

## 1. Bảng màu nền và chữ

| Vai trò | Chủ đề tối | Chủ đề sáng |
|---|---|---|
| Nền toàn màn hình | `#0A0910` | `#ECEAF6` |
| Bề mặt thẻ | Trắng 5% | Trắng 50% |
| Bề mặt nổi | `#201E30` ở 94% | `#FFFFFF` ở 94% |
| Viền kính | Trắng 13% | Tím than 12% |
| Chữ chính | `#EBEAF1` | `#1B1A24` |
| Chữ phụ | `#A5A4B4` | `#565369` |
| Màu nhấn mặc định | `#AEA7F0` | `#6C5FD6` |
| Chữ trên nút màu nhấn | `#12111A` | `#FFFFFF` |

Tỷ lệ phần trăm trong bảng là độ đục của **lớp nền hoặc đường viền**. Giữ chữ và biểu tượng trên lớp riêng để chúng luôn rõ. Tránh đặt độ mờ cho cả khối chứa nội dung.

## 2. Các biến thể màu nhấn

Chọn một hàng làm màu chủ đạo cho toàn bộ giao diện. Mỗi hàng có hai phiên bản để cùng một màu vẫn nổi bật trên cả nền sáng và nền tối.

| Biến thể | Trên nền tối | Trên nền sáng | Sắc thái |
|---|---|---|---|
| Oải hương | `#AEA7F0` | `#6C5FD6` | Dịu, cân bằng |
| Tím | `#B58CF2` | `#7B4FD0` | Đậm, giàu tương phản |
| Hồng | `#E8A2C4` | `#B8457A` | Ấm, mềm mại |
| Bạc hà | `#8FD6BC` | `#267560` | Tươi, nhẹ |
| Xanh trời | `#9CC8F0` | `#2F74B8` | Mát, rõ nét |

Dùng màu nguyên bản cho nút chính và đường viền tiêu điểm. Với mục đang chọn, pha màu nhấn ở độ đục 12–20% trên bề mặt hiện tại. Với quầng sáng nền, để màu nhạt dần tới trong suốt. Cách phối này giúp người xem nhận ra thứ tự ưu tiên ngay cả khi chỉ dùng một màu.

## 3. Nền, ánh sáng và chất liệu kính

Hình dung màn hình theo ba lớp, từ xa đến gần.

| Lớp | Cách thể hiện |
|---|---|
| Nền xa | Đặt quầng màu chủ đạo ở góc trên trái và một quầng xanh nhạt ở mép dưới. Giữ vùng giữa tương đối đồng màu để đọc văn bản dài. |
| Bề mặt nội dung | Dùng kính mờ cho thanh bên và các bảng lớn. Viền 1 px, cạnh trên sáng nhẹ, bóng đổ mềm hướng xuống. Các hàng trong cùng bảng dùng chung một mặt kính. |
| Bề mặt nổi | Dùng nền gần đặc cho hộp thoại và trình đơn. Tăng độ rõ của đường viền và bóng đổ để chữ bên dưới không xuyên qua. |

**Trên nền tối**, ưu tiên viền sáng mảnh để phân tách các lớp. **Trên nền sáng**, giảm cường độ quầng màu, dùng bóng tím xám nhạt và viền tối nhẹ để thẻ trắng vẫn có đường biên rõ.

Chỉ làm mờ phần nền phía sau kính. Mức khởi điểm là 16–24 px cho bảng lớn. Nếu giao diện có nhiều lớp chồng nhau, dùng nền đặc hơn cho lớp trên cùng thay vì tiếp tục tăng độ mờ.

## 4. Kiểu chữ, tỷ lệ và khoảng cách

Ưu tiên **Be Vietnam Pro** cho giao diện tiếng Việt. Có thể dùng **Inter** hoặc phông hệ thống thay thế. Giữ một họ chữ xuyên suốt, dùng kích thước và độ đậm để phân cấp.

| Cấp chữ | Cỡ chữ / chiều cao dòng | Độ đậm |
|---|---|---|
| Tiêu đề trang | 26 / 34 px | 700 |
| Tiêu đề nhóm | 18 / 26 px | 600 |
| Nội dung chính | 15 / 24 px | 400 |
| Nhãn và nút | 14 / 20 px | 500–600 |
| Chú thích | 13 / 18 px | 400 |

- **Khoảng cách** — Dùng các bước 4, 8, 12, 16, 24 và 32 px. Đặt biểu tượng cách nhãn 8 px, các trường liên quan cách nhau 12–16 px và các nhóm nội dung cách nhau 24–32 px.
- **Bo góc** — Dùng 8–10 px cho ô nhập và nút, 16 px cho thẻ, 20–24 px cho bảng lớn. Dành hình viên thuốc cho nhãn ngắn hoặc lựa chọn theo nhóm.
- **Biểu tượng** — Giữ cùng phong cách nét, kích thước thường dùng 16–20 px và độ dày nét 1,5–2 px. Căn theo tâm thị giác của dòng chữ.
- **Mật độ** — Khi cần hiển thị nhiều dữ liệu, giảm khoảng đệm dọc trước khi giảm cỡ chữ. Kiểm tra dấu tiếng Việt trên cả chữ thường và chữ hoa.

## 5. Diện mạo các thành phần

| Thành phần | Cách thể hiện |
|---|---|
| Thanh điều hướng | Một mặt kính liên tục. Mục đang chọn có nền pha màu nhấn, biểu tượng rõ và chữ đậm hơn. |
| Tiêu đề trang | Căn trái theo mép nội dung. Đặt mô tả màu phụ ngay dưới tiêu đề và chừa khoảng trống trước nhóm tiếp theo. |
| Nút chính | Nền màu nhấn đặc, chữ tương phản cao. Trong một nhóm chỉ có một nút nổi bật nhất. |
| Nút phụ | Nền trong hoặc phủ nhẹ, viền mảnh. Khi rê chuột, tăng độ sáng của bề mặt. |
| Ô nhập | Nền dịu, nhãn rõ. Khi nhận tiêu điểm, thêm vòng màu nhấn 2 px cách viền 2 px. |
| Danh sách và bảng | Căn thẳng các cột, dùng khoảng trắng hoặc đường phân cách mảnh. Chỉ làm nổi hàng đang chọn hoặc đang được trỏ tới. |
| Nhãn trạng thái | Nền pha loãng, chữ đậm hơn nền. Kèm chữ hoặc biểu tượng để phân biệt thành công, cảnh báo và lỗi. |
| Hộp thoại | Nền gần đặc, bo góc lớn, bóng mềm. Làm tối vừa đủ phần phía sau để giữ sự chú ý ở lớp trên. |

## 6. Chủ đề theo mùa và chuyển động

Giữ nguyên bảng màu chức năng, kiểu chữ và tỷ lệ của chủ đề gốc. Thay đổi họa tiết, ánh sáng và màu phụ theo mùa để người dùng vẫn nhận ra cùng một sản phẩm.

| Chủ đề | Phối màu và họa tiết |
|---|---|
| Mùa đông | Xanh đêm, trắng lạnh, điểm bạc. Tuyết nhỏ và thưa ở vùng trống. |
| Giáng sinh | Đỏ rượu, xanh thông, vàng ấm. Cây thông, quà và nhân vật đặt sát mép dưới hoặc góc màn hình. |
| Tết | Đỏ trầm, vàng nhạt, hồng đào. Dùng một nhành hoa ở góc và quầng sáng ấm ở mép đối diện. |

Họa tiết nằm sau nội dung. Với ảnh nhiều chi tiết trên nền tối, có thể bắt đầu ở độ đục 30–38%, độ bão hòa 82% và độ sáng 78%. Trên nền sáng, thử độ đục 15–25%. Nếu họa tiết chạm vào chữ hoặc nút trên màn hình hẹp, hãy di chuyển hoặc ẩn họa tiết đó.

Chuyển màu khi rê chuột trong 120–160 ms. Khi mở bảng, dùng hiệu ứng hiện dần và dịch chuyển 4–8 px trong 180–240 ms. Với chế độ giảm chuyển động, bỏ hiệu ứng dịch chuyển và các chuyển động trang trí liên tục.

## 7. Mẫu CSS dùng lại

Mẫu dưới đây dùng chủ đề tối và màu oải hương làm mặc định. Đặt `data-theme="light"` trên phần tử gốc để chuyển sang bản sáng. Có thể đổi màu chủ đạo bằng cách thay `--accent` và chọn lại màu chữ `--on-accent` tương ứng.

```css
:root {
  color-scheme: dark;
  --canvas: #0a0910;
  --ink: #ebeaf1;
  --secondary: #a5a4b4;
  --accent: #aea7f0;
  --on-accent: #12111a;
  --glass: rgb(255 255 255 / 5%);
  --edge: rgb(255 255 255 / 13%);
  --panel: rgb(32 30 48 / 94%);
  --shadow: 0 12px 32px -12px rgb(0 0 0 / 45%);
  --glow: 24%;
}

:root[data-theme="light"] {
  color-scheme: light;
  --canvas: #eceaf6;
  --ink: #1b1a24;
  --secondary: #565369;
  --accent: #6c5fd6;
  --on-accent: #fff;
  --glass: rgb(255 255 255 / 50%);
  --edge: rgb(42 32 81 / 12%);
  --panel: rgb(255 255 255 / 94%);
  --shadow: 0 12px 32px -12px rgb(42 32 81 / 16%);
  --glow: 12%;
}

body {
  color: var(--ink);
  font: 400 15px/1.6 "Be Vietnam Pro", Inter, system-ui, sans-serif;
  background-color: var(--canvas);
  background-image:
    radial-gradient(ellipse at top left,
      color-mix(in srgb, var(--accent) var(--glow), transparent),
      transparent 55%),
    radial-gradient(ellipse at 70% 100%, rgb(96 150 255 / 12%), transparent 45%);
}

.card {
  padding: 20px;
  border: 1px solid var(--edge);
  border-radius: 16px;
  background: var(--panel);
  box-shadow: var(--shadow);
}

@supports (backdrop-filter: blur(20px)) {
  .card {
    background: var(--glass);
    backdrop-filter: blur(20px);
  }
}

.button-primary {
  padding: 10px 16px;
  border: 0;
  border-radius: 10px;
  background: var(--accent);
  color: var(--on-accent);
  font: inherit;
  font-weight: 600;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
```

## 8. Kiểm tra sự nhất quán của chủ đề

- [ ] Chữ chính, chữ phụ và nhãn nút đều dễ đọc ở cả vùng sáng nhất và tối nhất của nền.
- [ ] Màu nhấn có cùng vai trò trong hai chế độ sáng và tối.
- [ ] Có thể phân biệt trạng thái bình thường, rê chuột, đang chọn, nhận tiêu điểm và vô hiệu hóa.
- [ ] Bo góc, đường viền, khoảng cách và nét biểu tượng nhất quán giữa các màn hình.
- [ ] Họa tiết không chồng lên chữ, biểu tượng hoặc vùng thao tác khi thu hẹp màn hình.
- [ ] Giao diện vẫn rõ ràng khi tắt chuyển động hoặc khi thiết bị không hỗ trợ kính mờ.
