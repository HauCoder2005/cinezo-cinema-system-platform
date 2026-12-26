"use client";

import React, { useState } from "react";
import { useDebounce } from "use-debounce";
import { notify } from "@/lib/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  Plus,
  Pencil,
  Trash2,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Calendar,
  Repeat,
  Tag,
  CheckCircle2,
  XCircle,
} from "lucide-react";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppIconButton from "@/components/common/AppIconButton";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

import {
  PricingAdmin,
  IAdminPriceAdjustment,
  IAdminPriceAdjustmentUpsertParams,
} from "@/types/data/pricing-admin";

type TabKey = "rules" | "seat";
type ModeKey = "days" | "range";
type ActiveFilter = "all" | "active" | "inactive";

type FormState = {
  id?: number;
  name: string;
  adjustmentType: "AMOUNT" | "PERCENT";
  value: string;
  isActive: boolean;
  mode: ModeKey;
  days: string[];
  startDate: string;
  endDate: string;
};

const DAY_OPTIONS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const createEmptyForm = (): FormState => ({
  name: "",
  adjustmentType: "PERCENT",
  value: "",
  isActive: true,
  mode: "days",
  days: [],
  startDate: "",
  endDate: "",
});

function conditionLabel(item: IAdminPriceAdjustment) {
  if (item.applyOnDays?.trim()) return item.applyOnDays;
  if (item.startDate && item.endDate) return `${item.startDate} → ${item.endDate}`;
  return "—";
}

function valueLabel(item: IAdminPriceAdjustment) {
  const v = Number(item.value ?? 0);
  if (item.adjustmentType === "PERCENT") {
    return `${v > 0 ? "+" : ""}${v}%`;
  }
  return `${v > 0 ? "+" : ""}${v.toLocaleString("vi-VN")} đ`;
}

function valueClass(item: IAdminPriceAdjustment) {
  const v = Number(item.value ?? 0);
  if (v > 0) return "text-[var(--cz-danger)]";
  if (v < 0) return "text-[var(--cz-success)]";
  return "text-[var(--cz-text)]";
}

function getErrorMessage(error: any) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Có lỗi xảy ra. Vui lòng thử lại."
  );
}

