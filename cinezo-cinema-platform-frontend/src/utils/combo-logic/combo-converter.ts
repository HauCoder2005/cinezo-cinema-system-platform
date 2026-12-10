import type {
  CartItem,
  ICombo,
  IComboData,
  IComboItem,
  IComboItemData,
  ISCombo,
} from "@/types/data/concession/type";

export const initialComboData: IComboData = {
  name: "",
  price: 0,
  bannerFile: null,
  comboItem: null,
};

export function convertIComboToISCombo(item: ICombo): ISCombo {
  return {
    name: item.name,
    price: item.price,
    comboItem: item.itemList,
  };
}

export function convertComboItemToCartItem(item: IComboItem): CartItem {
  return {
    id: item.id,
    name: String(item.productName),
    description: String(item.description),
    price: item.price,
    imageUrl: String(item.image_url),
    isActive: item.is_active,
    createdAt: "",
    stock: item.stock,
    type: "SINGLE",
    itemList: [],
    quantity: item.quantity,
    productId: item.productId,
  };
}

export function convertCartItemToComboItemData(item: CartItem): IComboItemData {
  return {
    id: item.id || 0,
    comboId: 0,
    productId: item.productId,
    quantity: item.quantity,
  };
}
