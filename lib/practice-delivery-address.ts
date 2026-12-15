export function isPracticeDeliveryAddress(address: { locality: string; pinCode: string }) {
  return address.pinCode === "788888" && address.locality === "Test Locality";
}