export default function PricingAdminPage() {
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabKey>("rules");
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword] = useDebounce(keyword, 300);
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");

  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState<FormState>(createEmptyForm());

  const [deleteTarget, setDeleteTarget] = useState<IAdminPriceAdjustment | null>(null);

  const qRules = useQuery({
    ...PricingAdmin.getAll({
      keyword: debouncedKeyword,
      isActive:
        activeFilter === "all" ? null : activeFilter === "active" ? true : false,
    }),
  });

  const rules = qRules.data?.data ?? [];

  const refreshList = async () => {
    await queryClient.invalidateQueries({
      queryKey: [PricingAdmin.queryKeys.all],
    });
  };

  const mCreate = useMutation({
    mutationKey: [PricingAdmin.queryKeys.create],
    mutationFn: (params: IAdminPriceAdjustmentUpsertParams) =>
      PricingAdmin.create(params).queryFn(),
    onSuccess: async () => {
      notify.success("Đã tạo quy tắc giá.");
      await refreshList();
      setOpenForm(false);
      setForm(createEmptyForm());
    },
    onError: (error) => {
      notify.error(getErrorMessage(error));
    },
  });

  const mUpdate = useMutation({
    mutationKey: [PricingAdmin.queryKeys.update],
    mutationFn: ({
      id,
      params,
    }: {
      id: number;
      params: IAdminPriceAdjustmentUpsertParams;
    }) => PricingAdmin.update(id, params).queryFn(),
    onSuccess: async () => {
      notify.success("Đã cập nhật quy tắc giá.");
      await refreshList();
      setOpenForm(false);
      setForm(createEmptyForm());
    },
    onError: (error) => {
      notify.error(getErrorMessage(error));
    },
  });

  const mToggle = useMutation({
    mutationKey: [PricingAdmin.queryKeys.toggle],
    mutationFn: (id: number) => PricingAdmin.toggleActive(id).queryFn(),
    onSuccess: async () => {
      notify.success("Đã lưu bảng giá thành công!");
      await refreshList();
    },
    onError: (error) => {
      notify.error(getErrorMessage(error));
    },
  });

  const mDelete = useMutation({
    mutationKey: [PricingAdmin.queryKeys.delete],
    mutationFn: (id: number) => PricingAdmin.delete(id).queryFn(),
    onSuccess: async () => {
      notify.success("Đã xóa quy tắc giá.");
      setDeleteTarget(null);
      await refreshList();
    },
    onError: (error) => {
      notify.error(getErrorMessage(error));
    },
  });

  const openCreate = () => {
    setForm(createEmptyForm());
    setOpenForm(true);
  };

  const openEdit = (item: IAdminPriceAdjustment) => {
    setForm({
      id: item.id,
      name: item.name,
      adjustmentType: item.adjustmentType,
      value: String(item.value ?? ""),
      isActive: !!item.isActive,
      mode: item.applyOnDays?.trim() ? "days" : "range",
      days: item.applyOnDays?.trim()
        ? item.applyOnDays.split(",").map((x) => x.trim())
        : [],
      startDate: item.startDate ?? "",
      endDate: item.endDate ?? "",
    });
    setOpenForm(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      notify.error("Vui lòng nhập tên quy tắc giá.");
      return false;
    }

    if (form.value === "" || Number.isNaN(Number(form.value))) {
      notify.error("Giá trị điều chỉnh giá không hợp lệ.");
      return false;
    }

    if (form.mode === "days" && form.days.length === 0) {
      notify.error("Bạn phải chọn ít nhất 1 ngày áp dụng");
      return false;
    }

    if (form.mode === "range") {
      if (!form.startDate || !form.endDate) {
        notify.error("Bạn phải chọn đầy đủ ngày bắt đầu và ngày kết thúc");
        return false;
      }

      if (form.startDate > form.endDate) {
        notify.error("Ngày bắt đầu không được lớn hơn ngày kết thúc");
        return false;
      }
    }

    return true;
  };

  const submitForm = async () => {
    if (!validateForm()) return;

    const payload: IAdminPriceAdjustmentUpsertParams = {
      name: form.name.trim(),
      adjustmentType: form.adjustmentType,
      value: Number(form.value),
      isActive: form.isActive,
      ...(form.mode === "days"
        ? { applyOnDays: form.days.join(",") }
        : {
            startDate: form.startDate,
            endDate: form.endDate,
          }),
    };

    if (form.id) {
      await mUpdate.mutateAsync({ id: form.id, params: payload });
      return;
    }

    await mCreate.mutateAsync(payload);
  };

  const isSaving = mCreate.isPending || mUpdate.isPending;
  const isDeleting = mDelete.isPending;

  const ruleColumns: AppDataTableColumn<IAdminPriceAdjustment>[] = [
    {
      id: "name",
      header: "Tên quy tắc",
      render: (item) => (
        <div>
          <div className="text-sm font-bold text-[var(--cz-text)]">{item.name}</div>
          <div className="text-xs font-medium text-[var(--cz-text-subtle)]">
            ID: #{item.id}
          </div>
        </div>
      ),
    },
    {
      id: "adjustmentType",
      header: "Loại điều chỉnh",
      render: (item) => (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cz-border)] bg-[var(--cz-window)] px-2.5 py-1 text-xs font-bold text-[var(--cz-text)]">
          {item.adjustmentType === "PERCENT" ? <Repeat size={13} /> : <Tag size={13} />}
          {item.adjustmentType}
        </div>
      ),
    },
    {
      id: "value",
      header: "Giá trị",
      render: (item) => (
        <span className={`text-sm font-extrabold tabular-nums ${valueClass(item)}`}>
          {valueLabel(item)}
        </span>
      ),
    },
    {
      id: "conditions",
      header: "Điều kiện áp dụng",
      render: (item) => (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--cz-text)]">
          {item.applyOnDays ? <Repeat size={13} /> : <Calendar size={13} />}
          {conditionLabel(item)}
        </div>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      render: (item) => (
        <button
          type="button"
          disabled={mToggle.isPending}
          onClick={() => mToggle.mutate(item.id)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
            item.isActive
              ? "bg-[var(--cz-accent-soft)] text-[var(--cz-accent)] hover:opacity-90"
              : "bg-[var(--cz-subtle)] text-[var(--cz-text-muted)] hover:bg-[var(--cz-border)]"
          }`}
        >
          {item.isActive ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
          {item.isActive ? "ACTIVE" : "INACTIVE"}
        </button>
      ),
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          <AppIconButton title="Chỉnh sửa" color="primary" onClick={() => openEdit(item)}>
            <Pencil size={16} />
          </AppIconButton>
          <AppIconButton title="Xóa" color="error" onClick={() => setDeleteTarget(item)}>
            <Trash2 size={16} />
          </AppIconButton>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-[1500px] py-2">
        <div
          className="overflow-hidden rounded-[24px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]"
        >
          <div className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)] px-6 py-6 md:px-8">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.28em] text-[var(--cz-accent)]">
                  <Tag size={14} />
                  Pricing Configuration
                </div>

                <h1 className="mt-3 text-3xl font-black tracking-tight text-[var(--cz-text)] md:text-4xl">
                  Quản lý cấu hình giá
                </h1>

                <p className="mt-2 max-w-3xl text-sm font-medium text-[var(--cz-text-muted)] md:text-[15px]">
                  Quản lý rule tăng giảm giá và cấu hình nghiệp vụ pricing cho hệ
                  thống rạp chiếu phim.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => qRules.refetch()}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] px-5 text-sm font-extrabold text-[var(--cz-text)] shadow-sm transition hover:bg-[var(--cz-subtle)]"
                >
                  <RefreshCw size={16} />
                  Làm mới
                </button>

                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[var(--cz-accent)] px-5 text-sm font-extrabold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-500 active:scale-[0.98]"
                >
                  <Plus size={16} />
                  Add New Rule
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 py-6 md:px-8">
            <div className="flex flex-wrap items-center gap-3 border-b border-[var(--cz-border)] pb-5">
              <button
                type="button"
                onClick={() => setTab("rules")}
                className={`rounded-2xl px-5 py-2.5 text-sm font-black transition ${
                  tab === "rules"
                    ? "bg-[var(--cz-accent)] text-white shadow-md shadow-rose-600/20"
                    : "bg-[var(--cz-subtle)] text-[var(--cz-text)] hover:bg-[var(--cz-border)]"
                }`}
              >
                PRICE ADJUSTMENTS
              </button>

              <button
                type="button"
                onClick={() => setTab("seat")}
                className={`rounded-2xl px-5 py-2.5 text-sm font-black transition ${
                  tab === "seat"
                    ? "bg-[var(--cz-accent)] text-white shadow-md shadow-rose-600/20"
                    : "bg-[var(--cz-subtle)] text-[var(--cz-text)] hover:bg-[var(--cz-border)]"
                }`}
              >
                SEAT TYPE SURCHARGE
              </button>
            </div>

            {tab === "rules" ? (
              <>
                <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="relative w-full max-w-xl">
                    <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]" />
                    <input
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="Tìm theo tên rule..."
                      className="h-12 w-full rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] pl-12 pr-4 text-sm font-semibold text-[var(--cz-text)] outline-none placeholder:font-medium placeholder:text-[var(--cz-text-subtle)] focus:border-[var(--cz-accent)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex h-12 items-center gap-2 rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] px-4 text-sm font-extrabold text-[var(--cz-text)] shadow-sm">
                      <SlidersHorizontal size={16} />
                      Filter
                    </div>

                    {(["all", "active", "inactive"] as ActiveFilter[]).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setActiveFilter(item)}
                        className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
                          activeFilter === item
                            ? "bg-[var(--cz-accent)] text-white"
                            : "border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:bg-[var(--cz-subtle)]"
                        }`}
                      >
                        {item === "all"
                          ? "All"
                          : item === "active"
                            ? "Active"
                            : "Inactive"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6">
                  <AppDataTable
                    columns={ruleColumns}
                    rows={rules}
                    rowKey={(item) => item.id}
                    loading={qRules.isLoading}
                    loadingMessage="Đang tải danh sách quy tắc giá..."
                    error={qRules.isError}
                    errorTitle="Không tải được danh sách quy tắc giá"
                    errorMessage="Vui lòng thử tải lại."
                    onRetry={() => void qRules.refetch()}
                    emptyMessage="Chưa có rule nào. Hãy tạo rule đầu tiên."
                    bordered
                    minWidth={800}
                  />
                </div>
              </>
            ) : (
              <div className="mt-6 rounded-[26px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] p-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--cz-window)] text-[var(--cz-text-muted)] shadow-sm">
                  <Tag size={24} />
                </div>
                <h3 className="mt-5 text-xl font-black text-[var(--cz-text)]">
                  Seat Type Surcharge
                </h3>
                <p className="mt-2 text-sm font-medium text-[var(--cz-text-muted)]">
                  Phần này đang được thành viên khác xử lý. Tạm thời UI pricing chỉ bật
                  tab Price Adjustments.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <AppDialog
        open={openForm}
        onClose={isSaving ? undefined : () => setOpenForm(false)}
        title={form.id ? "Chỉnh sửa quy tắc giá" : "Thêm quy tắc giá mới"}
        subtitle="Thiết lập điều chỉnh giá vé theo thứ trong tuần hoặc khoảng ngày áp dụng."
        maxWidth="md"
        actions={
          <>
            <AppButton
              variantType="ghost"
              onClick={() => setOpenForm(false)}
              disabled={isSaving}
            >
              Hủy
            </AppButton>
            <AppButton
              variantType="primary"
              onClick={submitForm}
              loading={isSaving}
            >
              {form.id ? "Lưu thay đổi" : "Tạo quy tắc"}
            </AppButton>
          </>
        }
      >
        <AdminSection>
          <AdminSectionBlock noBorder>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12 }}>
                <AppInput
                  size="small"
                  label="Tên quy tắc"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Ví dụ: Phụ thu cuối tuần"
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <AppSelect
                  size="small"
                  label="Loại điều chỉnh"
                  value={form.adjustmentType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      adjustmentType: e.target.value as "AMOUNT" | "PERCENT",
                    }))
                  }
                  options={[
                    { value: "PERCENT", label: "Phần trăm (%)" },
                    { value: "AMOUNT", label: "Số tiền cố định (VNĐ)" },
                  ]}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <AppInput
                  size="small"
                  label="Giá trị điều chỉnh"
                  type="number"
                  value={form.value}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, value: e.target.value }))
                  }
                  placeholder={
                    form.adjustmentType === "PERCENT"
                      ? "10 hoặc -10"
                      : "20000 hoặc -20000"
                  }
                  endAdornment={
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {form.adjustmentType === "PERCENT" ? "%" : "VNĐ"}
                    </Typography>
                  }
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: "block", mb: 1 }}>
                  Kiểu áp dụng
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  <AppButton
                    type="button"
                    size="small"
                    variantType={form.mode === "days" ? "primary" : "outline"}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        mode: "days",
                        startDate: "",
                        endDate: "",
                      }))
                    }
                  >
                    Theo thứ trong tuần
                  </AppButton>
                  <AppButton
                    type="button"
                    size="small"
                    variantType={form.mode === "range" ? "primary" : "outline"}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        mode: "range",
                        days: [],
                      }))
                    }
                  >
                    Theo khoảng ngày
                  </AppButton>
                </Box>
              </Grid>

              {form.mode === "days" ? (
                <Grid size={{ xs: 12 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: "block", mb: 1 }}>
                    Chọn ngày áp dụng
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                    {DAY_OPTIONS.map((day) => {
                      const active = form.days.includes(day);
                      return (
                        <AppButton
                          key={day}
                          type="button"
                          size="small"
                          variantType={active ? "primary" : "outline"}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              days: active
                                ? prev.days.filter((x) => x !== day)
                                : [...prev.days, day],
                            }))
                          }
                          sx={{ minWidth: 56, px: 1.5 }}
                        >
                          {day}
                        </AppButton>
                      );
                    })}
                  </Box>
                </Grid>
              ) : (
                <>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <AppInput
                      size="small"
                      label="Từ ngày"
                      type="date"
                      value={form.startDate}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, startDate: e.target.value }))
                      }
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <AppInput
                      size="small"
                      label="Đến ngày"
                      type="date"
                      value={form.endDate}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, endDate: e.target.value }))
                      }
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                </>
              )}

              <Grid size={{ xs: 12 }}>
                <Box
                  sx={{
                    px: 2,
                    py: 1,
                    borderRadius: "6px",
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: "background.default",
                  }}
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={form.isActive}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                        }
                      />
                    }
                    label="Kích hoạt quy tắc ngay"
                  />
                </Box>
              </Grid>
            </Grid>
          </AdminSectionBlock>
        </AdminSection>
      </AppDialog>

      <AppConfirmDialog
        open={!!deleteTarget}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget?.id) {
            mDelete.mutate(deleteTarget.id);
          }
        }}
        title="Xác nhận xóa quy tắc giá"
        message={`Bạn có chắc chắn muốn xóa quy tắc "${deleteTarget?.name ?? "—"}"? Hành động này không thể hoàn tác.`}
        confirmText="Xác nhận xóa"
        severity="danger"
        loading={isDeleting}
      />
    </div>
  );
}
