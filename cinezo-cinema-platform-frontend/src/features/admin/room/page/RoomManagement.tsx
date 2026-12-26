"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import { Plus, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import RoomTable from "../modal/RoomTable";
import RoomDetailModal from "../modal/RoomDetailModal";
import RoomFormModal from "../modal/RoomFormModal";

import { IRoom } from "../type";
import { useGetRoomsQuery } from "../room";
import { useGetCinemaForAdminQuery } from "@/types/data/cinema/cinema";
import AdminListPageShell from "@/components/common/AdminListPageShell";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppButton from "@/components/common/AppButton";

export default function RoomManagement() {
  const [selectedRoom, setSelectedRoom] = useState<IRoom | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [cinemaId, setCinemaId] = useState<number | null>(null);
  const [isRoomFormOpen, setRoomFormOpen] = useState(false);

  const { data: cinemaData } = useQuery(useGetCinemaForAdminQuery(1, 100));
  const cinemas = useMemo(() => cinemaData?.data || [], [cinemaData]);

  const roomsQueryConfig = useGetRoomsQuery(cinemaId || undefined);

  const { data: roomsData, isLoading } = useQuery<IRoom[]>({
    queryKey: roomsQueryConfig.queryKey,
    queryFn: roomsQueryConfig.queryFn,
  });

  const rooms = useMemo(() => {
    if (!roomsData) return [];

    return roomsData
      .map((room: IRoom) => {
        const cinema = cinemas.find((c) => c.id === room.cinemaId);
        return {
          ...room,
          cinemaName: cinema?.name || "Unknown",
        };
      })
      .filter((room) => {
        const matchesSearch = searchTerm
          ? room.name.toLowerCase().includes(searchTerm.toLowerCase())
          : true;
        const matchesCinema = cinemaId ? room.cinemaId === cinemaId : true;
        return matchesSearch && matchesCinema;
      });
  }, [roomsData, cinemas, searchTerm, cinemaId]);

  const cinemaOptions = [
    { value: "", label: "Tất cả rạp" },
    ...cinemas.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <AdminListPageShell
      title="Quản Lý Phòng Chiếu"
      subtitle="Tạo phòng chiếu mới, theo dõi số lượng ghế và quản lý sơ đồ ghế theo rạp phụ trách"
      headerActions={
        <AppButton
          variantType="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setRoomFormOpen(true)}
        >
          Thêm Phòng Mới
        </AppButton>
      }
      filters={
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <Box sx={{ flexGrow: 1, minWidth: 240 }}>
            <AppInput
              size="small"
              placeholder="Tìm theo tên phòng chiếu..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              startAdornment={<Search size={16} />}
            />
          </Box>
          <Box sx={{ minWidth: 220, width: { xs: "100%", sm: "auto" } }}>
            <AppSelect
              size="small"
              value={cinemaId ? String(cinemaId) : ""}
              onChange={(e) =>
                setCinemaId(e.target.value ? Number(e.target.value) : null)
              }
              options={cinemaOptions}
            />
          </Box>
        </Box>
      }
      modals={
        <>
          {selectedRoom && (
            <RoomDetailModal
              open={!!selectedRoom}
              onClose={() => setSelectedRoom(null)}
              roomId={selectedRoom.id}
              cinemaId={selectedRoom.cinemaId}
            />
          )}

          <RoomFormModal
            open={isRoomFormOpen}
            onClose={() => setRoomFormOpen(false)}
            cinemas={cinemas}
            onCreated={(room) => {
              setRoomFormOpen(false);
              setSelectedRoom(room);
            }}
          />
        </>
      }
    >
      <RoomTable
        rooms={rooms}
        setSelectedRoom={setSelectedRoom}
        loading={isLoading}
      />
    </AdminListPageShell>
  );
}
