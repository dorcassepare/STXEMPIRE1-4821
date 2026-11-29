export const COUPON_CATEGORIES = [
  { id: "result", label: "1X2", supported: true },
  { id: "total", label: "Plus / moins", supported: true },
  { id: "btts", label: "Les deux marquent", supported: false },
  { id: "double", label: "Double chance", supported: false },
  { id: "handicap", label: "Handicap", supported: true },
  { id: "exact", label: "Score exact", supported: false },
] as const;
export type CouponCategory = typeof COUPON_CATEGORIES[number]["id"];
