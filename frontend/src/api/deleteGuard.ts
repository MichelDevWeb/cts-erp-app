/**
 * Khi RLS chặn thao tác xóa, Supabase KHÔNG trả lỗi mà chỉ xóa 0 dòng.
 * Hàm này biến trường hợp đó thành lỗi rõ ràng để giao diện không báo
 * "đã xóa" sai.
 */
export function assertDeleted(count: number | null, expected: number) {
  if (count === null) return
  if (count === 0) {
    throw new Error(
      'Không xóa được: bạn không có quyền (chỉ Quản lý doanh nghiệp được xóa) hoặc bản ghi được bảo vệ (ví dụ hóa đơn điện tử đã phát hành).'
    )
  }
  if (count < expected) {
    throw new Error(
      `Chỉ xóa được ${count}/${expected} bản ghi. Các bản ghi còn lại không đủ quyền xóa hoặc đang được bảo vệ.`
    )
  }
}
