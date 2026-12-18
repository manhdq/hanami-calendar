# 🌸 Hanami Calendar

> Anime-style sakura desktop calendar for Linux: always-on-top widget, 2-week upcoming events,
> reminders, and an LLM chat bot that manages your schedule.

Lịch để bàn phong cách anime hoa anh đào cho Linux (Ubuntu / GNOME, X11). Lịch ghim trên màn
hình, nhắc lịch hẹn bằng thông báo hệ thống, luôn hiện các sự kiện **2 tuần tới** dưới lịch tháng,
và có bot **Hana** để xem, thêm, sửa, xóa lịch bằng tiếng Việt.

<p align="center">
  <img src="docs/images/calendar.png" width="300" alt="Calendar">
  &nbsp;
  <img src="docs/images/bot-chat.png" width="300" alt="Chat bot">
</p>
<p align="center">
  <img src="docs/images/calendar-collapsed.png" width="300" alt="Collapsed calendar">
  &nbsp;
  <img src="docs/images/bot-mascot.png" width="90" alt="Hana mascot">
</p>

## Tính năng

**Lịch (góc phải trên)**
- Lịch tháng, thứ hai đầu tuần. Hôm nay được tô hồng, ngày có sự kiện có chấm màu. Bấm ‹ › hoặc lăn
  chuột để đổi tháng.
- **Sắp tới · 2 tuần**: các sự kiện từ hôm nay đến 14 ngày sau, kèm nhãn "Hôm nay / Ngày mai / Còn N ngày".
- **Bấm vào một ngày** để mở cửa sổ ngày: xem, thêm, sửa, xóa sự kiện (giờ hoặc cả ngày, nhắc trước,
  lặp lại, màu, ghi chú).
- **Sự kiện lặp**: hằng ngày, hằng tuần (chọn được nhiều thứ, vd T2-T4-T6), hằng tháng, hằng năm.
  Lặp mãi mãi hoặc đến một ngày kết thúc.
- **📌 Ghim / bỏ ghim** (nút trên lịch hoặc menu khay). Ghim: lịch luôn nằm trên các cửa sổ khác,
  ở mọi workspace. Bỏ ghim: lịch là cửa sổ bình thường, có thể bị che; tìm lại qua dock / Alt+Tab
  hoặc "Hiện lịch" ở khay. Mỗi lần khởi động lịch về góc phải trên; trong lúc chạy có thể kéo phần
  đầu lịch đi chỗ khác.
- **▴ / ▾ Thu gọn / mở rộng**: chế độ thu gọn chỉ còn đồng hồ và sự kiện kế tiếp.

**Nhắc lịch**
- Thông báo hệ thống trước giờ hẹn (5 phút đến 1 ngày, tùy chọn). Sự kiện cả ngày được nhắc lúc 7h sáng.
- Mỗi sáng có một thông báo tóm tắt hôm nay và 2 tuần tới. Mỗi lần nhắc chỉ hiện một lần.

**Bot Hana (góc trái dưới)**: luôn nằm trên các cửa sổ khác. Bấm vào nhân vật để mở khung chat;
giữ chuột và kéo nhân vật (hoặc thanh tiêu đề khung chat) để đưa bot đi chỗ khác. Mỗi lần khởi động
bot về góc trái dưới; menu ⚙ / tray có **Đưa bot về góc trái dưới**.
Chuột phải vào bot để mở menu nhanh (chat, ảnh, vị trí, kích cỡ…).

**🎋 Chế độ vụt roi**: bấm nút 🎋 trên lịch (hoặc menu chuột phải / ⚙ / tray) để bật/tắt. Khi bật,
con trỏ trên bot thành cây roi; mỗi lần bạn bấm là một lần vụt. Trúng thì bot giật mình kêu "Á!",
"Đau quá!", "Ui da~"…; trượt thì bị trêu "Hụt rồi~ 😝". Trong lúc bật, bấm vào bot không mở chat và
không kéo bot được; mở chat sẽ tự tắt chế độ này.

