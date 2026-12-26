export const paymentLabels = { cod: "Cash on Delivery", bank_transfer: "Bank transfer", jazzcash: "JazzCash", easypaisa: "Easypaisa" };
export const paymentStatusLabels = { pending: "Payment pending", paid: "Paid", refunded: "Refunded" };
export const fulfillmentLabels = { unfulfilled: "Not shipped", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
export const accountFields = [["bankName", "Bank"], ["accountName", "Account name"], ["accountNumber", "Account number"], ["iban", "IBAN"]];

export const rupees = (value) => `Rs. ${value.toLocaleString("en-PK")}`;
export const optionsOf = ({ color, size }) => [color, size && `Size ${size}`].filter(Boolean).join(" · ");
export const addressLine = (address) => [address?.line, address?.city, address?.province, address?.postalCode].filter(Boolean).join(", ");
const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
export const dateTime = (value) => time.format(new Date(value));
