"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Voucher } from "@/types/data/voucher/voucher";
import VoucherTable from "./voucher/VoucherTable";
import VoucherFormModal from "./voucher/Modal/VoucherFormModal";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppButton from "@/components/common/AppButton";

export default function VoucherManagement() {
  const [openAddVoucherModal, setopenVoucherModal] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 10;

  const queryParams = useMemo(() => ({ page, perPage }), [page]);

  const { data, refetch: refetchVoucher } = useQuery({
    ...Voucher.objects.paginateQueryFactory(queryParams),
  });

  const vouchers = data?.data || [];
  const totalItems = data?.meta?.total ?? vouchers.length;

  return (
    <AdminListPageShell
      title="Quản Lý Mã Giảm Giá"
      subtitle="Tạo mới, quản lý thời hạn và cấu hình mức giảm giá voucher cho khách hàng"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setopenVoucherModal(true)}
        >
          Thêm Voucher Mới
        </AppButton>
      }
      pagination={{
        page,
        totalItems,
        itemsPerPage: perPage,
        onChange: setPage,
      }}
      modals={
        openAddVoucherModal && (
          <VoucherFormModal
            mode="create"
            open={openAddVoucherModal}
            onClose={() => setopenVoucherModal(false)}
            refetchVoucher={refetchVoucher}
          />
        )
      }
    >
      <VoucherTable voucher={vouchers} refetchVoucher={refetchVoucher} />
    </AdminListPageShell>
  );
}
