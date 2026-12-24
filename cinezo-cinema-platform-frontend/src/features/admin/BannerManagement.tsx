"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import { Plus, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Banner, IBanner } from "@/types/data/home";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import BannerTable from "./banner/BannerTable";
import AddBannerModal from "./banner/modal/AddBannerPopup";

const ITEMS_PER_PAGE = 10;

interface SearchableBannerFields {
  title?: string;
  imageUrl?: string;
  linkUrl?: string;
  targetUrl?: string;
}

function extractBannerList(value: unknown, depth = 0): IBanner[] {
  if (depth > 3) return [];
  if (Array.isArray(value)) return value as IBanner[];
  if (typeof value !== "object" || value === null || !("data" in value)) return [];
  return extractBannerList((value as { data?: unknown }).data, depth + 1);
}

export default function BannerManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [page, setPage] = useState(1);

  const bannerQuery = useQuery({
    ...Banner.objects.paginateQueryFactory(),
  });

  const banners = useMemo<IBanner[]>(
    () => extractBannerList(bannerQuery.data),
    [bannerQuery.data],
  );

  const filteredBanners = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase("vi-VN");
    if (!normalizedSearchTerm) return banners;

    return banners.filter((banner) => {
      const searchableBanner = banner as IBanner & SearchableBannerFields;
      const searchableValues = [
        searchableBanner.title,
        searchableBanner.imageUrl,
        searchableBanner.linkUrl,
        searchableBanner.targetUrl,
      ];
      return searchableValues.some((value) =>
        value?.toLocaleLowerCase("vi-VN").includes(normalizedSearchTerm),
      );
    });
  }, [banners, searchTerm]);

  const totalItems = filteredBanners.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);

  const paginatedBanners = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredBanners.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredBanners, currentPage]);

  const handleRefetchBanner = () => {
    void bannerQuery.refetch();
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage) return;
    setPage(nextPage);
  };

  return (
    <AdminListPageShell
      title="Quản lý banner quảng cáo"
      subtitle="Quản lý hình ảnh, liên kết và trạng thái hiển thị của banner trên trang chủ"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setIsAddModalOpen(true)}
        >
          Thêm banner
        </AppButton>
      }
      filters={
        <Box sx={{ width: "100%", maxWidth: 520 }}>
          <AppInput
            size="small"
            placeholder="Tìm theo tiêu đề, hình ảnh hoặc liên kết..."
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setPage(1);
            }}
            startAdornment={<Search size={18} />}
          />
        </Box>
      }
      pagination={{
        page: currentPage,
        totalItems,
        itemsPerPage: ITEMS_PER_PAGE,
        onChange: handlePageChange,
        show: !bannerQuery.isLoading && !bannerQuery.isError && totalItems > 0,
      }}
      modals={
        isAddModalOpen && (
          <AddBannerModal
            open={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            refetchBanner={handleRefetchBanner}
          />
        )
      }
    >
      <BannerTable
        banner={paginatedBanners}
        refetchBanner={handleRefetchBanner}
        loading={bannerQuery.isLoading}
        error={bannerQuery.isError}
        emptyTitle="Không tìm thấy banner"
        emptyDescription={
          searchTerm.trim()
            ? "Không có banner phù hợp với từ khóa tìm kiếm."
            : "Hệ thống hiện chưa có banner nào."
        }
      />
    </AdminListPageShell>
  );
}