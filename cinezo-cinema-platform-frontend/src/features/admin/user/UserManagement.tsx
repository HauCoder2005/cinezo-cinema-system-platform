"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import { Search } from "lucide-react";
import { useDebounce } from "use-debounce";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import UserTable from "./table/UserTable";
import { useGetUsersQuery } from "./user";
import { IUser } from "./type";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppInput from "@/components/common/AppInput";

export default function UserManagement() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("search") || "");
  const [debouncedSearch] = useDebounce(searchTerm, 350);

  const page = Number(searchParams.get("page")) || 1;
  const perPage = Number(searchParams.get("perPage")) || 10;

  const isFirstSearch = useRef(true);
  useEffect(() => {
    if (isFirstSearch.current) {
      isFirstSearch.current = false;
      return;
    }
    const current = new URLSearchParams(searchParams.toString());
    current.set("page", "1");
    if (debouncedSearch.trim()) current.set("search", debouncedSearch.trim());
    else current.delete("search");
    router.replace(`${pathname}?${current.toString()}`);
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const queryConfig = useGetUsersQuery(page, perPage, debouncedSearch);
  const { data: usersData, refetch: refetchUsers } = useQuery(queryConfig);

  const users: IUser[] = useMemo(
    () => (Array.isArray(usersData?.data) ? usersData.data : []),
    [usersData],
  );

  const totalItems = usersData?.meta?.total ?? users.length;

  const updateQueryParams = (params: Record<string, string | number | null>) => {
    const current = new URLSearchParams(searchParams.toString());
    Object.entries(params).forEach(([key, value]) => {
      if (value === null) current.delete(key);
      else current.set(key, String(value));
    });
    router.replace(`${pathname}?${current.toString()}`);
  };

  return (
    <AdminListPageShell
      title="Quản Lý Người Dùng"
      subtitle="Theo dõi thông tin tài khoản khách hàng và quản lý trạng thái khóa/mở khóa"
      filters={
        <Box sx={{ maxWidth: 500 }}>
          <AppInput
            size="small"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm theo tên, email, số điện thoại..."
            startAdornment={<Search size={16} />}
          />
        </Box>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: perPage,
        onChange: (p) => updateQueryParams({ page: p }),
      }}
    >
      <UserTable
        users={users}
        refetchUsers={refetchUsers}
        currentPage={page - 1}
        rowsPerPage={perPage}
      />
    </AdminListPageShell>
  );
}
