import { IHttpError, IPaginateResponse, IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { ObjectsFactory } from "@/types/core/objectFactory";
import { useMutation } from "@tanstack/react-query";
import { MovieGenre, type IMovie, type MovieFormData } from "./type";

export const MovieGenreList = [
  { value: MovieGenre.ACTION, label: "Hành động" },
  { value: MovieGenre.COMEDY, label: "Hài" },
  { value: MovieGenre.ROMANCE, label: "Tình cảm" },
  { value: MovieGenre.DRAMA, label: "Tâm lý" },
  { value: MovieGenre.HORROR, label: "Kinh dị" },
  { value: MovieGenre.THRILLER, label: "Giật gân" },
  { value: MovieGenre.SCI_FI, label: "Khoa học viễn tưởng" },
  { value: MovieGenre.FANTASY, label: "Giả tưởng" },
  { value: MovieGenre.ANIMATION, label: "Hoạt hình" },
  { value: MovieGenre.ADVENTURE, label: "Phiêu lưu" },
  { value: MovieGenre.CRIME, label: "Tội phạm" },
  { value: MovieGenre.WAR, label: "Chiến tranh" },
  { value: MovieGenre.FAMILY, label: "Gia đình" },
  { value: MovieGenre.MUSIC, label: "Âm nhạc" },
  { value: MovieGenre.DOCUMENTARY, label: "Tài liệu" },
];

export const initialData: MovieFormData = {
  title: "",
  shortDescription: "",
  description: "",
  durationMinutes: 0,
  genre: "",
  language: "",
  format: "",
  ageRating: "P",
  director: "",
  cast: "",
  releaseDate: "",
  endDate: "",
  posterFile: null,
  bannerFile: null,
  posterUrl: "",
  bannerUrl: "",
  trailerUrl: "",
  status: "COMING_SOON",
};
const modelConfig = {
  path: "/movies",
  model: "movies",
};

export class Movie extends Model {
  static queryKeys = {
    paginate: "MOVIES_PAGINATE_QUERY",
    findOne: "MOVIES_FIND_ONE_QUERY",
  };
  static objects = ObjectsFactory.factory<IMovie>(modelConfig, this.queryKeys);

  static getMovies() {
    return {
      queryKey: ["GET_MOVIES_QUERY"],
      queryFn: () => {
        return this.api
          .get<IPaginateResponse<IMovie>>({
            url: "/movies",
          })
          .then((r) => r.data);
      },
    };
  }
  static createMovie(payload: FormData) {
    return this.api.post<IResponse<IMovie>>({
      url: "/movies/create-movies",
      data: payload,
    });
  }
  static async deleteMovie(id: number) {
    try {
      return await this.api.delete<IResponse<IMovie>>({
        url: `/movies/delete-movies/${id}`,
      });
    } catch {
      return await this.api.delete<IResponse<IMovie>>({
        url: `/movies/${id}`,
      });
    }
  }

  static getMoviesDetail(id: number) {
    return {
      queryKey: ["MOVIES_DETAIL_QUERY", id],
      queryFn: async () => {
        const r = await this.api.get<IResponse<IMovie>>({
          url: `/public/movie-detail/${id}`,
        });
        return r.data;
      },
    };
  }

  static updateMovie(id: number, payload: FormData) {
    return this.api.put<IResponse<IMovie>>({
      url: `/movies/edit-movie/${id}`,
      data: payload,
    });
  }
}
Movie.setup();

export function useCreateMovieMutation() {
  return useMutation<IResponse<IMovie>, IHttpError, FormData>({
    mutationFn: (payload: FormData) => {
      return Movie.createMovie(payload).then((r) => r.data);
    },
  });
}
export function useDeleteMovieMutation() {
  return useMutation<IResponse<IMovie>, IHttpError, number>({
    mutationFn: (id: number) => {
      return Movie.deleteMovie(id).then((r) => r.data);
    },
  });
}
export function useUpdateMovieMutation() {
  return useMutation<
    IResponse<IMovie>,
    IHttpError,
    { id: number; payload: FormData }
  >({
    mutationFn: ({ id, payload }: { id: number; payload: FormData }) => {
      return Movie.updateMovie(id, payload).then((r) => r.data);
    },
  });
}
