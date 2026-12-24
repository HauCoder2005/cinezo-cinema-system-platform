"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, Plus } from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import { useGetCinemaForAdminQuery } from "@/types/data/cinema/cinema";
import { useGetStaffsQuery } from "./user";
import { IStaff } from "./type";

import StaffTable from "./table/StaffTable";
import StaffFormModal from "./modal/StaffFormModal";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppButton from "@/components/common/AppButton";

export default function StaffManagement() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const userIsAdmin = user?.role === "ADMIN";

  const cinemaQueryConfig = useGetCinemaForAdminQuery(1, 1000);
  const { data: cinemaData } = useQuery(cinemaQueryConfig);

  const cinemaMap = useMemo(() => {
    if (!cinemaData?.data) return new Map<string, string>();
    return new Map(
      cinemaData.data.map((cinema) => [String(cinema.id), cinema.name]),
    );
  }, [cinemaData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch] = useDebounce(searchTerm, 350);

  const isFirstSearch = useRef(true);
  useEffect(() => {
    if (isFirstSearch.current) {
      isFirstSearch.current = false;
      return;
    }
    const current = new URLSearchParams(searchParams.toString());
    current.set("page", "1");
    router.replace(`${pathname}?${current.toString()}`);
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const [openAdd, setOpenAdd] = useState(false);
  const [editStaff, setEditStaff] = useState<IStaff | null>(null);

  const cinemaIdParam = searchParams.get("cinemaId");
  const selectedCinema = cinemaIdParam ? Number(cinemaIdParam) : null;

  const page = Number(searchParams.get("page")) || 1;
  const perPage = Number(searchParams.get("perPage")) || 10;

  const queryParams = useMemo(
    () => ({
      page,
      perPage,
      search: debouncedSearch,
      cinemaId: selectedCinema,
    }),
    [page, perPage, debouncedSearch, selectedCinema],
  );

  const queryConfig = useGetStaffsQuery(
    queryParams.page,
    queryParams.perPage,
    queryParams.search,
    queryParams.cinemaId,
  );
  const { data: staffData, refetch } = useQuery(queryConfig);

  const staffs: IStaff[] = useMemo(() => {
    if (!staffData?.data) return [];
    return Array.isArray(staffData.data) ? staffData.data : [];
  }, [staffData]);

  const totalItems = staffData?.meta?.total ?? staffs.length;

  const updateQueryParams = (params: Record<string, string | number | null>) => {
    const current = new URLSearchParams(searchParams.toString());
    Object.entries(params).forEach(([key, value]) => {
      if (value === null) current.delete(key);
      else current.set(key, String(value));
    });
    router.replace(`${pathname}?${current.toString()}`);
  };

  const cinemaOptions = [
    { value: "", label: "Tất cả rạp" },
    ...(cinemaData?.data?.map((c) => ({ value: String(c.id), label: c.name })) ||
      []),
  ];

  return (
    <AdminListPageShell
      title="Quản lý Nhân sự & Vị trí"
      padded={false}
      customHeader={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
                {userIsAdmin ? "Admin hệ thống" : "Manager chi nhánh"}
              </span>
              <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                {totalItems} nhân sự
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
              Quản lý Nhân sự & Vị trí
            </h1>
            <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
              {userIsAdmin
                ? "Phân quyền chức vụ và quản lý tài khoản Manager & Staff toàn hệ thống"
                : "Quản lý vị trí và tài khoản nhân viên thuộc chi nhánh phụ trách"}
            </p>
          </div>

          <AppButton
            variantType="primary"
            startIcon={<Plus size={17} />}
            onClick={() => setOpenAdd(true)}
          >
            {userIsAdmin ? "Thêm Manager / Staff" : "Thêm Staff"}
          </AppButton>
        </div>
      }
      filters={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <AppInput
              size="small"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm nhân viên theo tên, email..."
              startAdornment={<Search size={16} />}
            />
          </div>

          {userIsAdmin && (
            <div className="w-full sm:w-56">
              <AppSelect
                size="small"
                value={selectedCinema ? String(selectedCinema) : ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  updateQueryParams({ page: 1, cinemaId: val });
                }}
                options={cinemaOptions}
              />
            </div>
          )}
        </div>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: perPage,
        onChange: (p) => updateQueryParams({ page: p }),
      }}
      modals={
        <>
          {openAdd && (
            <StaffFormModal
              mode="create"
              open={openAdd}
              onClose={() => setOpenAdd(false)}
              onSuccess={() => refetch()}
            />
          )}

          {editStaff && (
            <StaffFormModal
              mode="edit"
              open={!!editStaff}
              onClose={() => setEditStaff(null)}
              staff={editStaff}
              onSuccess={() => refetch()}
            />
          )}
        </>
      }
    >
      <StaffTable
        staffs={staffs}
        refetch={refetch}
        onEdit={setEditStaff}
        cinemaMap={cinemaMap}
        emptyMessage="Không có dữ liệu nhân sự phù hợp."
      />
    </AdminListPageShell>
  );
}