| Bạn nói | Bot làm |
|---|---|
| "chào Hana", "bạn là ai" | chào hỏi |
| "hôm nay / tuần sau có gì?", "khi nào sinh nhật mẹ?" | tra lịch thật rồi trả lời |
| "đặt lịch họp 3h chiều thứ 3 tuần sau, nhắc trước 30 phút" | thêm sự kiện |
| "đi gym 6h tối thứ 2, 4, 6 hàng tuần trong 2 năm" | thêm sự kiện lặp có ngày kết thúc |
| "dời họp với sếp sang 4h chiều" | sửa sự kiện |
| "xóa lịch họp với sếp" | xóa sự kiện |

Mọi thay đổi do bot làm đều có nút **↶ Hoàn tác**.

**Cài đặt (⚙ hoặc icon hoa ở tray)**: kích cỡ lịch và bot (70% – 150%), bật/tắt bot, đổi ảnh bot,
hoa rơi, tự chạy khi đăng nhập, thoát.

## Cài đặt và chạy

Yêu cầu: Linux có phiên đồ họa **X11** (đã thử trên Ubuntu 24.04 GNOME), Node.js ≥ 18.

```bash
git clone https://github.com/manhdq/hanami-calendar.git
cd hanami-calendar
npm install
npm start                  # chạy app
npm run install-launcher   # (tùy chọn) thêm "Sakura Calendar" vào menu ứng dụng
npm test                   # test logic lịch
```

- Lần chạy đầu tiên, app tự bật **tự chạy khi đăng nhập** (`~/.config/autostart/sakura-calendar.desktop`).
  Tắt hoặc bật lại trong menu tray.
- **Tắt app**: chuột phải vào icon hoa trên thanh trên cùng rồi chọn **Thoát**.
- Ubuntu 24.04 chặn sandbox của Electron khi app chưa đóng gói (do AppArmor), nên app chạy với
  `--no-sandbox`. App chỉ mở các file cục bộ của chính nó, không tải trang web nào.

### Cấu hình LLM cho bot

Bot dùng bất kỳ API nào tương thích OpenAI (`/v1/chat/completions`): OpenAI, vLLM, Ollama, LM Studio,
LLM nội bộ… Có hai cách cấu hình. Nếu dùng cả hai, **biến môi trường được ưu tiên hơn file**.

**Cách 1: biến môi trường**

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `LLM_BASE_URL` | địa chỉ API, kết thúc bằng `/v1/` | `https://api.openai.com/v1/` |
| `LLM_MODEL` | tên model | `gpt-4o-mini` |
| `LLM_API_KEY` | API key | (bắt buộc) |
| `LLM_DISABLE_THINKING` | gửi `chat_template_kwargs.enable_thinking=false` (cho server vLLM/Qwen) | bật với mọi server trừ `api.openai.com` |

```bash
# OpenAI
LLM_API_KEY=sk-... npm start

# Server tự host (vLLM, Ollama...)
LLM_BASE_URL=http://localhost:11434/v1/ LLM_MODEL=qwen2.5:7b LLM_API_KEY=ollama npm start
```

Khi app **tự chạy lúc đăng nhập**, nó không đọc `~/.bashrc`. Muốn dùng biến môi trường trong trường
hợp này thì khai báo trong `~/.config/environment.d/hanami-calendar.conf` rồi đăng xuất, đăng nhập lại:

```ini
LLM_BASE_URL=https://api.openai.com/v1/
LLM_MODEL=gpt-4o-mini
LLM_API_KEY=sk-...
```

**Cách 2: file `llm.json`**, đơn giản nhất cho máy cá nhân:

```bash
mkdir -p ~/.config/sakura-calendar
cp llm.example.json ~/.config/sakura-calendar/llm.json   # rồi điền baseUrl, model, apiKey
chmod 600 ~/.config/sakura-calendar/llm.json
```

File được đọc lại mỗi lần gửi câu hỏi, nên sửa xong là có hiệu lực, không cần khởi động lại app.

> ⚠️ Không commit API key. `.gitignore` đã chặn `llm.json` và `.env`.

### Đổi ảnh bot

