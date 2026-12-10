export interface IComboItem {
  id: number;
  comboId: number;
  productName: String;
  description: String;
  image_url: String;
  stock: number;
  quantity: number;
  is_active: boolean;
  price: number;
  productId: number;
}

export interface IComboItemData {
  id: number;
  comboId: number;
  productId: number;
  quantity: number;
}

export interface ICombo {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  stock: number;
  type: string;
  itemList: IComboItem[];
}

export interface ISCombo {
  name: string;
  price: number;
  comboItem: IComboItem[];
}

export interface IComboData {
  name: string;
  price: number;
  bannerFile: FileList;
  comboItem: ICombo[];
}

export interface IProductData {
  name: string;
  price: number;
  description: string;
  stock: number;
  bannerFile: FileList;
}

export interface CartItem extends ICombo {
  quantity: number;
  productId: number;
}
