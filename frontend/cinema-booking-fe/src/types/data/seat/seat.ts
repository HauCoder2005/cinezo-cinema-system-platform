import { Model } from "@/types/core/model";

export interface ISeatMap {
  cinemaName: string;
  duration: number;
  fullAddress: string;
  genre: string;
  moviePosterUrl: string;
  movieTitle: string;
  roomName: string;
  seatMap: SeatRow[];
  showtimeId: number;
  startTime: string;
  roomId: number;
}

export interface SeatRow {
  rowLabel: string;
  seats: Seat[];
}

export interface Seat {
  id: number;
  code: string;
  row: string;
  number: string;
  type: string;
  status: string;
  price: number;
}

export class Seat extends Model {
  static queryKeys = {
    getSeatMap: "GET_SEAT_MAP_QUERY",
  };

  static getSeatMap(showtimeId: number) {
    return {
      queryKey: [this.queryKeys.getSeatMap, showtimeId],
      queryFn: async () => {
        try {
          const r = await this.api.get<any>({
            url: `/showtimes-seat/${showtimeId}`,
          });
          return r.data?.data || r.data;
        } catch {
          const r = await this.api.get<any>({
            url: `/showtimes/${showtimeId}/seats`,
          });
          return r.data?.data || r.data;
        }
      },
    };
  }

  static holdSeats(data: { showtimeId: number; seatIds: number[] }) {
    return this.api.post<any>({
      url: "/seats/hold",
      data,
    });
  }

  static releaseSeats(data: { showtimeId: number; seatIds: number[] }) {
    return this.api.post<any>({
      url: "/seats/release",
      data,
    });
  }
}
Seat.setup();
