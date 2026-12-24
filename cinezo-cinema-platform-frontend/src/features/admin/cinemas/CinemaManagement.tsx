"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import { Search, Plus } from "lucide-react";
import { useDebounce } from "use-debounce";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import CinemaTable from "./CinemaTable";
import CinemaFormModal from "./modal/CinemaFormModal";
import { ICinema, useGetCinemaForAdminQuery } from "@/types/data/cinema";
import { isRecordActive } from "@/utils/format";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppButton from "@/components/common/AppButton";

export default function CinemaManagement() {
  const [openAddCinemaModal, setOpenAddCinemaModal] = useState(false);
  const [openEditCinemaModal, setOpenEditCinemaModal] = useState(false);
  const [selectedCinema, setSelectedCinema] = useState<ICinema | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [debouncedSearch] = useDebounce(searchTerm, 400);

  const page = Number(searchParams.get("page")) || 1;
  const perPage = Number(searchParams.get("perPage")) || 10;

  const queryConfig = useGetCinemaForAdminQuery(page, perPage, debouncedSearch);
  const { data: cinemasData, refetch: refetchCinemas } = useQuery(queryConfig);
  const cinemaList = useMemo(() => cinemasData?.data ?? [], [cinemasData]);

  const filteredCinemas = useMemo(() => {
    return cinemaList.filter((item) => {
      const active = isRecordActive(item.isActive);
      if (statusFilter === "active") return active;
      if (statusFilter === "inactive") return !active;
      return true;
    });
  }, [cinemaList, statusFilter]);

  const totalItems = cinemasData?.meta?.total ?? filteredCinemas.length;

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <AdminListPageShell
      title="Quản Lý Rạp Chiếu"
      subtitle="Quản lý thông tin địa điểm, phòng chiếu và trạng thái hoạt động của rạp"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setOpenAddCinemaModal(true)}
        >
          Thêm Rạp Mới
        </AppButton>
      }
      filters={
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <Box sx={{ flexGrow: 1, minWidth: 240 }}>
            <AppInput
              size="small"
              placeholder="Tìm kiếm rạp theo tên hoặc địa chỉ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              startAdornment={<Search size={16} />}
            />
          </Box>

          <Box sx={{ minWidth: 180, width: { xs: "100%", sm: "auto" } }}>
            <AppSelect
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              options={[
                { value: "all", label: "Tất cả trạng thái" },
                { value: "active", label: "Hoạt động" },
                { value: "inactive", label: "Tạm ngưng" },
              ]}
            />
          </Box>
        </Box>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: perPage,
        onChange: handlePageChange,
      }}
      modals={
        <>
          {openAddCinemaModal && (
            <CinemaFormModal
              mode="create"
              open={openAddCinemaModal}
              onClose={() => setOpenAddCinemaModal(false)}
              refetchCinemas={refetchCinemas}
            />
          )}

          {selectedCinema && openEditCinemaModal && (
            <CinemaFormModal
              mode="edit"
              open={openEditCinemaModal}
              onClose={() => {
                setOpenEditCinemaModal(false);
                setSelectedCinema(null);
              }}
              cinema={selectedCinema}
              refetchCinemas={refetchCinemas}
            />
          )}
        </>
      }
    >
      <CinemaTable
        cinemas={filteredCinemas}
        refetchCinemas={refetchCinemas}
        onEditCinema={(cinema) => {
          setSelectedCinema(cinema);
          setOpenEditCinemaModal(true);
        }}
      />
    </AdminListPageShell>
  );
}
