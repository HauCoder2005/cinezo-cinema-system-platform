"use client";

import React, { useState } from "react";
import { useDebounce } from "use-debounce";
import { Plus, Search } from "lucide-react";
import Box from "@mui/material/Box";
import { useQuery } from "@tanstack/react-query";

import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import { Post, IPost } from "@/types/data/post";

import PostFormModal from "./post/modal/PostFormModal";
import PostTable from "./post/PostTable";

const POSTS_PER_PAGE = 10;

export default function PostManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch] = useDebounce(searchTerm, 300);
  const [openAddPostModal, setOpenAddPostModal] = useState(false);
  const [page, setPage] = useState(1);

  const { data, refetch: refetchPost } = useQuery(
    Post.getAdminPosts(debouncedSearch, page, POSTS_PER_PAGE),
  );

  const posts: IPost[] = data?.data ?? [];
  const totalItems: number = data?.totalItems ?? 0;

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value);
    setPage(1);
  };

  return (
    <AdminListPageShell
      title="Quản Lý Bài Viết & Tin Tức"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setOpenAddPostModal(true)}
        >
          Thêm Bài Viết Mới
        </AppButton>
      }
      filters={
        <Box sx={{ maxWidth: 500 }}>
          <AppInput
            size="small"
            placeholder="Tìm bài viết theo tiêu đề, danh mục..."
            value={searchTerm}
            onChange={handleSearchChange}
            startAdornment={<Search size={16} />}
          />
        </Box>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: POSTS_PER_PAGE,
        onChange: setPage,
      }}
      modals={
        openAddPostModal && (
          <PostFormModal
            mode="create"
            open={openAddPostModal}
            onClose={() => setOpenAddPostModal(false)}
            refetchPost={refetchPost}
          />
        )
      }
    >
      <PostTable post={posts} refetchPost={refetchPost} />
    </AdminListPageShell>
  );
}