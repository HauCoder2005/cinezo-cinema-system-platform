export interface ICombo {
  message: string;
  data: IComboItem[];
  meta: IComboMeta;
}

export interface IComboItem {
  id: number;
  name: string;
  price: number;
  imageUrl: string;
  stock: number;
  isActive: number;
  type: string;
  itemList?: IComboItemList[];
  description?: string;
}

export interface IComboItemList {
  productId: number;
  productName: string;
  quantity: number;
}

export interface IComboMeta {
  total: number;
  perPage: number;
  page: number;
}
