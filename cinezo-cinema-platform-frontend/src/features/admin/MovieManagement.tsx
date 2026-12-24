"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import Box from "@mui/material/Box";
import { Search, Plus } from "lucide-react";
import { Movie, MovieGenreList } from "@/types/data/movie/movie";
import MovieTable from "./movies/MovieTable";
import AddMoviePopup from "./movies/modal/AddMoviePopup";
import { useQuery } from "@tanstack/react-query";
import { useRouteQuery } from "@/hooks/useRouteQuery";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppButton from "@/components/common/AppButton";

export default function MovieManagement() {
  const [openAddMovieModal, setopenAddMovieModal] = useState(false);
  const { searchQuery, updateQuery } = useRouteQuery();
  const [searchInput, setSearchInput] = useState(() => searchQuery.get("search") || "");
  const [debouncedSearch] = useDebounce(searchInput, 300);

  const isFirstSearch = useRef(true);
  useEffect(() => {
    if (isFirstSearch.current) {
      isFirstSearch.current = false;
      return;
    }
    updateQuery({ search: debouncedSearch.trim() || null, page: "1" });
  }, [debouncedSearch, updateQuery]);

  const page = Number(searchQuery.get("page") || 1);
  const perPage = Number(searchQuery.get("perPage") || 10);

  const queryParams = useMemo(() => {
    return {
      page,
      perPage,
      title: searchQuery.get("search") || undefined,
      genre: searchQuery.get("genre") || undefined,
    };
  }, [page, perPage, searchQuery]);

  const { data: moviesData, refetch: refetchMovies } = useQuery({
    ...Movie.objects.paginateQueryFactory(queryParams),
  });

  const totalItems = moviesData?.meta?.total ?? 0;

  const genreOptions = [
    { value: "", label: "Tất cả thể loại" },
    ...MovieGenreList.map((g) => ({ value: g.value, label: g.label })),
  ];

  return (
    <AdminListPageShell
      title="Quản Lý Phim"
      subtitle="Thêm mới, cập nhật danh sách phim và cấu hình trạng thái chiếu"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setopenAddMovieModal(true)}
        >
          Thêm Phim Mới
        </AppButton>
      }
      filters={
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: 2,
            alignItems: "center",
          }}
        >
          <Box sx={{ flexGrow: 1, width: "100%" }}>
            <AppInput
              size="small"
              value={searchInput}
              placeholder="Tìm kiếm phim theo tên..."
              onChange={(e) => setSearchInput(e.target.value)}
              startAdornment={<Search size={18} />}
            />
          </Box>

          <Box sx={{ minWidth: 200, width: { xs: "100%", sm: "auto" } }}>
            <AppSelect
              size="small"
              value={searchQuery.get("genre") || ""}
              onChange={(e) =>
                updateQuery({ genre: (e.target.value as string) || null })
              }
              options={genreOptions}
            />
          </Box>
        </Box>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: perPage,
        onChange: (p) => updateQuery({ page: String(p) }),
      }}
      modals={
        openAddMovieModal && (
          <AddMoviePopup
            open={openAddMovieModal}
            onClose={() => setopenAddMovieModal(false)}
            refetchMovies={refetchMovies}
          />
        )
      }
    >
      <MovieTable movies={moviesData?.data || []} refetchMovies={refetchMovies} />
    </AdminListPageShell>
  );
}
