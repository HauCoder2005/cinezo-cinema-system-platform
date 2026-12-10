import { Model } from "@/types/core/model";
import { ObjectsFactory } from "@/types/core/objectFactory";
import type { IMovieShowtimeGroup } from "./type";

const modelConfig = {
  path: "/showtimes/public",
  model: "showtime",
};

export class ShowtimePublic extends Model {
  static queryKeys = {
    paginate: "SHOWTIME_PUBLIC_PAGINATE_QUERY",
    byCinemaDate: "SHOWTIME_PUBLIC_BY_CINEMA_DATE_QUERY",
  };

  static objects = ObjectsFactory.factory<IMovieShowtimeGroup>(
    modelConfig,
    this.queryKeys,
  );

  static getByCinemaAndDate(
    cinemaId: number,
    date: string,
    movieId?: number | null,
  ) {
    return {
      queryKey: [
        this.queryKeys.byCinemaDate,
        cinemaId,
        date,
        movieId ?? null,
      ],
      queryFn: async (): Promise<IMovieShowtimeGroup[]> => {
        const res = await this.api.get<
          IMovieShowtimeGroup[] | { data?: IMovieShowtimeGroup[] }
        >({
          url: "/showtimes/public",
          params: {
            cinemaId,
            date,
            ...(movieId ? { movieId } : {}),
          },
        });
        const payload = res.data;
        if (Array.isArray(payload)) return payload;
        if (payload && Array.isArray(payload.data)) return payload.data;
        return [];
      },
    };
  }
}

ShowtimePublic.setup(modelConfig);