Bấm ⚙ rồi chọn **Chọn ảnh cho bot…** và chọn một file PNG/JPG/WebP/GIF trên máy. PNG nền trong suốt
sẽ hiện như một nhân vật đứng trên màn hình. Ảnh được chép vào `~/.config/sakura-calendar/bot-avatar.*`
(không nằm trong repo). Chọn **Dùng ảnh bot mặc định** để quay về Hana.

Nếu dùng ảnh nhân vật của người khác, hãy tôn trọng điều khoản của tác giả và đừng commit ảnh đó vào repo.

## Chạy bằng Docker

App là ứng dụng desktop, nên container vẽ lên màn hình X11 của máy chủ. Docker phù hợp để chạy thử
mà không cần cài Node.js. Để dùng hằng ngày, nên chạy trực tiếp bằng `npm start` (có tự chạy khi đăng nhập).

```bash
cp .env.example .env              # điền LLM_BASE_URL, LLM_MODEL, LLM_API_KEY (mặc định là OpenAI)
mkdir -p data                     # dữ liệu lịch được lưu ở ./data
docker compose up -d --build
docker compose logs -f            # xem log
docker compose down               # tắt
```

Container dùng chung socket X11 (`/tmp/.X11-unix`), file `~/.Xauthority` và session D-Bus (để hiện
thông báo) của máy chủ, và chạy với UID 1000 (đổi bằng `UID=$(id -u) GID=$(id -g) docker compose up`).
Nếu báo lỗi `cannot open display`, cho phép container truy cập X bằng `xhost +SI:localuser:$(whoami)`.

Giới hạn khi chạy bằng Docker: trên Ubuntu, AppArmor có thể chặn container gửi thông báo qua D-Bus
(log báo `Failed to connect to the bus`). Lịch và bot vẫn chạy bình thường, chỉ thiếu thông báo nhắc
hẹn, và không có tự chạy khi đăng nhập.

## Dữ liệu

Lưu trong `~/.config/sakura-calendar/` (với Docker là `./data/`):

| File | Nội dung |
|---|---|
| `events.json` | các sự kiện |
| `settings.json` | vị trí, kích cỡ, trạng thái thu gọn, các lần nhắc đã hiện |
| `llm.json` | cấu hình LLM (bí mật) |
| `bot-avatar.*` | ảnh bot tùy chọn |

## Cấu trúc

```
src/main.js            tiến trình chính: lịch, bot, cửa sổ ngày, tray, cài đặt, IPC
src/bot.js             bot: phân loại intent bằng LLM → tra / thêm / sửa / xóa lịch
src/llm.js             client API tương thích OpenAI
src/notifier.js        kiểm tra nhắc lịch mỗi 30 giây
src/store.js           lưu trữ JSON
src/autostart.js       file autostart XDG
src/shared/events.js   logic ngày và sự kiện lặp (dùng chung main/renderer)
src/renderer/          giao diện: lịch (index), cửa sổ ngày (day), bot, theme sakura, mascot Hana
scripts/install.sh     thêm launcher vào menu ứng dụng
scripts/make-icon.py   tạo icon hoa (cần Pillow: pip install -r requirements.txt)
test/                  test logic lịch và cấu hình LLM (node --test)
```

## Cách bot hoạt động

1. **Phân loại intent**: LLM nhận tin nhắn, lịch sử hội thoại ngắn, bảng ngày 6 tuần (để tính
   "thứ 3 tuần sau") và danh sách sự kiện, rồi trả về JSON: `greeting | query | add | update | delete | other`
   cùng dữ liệu trích xuất được.
2. **Thực thi bằng code**: tra khoảng ngày, hoặc kiểm tra dữ liệu rồi thêm / sửa / xóa trong lịch.
3. **Trả lời**: câu hỏi về lịch được LLM trả lời **chỉ dựa trên** các sự kiện vừa tra được. Thêm, sửa,
   xóa thì trả lời bằng xác nhận cố định, kèm nút hoàn tác.

## License

[MIT](LICENSE). Nhân vật Hana và icon hoa được vẽ riêng cho dự án này.
