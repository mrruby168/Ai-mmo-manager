import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProjectCategory } from '@shared/constants'
import { todayDateOnly } from '@shared/date-utils'
import { DEFAULT_PROJECT_PAGE_SIZE } from '@shared/projectList'
import type { ProjectListQuery, ProjectListResult, ProjectPageSize } from '@shared/projectList'
import { CATEGORY_LABEL, categoryTab } from '@shared/tabs'
import { Button } from '../../common/Button'
import { EmptyState, ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { Field, Select } from '../../common/Field'
import { CheckboxField } from '../../common/Field'
import { Modal } from '../../common/Modal'
import { Pagination } from '../../common/Pagination'
import { useApp } from '../../state/AppContext'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'
import { emptyFilters, ProjectFilters } from './ProjectFilters'
import type { ProjectFilterState } from './ProjectFilters'
import { ProjectCard } from './ProjectCard'
import { ProjectFormDialog } from './ProjectFormDialog'
import { ProjectImportDialog } from './ProjectImportDialog'

const SEARCH_DEBOUNCE_MS = 250

export function ProjectListPage({ category }: { category: ProjectCategory }): React.JSX.Element {
  const { dataVersion, refreshData, openProject } = useApp()
  const { isTabLocked } = useLock()
  const tabLocked = isTabLocked(categoryTab(category))
  const { pushToast } = useToast()

  const [data, setData] = useState<ProjectListResult | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<ProjectPageSize>(DEFAULT_PROJECT_PAGE_SIZE)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filters, setFilters] = useState<ProjectFilterState>(emptyFilters)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportFormat, setExportFormat] = useState<'json' | 'txt'>('json')
  const [chooseLocation, setChooseLocation] = useState(false)
  const [exporting, setExporting] = useState(false)
  const requestRef = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)

  // Gõ tìm kiếm: chờ 250 ms rồi mới truy vấn.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [filters.search])

  // Đổi trang hoặc số dòng: cuộn khung danh sách về đầu.
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [page, pageSize])

  const load = useCallback(async () => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setLoading(true)
    // v0.2.0: trạng thái/chi phí/deadline không còn là bộ lọc hiển thị — luôn gửi 'all'.
    const query: ProjectListQuery = {
      category,
      search: debouncedSearch.slice(0, 200),
      status: 'all',
      cost: 'all',
      deadline: 'all',
      today: todayDateOnly(),
      page,
      pageSize
    }
    try {
      const result = await window.api.projects.listPage(query)
      if (requestId !== requestRef.current) {
        return // đã có yêu cầu mới hơn, bỏ kết quả cũ
      }
      if (result.ok) {
        setData(result.data)
        setLoadError(null)
        if (result.data.page !== page) {
          setPage(result.data.page) // trang bị cắt về trang cuối (vừa xoá hạng mục cuối trang)
        }
      } else {
        setLoadError(result.error.message)
      }
    } catch {
      if (requestId !== requestRef.current) {
        return
      }
      setLoadError('Không tải được danh sách hạng mục')
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false)
      }
    }
  }, [category, debouncedSearch, page, pageSize])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  function handleFiltersChange(next: ProjectFilterState): void {
    setFilters(next)
    setPage(1)
    if (next.search === '') {
      setDebouncedSearch('')
    }
  }

  function handlePageSize(size: ProjectPageSize): void {
    setPageSize(size)
    setPage(1)
  }

  function handlePage(next: number): void {
    setPage(next)
  }

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalAll = data?.totalAll ?? 0

  const closeForm = useCallback(() => setFormOpen(false), [])
  const closeImport = useCallback(() => setImportOpen(false), [])

  function handleSaved(): void {
    setPage(1)
    refreshData()
  }

  async function handleExport(): Promise<void> {
    setExporting(true)
    const result = await window.api.projects.export({ format: exportFormat, chooseLocation })
    setExporting(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    if (result.data.canceled) {
      return
    }
    setExportOpen(false)
    pushToast(`Đã xuất ${result.data.count} hạng mục: ${result.data.filePath}`, 'success')
  }

  return (
    <>
      <div className="project-page">
        <div className="project-page__head">
          <div className="page-header">
            <div className="page-header__title">
              <h1>{CATEGORY_LABEL[category]}</h1>
              <span className="page-header__subtitle">{data === null ? 'Đang tải…' : `${totalAll} hạng mục`}</span>
            </div>
            <div className="row">
              <Button variant="secondary" onClick={() => setImportOpen(true)} disabled={tabLocked}>
                Nhập JSON
              </Button>
              <Button variant="secondary" onClick={() => setExportOpen(true)} disabled={totalAll === 0}>
                Xuất…
              </Button>
              <Button variant="primary" onClick={() => setFormOpen(true)} disabled={tabLocked}>
                Thêm hạng mục
              </Button>
            </div>
          </div>

          <ProjectFilters filters={filters} onChange={handleFiltersChange} />
        </div>

        <div className="project-page__list" ref={listRef}>
          {loading && data === null ? <LoadingBlock message="Đang tải danh sách hạng mục…" /> : null}

          {loadError ? <ErrorBlock message={loadError} action={<Button onClick={() => void load()}>Thử lại</Button>} /> : null}

          {!loading && !loadError && data !== null && totalAll === 0 ? (
            <EmptyState
              title="Chưa có hạng mục nào"
              message="Thêm hạng mục đầu tiên."
              action={
                <Button variant="primary" onClick={() => setFormOpen(true)} disabled={tabLocked}>
                  Thêm hạng mục
                </Button>
              }
            />
          ) : null}

          {!loadError && totalAll > 0 && total === 0 && !loading ? (
            <EmptyState
              title="Không có hạng mục khớp tìm kiếm"
              message="Thử xóa từ khóa tìm kiếm."
              action={<Button onClick={() => handleFiltersChange(emptyFilters)}>Xóa tìm kiếm</Button>}
            />
          ) : null}

          {items.length > 0 ? (
            <div className="project-cards">
              {items.map((project) => (
                <ProjectCard key={project.id} project={project} onOpen={() => openProject(project.id)} />
              ))}
            </div>
          ) : null}
        </div>

        {data !== null && total > 0 ? (
          <div className="project-page__footer">
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              total={total}
              pageSize={pageSize}
              onPage={handlePage}
              onPageSize={handlePageSize}
            />
          </div>
        ) : null}
      </div>

      <ProjectFormDialog
        open={formOpen}
        mode="create"
        defaultCategory={category}
        onClose={closeForm}
        onSaved={() => handleSaved()}
      />

      <ProjectImportDialog open={importOpen} onClose={closeImport} onImported={handleSaved} />

      <Modal
        open={exportOpen}
        title="Xuất danh sách hạng mục"
        closeDisabled={exporting}
        onClose={() => setExportOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setExportOpen(false)} disabled={exporting}>
              Hủy
            </Button>
            <Button variant="primary" loading={exporting} onClick={() => void handleExport()}>
              Xuất
            </Button>
          </>
        }
      >
        <Field label="Định dạng">
          <Select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as 'json' | 'txt')}>
            <option value="json">JSON (nhập lại được)</option>
            <option value="txt">TXT (đọc nhanh)</option>
          </Select>
        </Field>
        <CheckboxField
          label="Chọn nơi lưu khác"
          checked={chooseLocation}
          onChange={setChooseLocation}
          hint="Bỏ trống để lưu vào thư mục Downloads"
        />
      </Modal>
    </>
  )
}
