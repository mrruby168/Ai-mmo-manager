import { useState } from 'react'
import { Button } from '../../common/Button'
import { Modal } from '../../common/Modal'
import { SAMPLE_FINANCE_JSON, SAMPLE_PROJECTS_JSON } from './jsonSamples'

function CopySampleButton({ text }: { text: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Button size="sm" onClick={() => void copy()}>
      {copied ? 'Đã copy' : 'Sao chép'}
    </Button>
  )
}

export function JsonHelpGuideDialog({ open, onClose }: { open: boolean; onClose: () => void }): React.JSX.Element {
  return (
    <Modal wide open={open} title="Hướng dẫn JSON" onClose={onClose} footer={<Button onClick={onClose}>Đóng</Button>}>
      <div className="help-block">
        <h3>1. Danh sách dự án</h3>
        <p className="muted">
          Chứa thông tin hạng mục và các bước của từng hạng mục. Xuất từ Settings → Data Path → Nhập / xuất JSON → Xuất
          JSON… → Danh sách dự án; nhập lại đúng đường đó với loại Danh sách dự án. Trùng khi cùng loại + cùng tên
          (giống hệt, không phân biệt hoa thường/dấu cách thừa) thì không thêm trùng. Bắt buộc có <span className="mono">category</span> và{' '}
          <span className="mono">name</span>. Giá trị <span className="mono">category</span>: <span className="mono">event_mmo</span> = Sales,{' '}
          <span className="mono">airdrop</span> = MMO, <span className="mono">ai_work</span> = AI Work. Mỗi hạng mục tối đa 200 bước. Trường{' '}
          <span className="mono">revenueUsd</span> trong file cũ chỉ là doanh thu tuần hiện tại, không khuyến nghị dùng (doanh thu đầy đủ
          nằm ở loại Doanh thu &amp; lịch sử).
        </p>
        <div className="section-title">
          <h4>JSON mẫu — Danh sách dự án</h4>
          <CopySampleButton text={SAMPLE_PROJECTS_JSON} />
        </div>
        <pre>{SAMPLE_PROJECTS_JSON}</pre>
        <h4>Lỗi thường gặp</h4>
        <ul className="help-list">
          <li>Chọn nhầm loại tệp doanh thu khi nhập danh sách dự án: app báo rõ “Đây là file Doanh thu &amp; lịch sử…” và không ghi gì.</li>
          <li>Tên rỗng, sai category hoặc quá 200 bước: hạng mục đó nằm trong danh sách Lỗi, các hạng mục khác vẫn nhập.</li>
        </ul>
      </div>

      <div className="help-block">
        <h3>2. Doanh thu &amp; lịch sử hoạt động</h3>
        <p className="muted">
          Chứa doanh thu theo ngày, tuần đã chốt, mục tiêu tuần và lịch sử hoạt động. Không chứa cài đặt AI và logo.{' '}
          <strong>Thứ tự khôi phục: nhập Danh sách dự án TRƯỚC</strong> (để khớp dự án theo loại + tên), rồi mới nhập loại này.
          Nhập là gộp chỉ-thêm: mặc định không ghi đè, nhập lại không nhân đôi, tuần đã chốt trên máy này không bị sửa;
          trước khi ghi app tự sao lưu database. Dự án trong file được khớp theo loại + tên (không theo id).
        </p>
        <div className="section-title">
          <h4>JSON mẫu — Doanh thu &amp; lịch sử</h4>
          <CopySampleButton text={SAMPLE_FINANCE_JSON} />
        </div>
        <pre>{SAMPLE_FINANCE_JSON}</pre>
        <h4>Lỗi thường gặp</h4>
        <ul className="help-list">
          <li>Chọn nhầm tệp danh sách dự án: app báo “Đây là file danh sách dự án…” và không ghi gì.</li>
          <li>
            <span className="mono">weekStart</span> không phải Thứ Hai: sửa lại ngày bắt đầu tuần (Thứ Hai) rồi nhập lại.
          </li>
          <li>Ngày không có thật (ví dụ 31/02) hoặc số tiền âm: dòng đó bị schema từ chối kèm vị trí lỗi.</li>
          <li>Thiếu dự án ở máy này: hiện cảnh báo + danh sách tên; nhập Danh sách dự án trước hoặc tick “Bỏ qua các dòng thuộc dự án chưa có”.</li>
        </ul>
      </div>
    </Modal>
  )
}
