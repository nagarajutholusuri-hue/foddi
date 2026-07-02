import { create } from 'zustand';

interface FoodItem {
  id: number;
  name: string;
  price: number;
  gst: number;
  discount: number;
  is_veg: boolean;
  spicy_level: number;
  preparation_time: number;
  description?: string;
}

export interface CartItem {
  food: FoodItem;
  quantity: number;
  specialInstructions: string;
}

interface BillingSummary {
  subtotal: number;
  discount: number;
  gst: number;
  serviceCharge: number;
  packingCharges: number;
  deliveryCharges: number;
  roundOff: number;
  grandTotal: number;
}

interface CartState {
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  numberOfMembers: number;
  specialNotes: string;
  items: CartItem[];
  billing: BillingSummary;
  
  setTableNumber: (tbl: string) => void;
  setCustomerInfo: (name: string, phone: string) => void;
  setNumberOfMembers: (num: number) => void;
  setSpecialNotes: (notes: string) => void;
  
  addItem: (food: FoodItem, quantity?: number, specialInstructions?: string) => void;
  removeItem: (foodId: number) => void;
  updateQuantity: (foodId: number, quantity: number) => void;
  updateInstructions: (foodId: number, instructions: string) => void;
  clearCart: () => void;
  
  recalculate: (taxPercentage?: number, serviceChargePercentage?: number) => void;
}

export const useCartStore = create<CartState>((set, get) => {
  const defaultBilling: BillingSummary = {
    subtotal: 0,
    discount: 0,
    gst: 0,
    serviceCharge: 0,
    packingCharges: 0,
    deliveryCharges: 0,
    roundOff: 0,
    grandTotal: 0
  };

  return {
    tableNumber: "",
    customerName: "",
    customerPhone: "",
    numberOfMembers: 1,
    specialNotes: "",
    items: [],
    billing: defaultBilling,

    setTableNumber: (tbl) => set({ tableNumber: tbl }),
    setCustomerInfo: (name, phone) => set({ customerName: name, customerPhone: phone }),
    setNumberOfMembers: (num) => set({ numberOfMembers: num }),
    setSpecialNotes: (notes) => set({ specialNotes: notes }),

    addItem: (food, quantity = 1, specialInstructions = "") => {
      const { items } = get();
      const existingIndex = items.findIndex((i) => i.food.id === food.id);
      
      let newItems = [...items];
      if (existingIndex >= 0) {
        newItems[existingIndex].quantity += quantity;
      } else {
        newItems.push({ food, quantity, specialInstructions });
      }
      
      set({ items: newItems });
      get().recalculate();
    },

    removeItem: (foodId) => {
      const newItems = get().items.filter((i) => i.food.id !== foodId);
      set({ items: newItems });
      get().recalculate();
    },

    updateQuantity: (foodId, quantity) => {
      if (quantity <= 0) {
        get().removeItem(foodId);
        return;
      }
      const newItems = get().items.map((i) => 
        i.food.id === foodId ? { ...i, quantity } : i
      );
      set({ items: newItems });
      get().recalculate();
    },

    updateInstructions: (foodId, specialInstructions) => {
      const newItems = get().items.map((i) => 
        i.food.id === foodId ? { ...i, specialInstructions } : i
      );
      set({ items: newItems });
    },

    clearCart: () => set({
      tableNumber: "",
      customerName: "",
      customerPhone: "",
      numberOfMembers: 1,
      specialNotes: "",
      items: [],
      billing: defaultBilling
    }),

    recalculate: (_taxPercentage = 5, serviceChargePercentage = 5) => {
      const { items } = get();
      
      let subtotal = 0;
      let totalDiscount = 0;
      let totalGst = 0;

      items.forEach((item) => {
        const itemPriceSum = item.food.price * item.quantity;
        const discountAmt = itemPriceSum * (item.food.discount / 100);
        totalDiscount += discountAmt;

        const discountedItemPrice = itemPriceSum - discountAmt;
        subtotal += discountedItemPrice;

        const gstAmt = discountedItemPrice * (item.food.gst / 100);
        totalGst += gstAmt;
      });

      // Service charge calculation
      const serviceCharge = subtotal * (serviceChargePercentage / 100);
      const packingCharges = 0;
      const deliveryCharges = 0;

      const rawGrandTotal = subtotal + totalGst + serviceCharge + packingCharges + deliveryCharges;
      const grandTotal = Math.round(rawGrandTotal);
      const roundOff = Number((grandTotal - rawGrandTotal).toFixed(2));

      set({
        billing: {
          subtotal: Number(subtotal.toFixed(2)),
          discount: Number(totalDiscount.toFixed(2)),
          gst: Number(totalGst.toFixed(2)),
          serviceCharge: Number(serviceCharge.toFixed(2)),
          packingCharges,
          deliveryCharges,
          roundOff,
          grandTotal
        }
      });
    }
  };
});
