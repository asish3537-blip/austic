export const deliveryPinCodes = ["751002", "751006"] as const;

export function isSupportedDeliveryPin(pinCode: string) {
  return deliveryPinCodes.some(pin => pin === pinCode.trim());
}

export const deliveryCoverageMessage = "Delivery is available in Bhubaneswar PIN codes 751002 and 751006 only.";
