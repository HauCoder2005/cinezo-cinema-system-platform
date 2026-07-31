"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MoviePublic } from "@/types/data/movie-public";
import { useRouteQuery } from "@/hooks/useRouteQuery";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import SearchIcon from "@mui/icons-material/Search";
import AppPageHeader from "@/components/common/AppPageHeader";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppPagination from "@/components/common/AppPagination";
import AppLoader from "@/components/common/AppLoader";
import AppEmptyState from "@/components/common/AppEmptyState";
import AppErrorState from "@/components/common/AppErrorState";
import MovieCard from "@/components/common/MovieCard";

const GENRES = [
  { value: "", label: "Tất cả thể loại" },
  { value: "ACTION", label: "Hành động" },
  { value: "COMEDY", label: "Hài" },
  { value: "ROMANCE", label: "Lãng mạn" },
  { value: "DRAMA", label: "Chính kịch" },
  { value: "HORROR", label: "Kinh dị" },
  { value: "THRILLER", label: "Giật gân" },
  { value: "SCI_FI", label: "Khoa học viễn tưởng" },
  { value: "FANTASY", label: "Giả tưởng" },
  { value: "ANIMATION", label: "Hoạt hình" },
  { value: "ADVENTURE", label: "Phiêu lưu" },
];

type TabKey = "NOW_SHOWING" | "COMING_SOON";

export default function CinemaList() {
  const { searchQuery, updateQuery } = useRouteQuery();

  const page = Number(searchQuery.get("page") ?? 1);
  const perPage = Number(searchQuery.get("perPage") ?? 12);
  const currentTab = (searchQuery.get("status") as TabKey) || "NOW_SHOWING";
  const selectedGenre = searchQuery.get("genre") || "";
  const titleParam = searchQuery.get("title") || "";
  const [titleSearch, setTitleSearch] = useState(titleParam);

  const { data, isLoading, isError, refetch } = useQuery(
    MoviePublic.getAllMovieStatus()
  );

  const rawData = data?.data;
  const allMovies = useMemo(() => {
    if (Array.isArray(rawData)) return rawData;
    if (Array.isArray((rawData as any)?.data)) return (rawData as any).data;
    return [];
  }, [rawData]);

  const filteredMovies = useMemo(() => {
    return allMovies.filter((movie: any) => {
      const matchStatus = movie.status === currentTab;
      const matchGenre = !selectedGenre || movie.genre === selectedGenre;
      const matchTitle =
        !titleParam ||
        String(movie.title || "")
          .toLowerCase()
          .includes(titleParam.toLowerCase());
      return matchStatus && matchGenre && matchTitle;
    });
  }, [allMovies, currentTab, selectedGenre, titleParam]);

  const totalPages = Math.ceil(filteredMovies.length / perPage) || 1;
  const paginatedMovies = useMemo(() => {
    const start = (page - 1) * perPage;
    return filteredMovies.slice(start, start + perPage);
  }, [filteredMovies, page, perPage]);

  const handleTabChange = (_: any, nextTab: TabKey) => {
    updateQuery({
      status: nextTab,
      page: "1",
    });
  };

  const handleGenreChange = (e: any) => {
    updateQuery({
      genre: e.target.value || null,
      page: "1",
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateQuery({
      title: titleSearch.trim() || null,
      page: "1",
    });
  };

  const handlePageChange = (_: any, newPage: number) => {
    updateQuery({ page: String(newPage) });
  };

  return (
    <Box sx={{ bgcolor: "background.default", minHeight: "100vh", py: 4 }}>
      <Container maxWidth="xl">
        <AppPageHeader
          title="Danh Sách Phim"
          subtitle="Khám phá các phim điện ảnh bom tấn đang chiếu và sắp ra mắt tại rạp"
        />

        {/* Filter Bar */}
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { xs: "stretch", md: "center" },
            justifyContent: "space-between",
            gap: 2,
            mb: 4,
            p: 2,
            bgcolor: "background.paper",
            borderRadius: "12px",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Tabs
            value={currentTab}
            onChange={handleTabChange}
            textColor="primary"
            indicatorColor="primary"
            sx={{
              "& .MuiTab-root": {
                fontWeight: 700,
                textTransform: "none",
                fontSize: "0.9375rem",
              },
            }}
          >
            <Tab label="Phim Đang Chiếu" value="NOW_SHOWING" />
            <Tab label="Phim Sắp Chiếu" value="COMING_SOON" />
          </Tabs>

          <Box
            component="form"
            onSubmit={handleSearchSubmit}
            sx={{ display: "flex", gap: 2, flexWrap: "wrap", width: { xs: "100%", md: "auto" } }}
          >
            <Box sx={{ minWidth: 180 }}>
              <AppSelect
                size="small"
                options={GENRES}
                value={selectedGenre}
                onChange={handleGenreChange}
              />
            </Box>

            <Box sx={{ minWidth: 220, flexGrow: 1 }}>
              <AppInput
                size="small"
                placeholder="Tìm tên phim..."
                value={titleSearch}
                onChange={(e) => setTitleSearch(e.target.value)}
                startAdornment={<SearchIcon fontSize="small" />}
              />
            </Box>
          </Box>
        </Box>

        {/* Content States */}
        {isLoading && <AppLoader message="Đang tải danh sách phim..." minHeight="350px" />}

        {isError && (
          <AppErrorState
            title="Không thể tải danh sách phim"
            message="Đã có lỗi khi kết nối dữ liệu server. Vui lòng thử lại."
            onRetry={refetch}
          />
        )}

        {!isLoading && !isError && paginatedMovies.length === 0 && (
          <AppEmptyState
            title="Không tìm thấy phim phù hợp"
            description="Thử tìm kiếm với từ khóa khác hoặc thay đổi bộ lọc thể loại."
          />
        )}

        {!isLoading && !isError && paginatedMovies.length > 0 && (
          <>
            <Grid container spacing={3}>
              {paginatedMovies.map((movie: any) => (
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={movie.id}>
                  <MovieCard
                    id={movie.id}
                    title={movie.title}
                    posterUrl={movie.posterUrl}
                    genre={movie.genre}
                    durationMinutes={movie.durationMinutes}
                    status={movie.status}
                    ageRating={movie.ageRating}
                  />
                </Grid>
              ))}
            </Grid>

            <Box sx={{ mt: 4 }}>
              <AppPagination count={totalPages} page={page} onChange={handlePageChange} />
            </Box>
          </>
        )}
      </Container>
    </Box>
  );
}
