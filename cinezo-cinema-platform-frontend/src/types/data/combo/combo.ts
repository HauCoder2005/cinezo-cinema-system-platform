import { Model } from "@/types/core/model";
import type { ICombo } from "./type";

export class Combo extends Model {
  static queryKeys = {
    paginate: "COMBO_PAGINATE_QUERY",
    findOne: "COMBO_FIND_ONE_QUERY",
  };
  static getCombos(params: { page?: number; perPage?: number; filterType?: string }) {
    return {
      queryKey: [this.queryKeys.paginate, params],
      queryFn: () => {
        return this.api.get<ICombo>({
          url: "/public/combo",
          params: params,
        });
      },
    };
  }
}
Combo.setup()