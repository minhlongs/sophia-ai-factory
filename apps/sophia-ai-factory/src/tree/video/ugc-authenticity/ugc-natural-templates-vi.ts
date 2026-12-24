/**
 * Vietnamese Natural Spoken UGC Templates (8 High-Converting 2026–2027 Variants)
 *
 * 4-beat viral conversion spine (~56-66 spoken words):
 * 1) hook (<= 11 words): sharp quantified time/cost contrast
 * 2) agitation (15-19 words): direct live-screen proof callout
 * 3) solution (15-18 words): concrete time/money saved in daily production
 * 4) cta (11-15 words): exact coupon + pinned first comment action
 *
 * Layer: tree (imports tree type only)
 * @module tree/video/ugc-authenticity/ugc-natural-templates-vi
 */

import type { NaturalUgcTemplate } from './ugc-natural-templates';

export const VI_NATURAL_UGC_TEMPLATES: readonly NaturalUgcTemplate[] = [
  {
    hook: (p) => `[skeptical] Hai tiếng làm tay mỗi sáng, giờ ${p} xong ba phút.`,
    agitation: () =>
      `Nhìn thẳng màn hình thực tế phía trên này — từng khâu lặp nhàm chán đều chạy tự động.`,
    solution: (p, proof, tier) =>
      proof
        ? `Nhờ ${p} xử lý gọn ${proof}${tier ? ` ở gói ${tier}` : ''}, mỗi tuần mình dư hẳn nửa ngày.`
        : `Mỗi tuần mình dư hẳn nửa ngày làm việc, bỏ hẳn cảnh ngồi chỉnh tay tới tối muộn.`,
    cta: (p, c) =>
      c
        ? `Link ${p} kèm mã ${c} ở ngay bình luận đầu, bạn nhập thử luôn nhé.`
        : `Link ${p} mình ghim ngay bình luận đầu và bio, bạn mở thử luôn nhé.`,
  },
  {
    hook: (p) => `[curious] Bỏ năm triệu thuê ngoài hay dùng ${p} chạy một phát?`,
    agitation: () =>
      `Nhìn thẳng giao diện thực tế phía trên này — đưa yêu cầu vào là kết quả xuất ra liền.`,
    solution: (p, proof, tier) =>
      proof
        ? `Chạy thật ba tuần, ${p} giữ vững phong độ nhờ ${proof}${tier ? ` (${tier})` : ''}.`
        : `Chạy thật ba tuần, chi phí sản xuất giảm hơn một nửa mà tiến độ ra bài nhanh gấp ba.`,
    cta: (p, c) =>
      c
        ? `Bấm bình luận đầu lấy link ${p} và nhập đúng mã ${c} ngay hôm nay.`
        : `Bấm bình luận đầu hoặc bio mở ${p} chạy thử ngay trên một việc thật.`,
  },
  {
    hook: (p) => `[curious] Ba mươi giây với ${p} bằng cả buổi chiều làm tay.`,
    agitation: () =>
      `Xem thẳng màn hình thực tế phía trên này — không còn cảnh mở năm bảy cửa sổ rồi copy tay.`,
    solution: (p, proof, tier) =>
      proof
        ? `Điểm ăn tiền của ${p} là ${proof}${tier ? ` từ gói ${tier}` : ''}, tiết kiệm chục giờ mỗi tháng.`
        : `Một lần bấm là xong bản sạch để đăng ngay, mỗi tháng đỡ tốn ít nhất mười lăm tiếng.`,
    cta: (p, c) =>
      c
        ? `Mình ghim ${p} cùng mã ${c} ngay bình luận đầu để bạn copy nhanh nha.`
        : `Mình ghim link ${p} ngay bình luận đầu và bio để bạn vào thử nhanh nha.`,
  },
  {
    hook: (p) => `[skeptical] Từng đốt tiền mua năm phần mềm, giờ chỉ giữ ${p}.`,
    agitation: () =>
      `Nhìn thẳng màn hình thực tế phía trên này — mọi thao tác rối rắm gom sạch về đúng một khung.`,
    solution: (p, proof, tier) =>
      proof
        ? `Mở ${p} lên là thấy rõ: ${proof}${tier ? ` ở mức ${tier}` : ''}, cắt ngay khoản phí thừa.`
        : `Từ lúc gom về một chỗ, mình đỡ hẳn tiền gia hạn lẻ tẻ mà sản lượng tăng gấp đôi.`,
    cta: (p, c) =>
      c
        ? `Link ${p} có sẵn ở bình luận đầu, bạn nhập mã ${c} khi đăng ký nhé.`
        : `Link ${p} có sẵn ở bình luận đầu và bio, bạn vào kiểm chứng trực tiếp nhé.`,
  },
  {
    hook: (p) => `[curious] Vẫn tự làm khâu này? Xem ${p} xử lý mười giây.`,
    agitation: () =>
      `Nhìn thẳng giao diện thực tế phía trên này — đầu vào thô đi qua là thành phẩm sẵn sàng đăng.`,
    solution: (p, proof, tier) =>
      proof
        ? `Với ${p}, bạn có ngay ${proof}${tier ? ` (${tier})` : ''} mà không cần học thiết lập rườm rà.`
        : `Khâu rà soát từng ngốn trọn buổi chiều giờ gói gọn trong vài cú bấm trước khi xuất bản.`,
    cta: (p, c) =>
      c
        ? `Thử ${p} qua bình luận đầu và điền mã ${c} để nhận ưu đãi ngay nha.`
        : `Thử ${p} qua link ghim ở bình luận đầu hoặc bio của mình ngay hôm nay nha.`,
  },
  {
    hook: (p) => `[skeptical] Chạy thực tế hai mươi ngày: ${p} có đáng từng đồng?`,
    agitation: () =>
      `Nhìn thẳng màn hình thực tế phía trên này — tốc độ xử lý thật khác xa mấy bản giới thiệu màu mè.`,
    solution: (p, proof, tier) =>
      proof
        ? `Sau ba tuần chạy dự án thật, ${p} trụ lại nhờ ${proof}${tier ? ` (${tier})` : ''}.`
        : `Sau ba tuần chạy dự án thật, mỗi ngày mình tiết kiệm trọn chín mươi phút làm khâu lặp.`,
    cta: (p, c) =>
      c
        ? `Link ${p} và mã ${c} nằm ngay bình luận đầu — bạn tự kiểm chứng nhé.`
        : `Link ${p} nằm ngay bình luận đầu và bio — bạn tự mở máy kiểm chứng nhé.`,
  },
  {
    hook: (p) => `[curious] Một nút bấm trên ${p} giúp mình nghỉ làm đúng giờ.`,
    agitation: () =>
      `Nhìn thẳng màn hình thực tế phía trên này — việc hai mươi phút lặp mỗi ngày rút còn hai cú bấm.`,
    solution: (p, proof, tier) =>
      proof
        ? `Nhìn kỹ kết quả từ ${p}: ${proof}${tier ? ` ở gói ${tier}` : ''}, vừa nhanh vừa đều tay.`
        : `Cả tuần không còn tồn việc cuối ngày, lịch đăng bài chạy đều mà không cần thức khuya.`,
    cta: (p, c) =>
      c
        ? `Mở ${p} ở bình luận đầu và nhập mã ${c} ngay lúc tạo tài khoản nhé.`
        : `Mở ${p} ở bình luận đầu hoặc bio để tự kiểm tra trên quy trình của bạn nhé.`,
  },
  {
    hook: (p) => `[skeptical] Ghét phần mềm rườm rà? Thử xem ${p} chạy một mạch.`,
    agitation: () =>
      `Nhìn thẳng giao diện thực tế phía trên này — bỏ qua hai mươi bảng cài đặt, vào thẳng việc chính.`,
    solution: (p, proof, tier) =>
      proof
        ? `${p} đánh trúng điểm nghẽn: ${proof}${tier ? ` ở gói ${tier}` : ''}, ra sản phẩm ngay lập tức.`
        : `Đưa dữ liệu vào, bấm chạy, lấy bản hoàn chỉnh trong một phút — nhẹ đầu hơn hẳn trước kia.`,
    cta: (p, c) =>
      c
        ? `Mình ghim ${p} kèm mã ${c} ở bình luận đầu, bạn bấm lưu dùng luôn nhé.`
        : `Mình ghim ${p} ở bình luận đầu và bio, bạn bấm vào xem thử ngay nhé.`,
  },
];
