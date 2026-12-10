import { Model } from "@/types/core/model";
import type { ISeatMap } from "./type";

export class Seat extends Model {
  static queryKeys = {
    getSeatMap: "GET_SEAT_MAP_QUERY",
  };

  // Backend SeatController trả ISeatMap trực tiếp (không bọc trong { data }).
  static getSeatMap(showtimeId: number) {
    return {
      queryKey: [this.queryKeys.getSeatMap, showtimeId],
      queryFn: async (): Promise<ISeatMap> => {
        const r = await this.api.get<ISeatMap>({
          url: `/showtimes/${showtimeId}/seats`,
        });
        return r.data;
      },
    };
  }
}
Seat.setup();
