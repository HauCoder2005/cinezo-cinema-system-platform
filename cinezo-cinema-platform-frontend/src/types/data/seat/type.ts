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
  seats: ISeat[];
}

export interface ISeat {
  id: number;
  code: string;
  row: string;
  number: string;
  type: string;
  status: string;
  price: number;
}
