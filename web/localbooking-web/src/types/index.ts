export interface User {
  userId: string;
  name: string;
  email: string;
  mobile: string;
  userType: 'CUSTOMER' | 'OWNER' | 'ADMIN' | 'STAFF';
  status: string;
}

export interface ParkingArea {
  parkingAreaId: string;
  vehicleTypeId: number;
  vehicleTypeCode: string;
  vehicleTypeName: string;
  totalCapacity: number;
  availableCapacity: number;
  pricePerHour: number;
  pricePerDay: number;
  pricePerOvernight: number;
  pricePerMonth: number;
}

export interface Resource {
  resourceId: string;
  name: string;
  description: string;
  sportsTypeId?: number;
  sportsTypeName?: string;
  capacity: number;
  slotDurationMinutes: number;
  pricePerHour: number;
  isAvailable: boolean;
}

export interface Facility {
  facilityId: string;
  name: string;
  description: string;
  address: string;
  district: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  landmark: string;
  distanceKm: number;
  is24Hours: boolean;
  openingTime: string;
  closingTime: string;
  facilityType: 'SPORTS' | 'PARKING' | 'RENTAL';
  status: string;
  rating: number;
  reviewCount: number;
  photos: string[];
  features: string[];
  parkingAreas: ParkingArea[];
  resources: Resource[];
  // Rental specific settings
  upiVpa?: string;
  upiPayeeName?: string;
  acceptsDirectUpi?: boolean;
  acceptsCash?: boolean;
  offersDriver?: boolean;
  offersDelivery?: boolean;
  deliveryFeeFlat?: number;
  deliveryFeePerKm?: number;
  contactPhone?: string;
  documentName?: string;
  documentUrl?: string;
  commissionRate?: number;
}

export interface AdminDashboardStats {
  totalFacilities: number;
  approvedFacilities: number;
  pendingFacilities: number;
  rejectedFacilities: number;
  totalGrossVolume: number;
  totalPlatformCommission: number;
  globalCommissionRate: number;
  totalUsers: number;
  customerCount: number;
  ownerCount: number;
}

export interface CreateFacilityPayload {
  facilityType: 'PARKING' | 'SPORTS' | 'RENTAL';
  name: string;
  description: string;
  address: string;
  district: string;
  state?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  landmark?: string;
  is24Hours?: boolean;
  openingTime?: string;
  closingTime?: string;
  photoUrl?: string;
  parkingAreas?: { vehicleTypeId: number; totalCapacity: number; pricePerHour: number }[];
  sportsResourceName?: string;
  sportsTypeId?: number;
  sportsPricePerHour?: number;
  rentalCategory?: 'TWO_WHEELER' | 'FOUR_WHEELER' | 'BOTH';
  rentalPlans?: {
    name: string;
    pricePerDay: number;
    pricePerHour?: number;
    securityDepositAmount: number;
    freeKmPerDay?: number;
    extraKmCharge: number;
    helmetIncluded: boolean;
    fuelPolicy: string;
  }[];
  contactPhone?: string;
  upiVpa?: string;
  offersDriver?: boolean;
  offersDelivery?: boolean;
  deliveryFeeFlat?: number;
  documentName?: string;
  documentUrl?: string;
}

export interface Booking {
  bookingId: string;
  bookingNumber: string;
  facilityId: string;
  facilityName: string;
  facilityAddress: string;
  bookingType: 'SPORTS' | 'PARKING' | 'RENTAL';
  startDateTime: string;
  endDateTime: string;
  bookingStatus: string;
  paymentStatus: string;
  baseAmount: number;
  taxAmount: number;
  platformFee: number;
  discountAmount: number;
  totalAmount: number;
  qrCodeToken: string;
  vehicleNumber: string;
  resourceName: string;
  createdDate: string;
}

export interface CheckInResult {
  success: boolean;
  message: string;
  action: 'CHECKED_IN' | 'CHECKED_OUT' | 'INVALID' | 'ALREADY_COMPLETED';
  booking?: Booking;
}

// ---------- Vehicle Rentals Types ----------

export interface VehicleModel {
  vehicleModelId: number;
  category: 'SCOOTER' | 'BIKE' | 'HATCHBACK' | 'SEDAN' | 'SUV' | 'MUV';
  make: string;
  model: string;
  seats: number;
  fuelType: string;
  transmission: string;
  engineCc?: number;
}

export interface RentalPlan {
  rentalPlanId: string;
  facilityId: string;
  name: string;
  pricePerHour?: number;
  pricePerDay: number;
  pricePerWeek?: number;
  minHours: number;
  freeKmPerDay?: number;
  extraKmCharge: number;
  lateFeePerHour: number;
  graceMinutes: number;
  securityDepositAmount: number;
  helmetIncluded: boolean;
  fuelPolicy: string;
  isActive: boolean;
}

export interface Vehicle {
  vehicleId: string;
  facilityId: string;
  vehicleModelId: number;
  make: string;
  model: string;
  category: string;
  transmission: string;
  fuelType: string;
  seats: number;
  rentalPlanId: string;
  rentalPlanName: string;
  pricePerDay: number;
  pricePerHour?: number;
  securityDepositAmount: number;
  registrationNumber: string;
  color: string;
  year?: number;
  odometerKm: number;
  fuelLevelPercent: number;
  status: 'AVAILABLE' | 'ON_RENT' | 'MAINTENANCE' | 'INACTIVE';
  insuranceExpiry?: string;
  pollutionExpiry?: string;
  permitExpiry?: string;
  isListedOnline: boolean;
  photos: string[];
}

export interface PublicRentalVehicle {
  vehicleId: string;
  facilityId: string;
  vehicleModelId: number;
  make: string;
  model: string;
  category: string;
  wheelerType: '2W' | '4W';
  transmission: string;
  fuelType: string;
  seats: number;
  engineCc?: number;
  rentalPlanId: string;
  rentalPlanName: string;
  pricePerDay: number;
  pricePerHour?: number;
  securityDepositAmount: number;
  freeKmPerDay?: number;
  extraKmCharge: number;
  helmetIncluded: boolean;
  fuelPolicy: string;
  registrationNumber: string;
  color: string;
  year?: number;
  status: string;
  isAvailableForDates: boolean;
  photos: string[];
}

export interface CustomerRentalBookingPayload {
  facilityId: string;
  vehicleId: string;
  startDateTime: string;
  endDateTime: string;
  withDriver?: boolean;
  pickupMode?: number; // 0 = AT_SHOP, 1 = DELIVERY
  pickupAddress?: string;
  dropMode?: number;
  dropAddress?: string;
  drivingLicenceNumber?: string;
  idProofUrl?: string;
  customerPhone?: string;
  notes?: string;
}

export interface FacilityReview {
  reviewId: string;
  bookingId: string;
  facilityId: string;
  reviewerName: string;
  rating: number;
  cleanlinessRating?: number;
  securityRating?: number;
  serviceRating?: number;
  accessibilityRating?: number;
  comment: string;
  createdDate: string;
}

export interface UpiPaymentIntent {
  bookingId: string;
  bookingNumber: string;
  amount: number;
  currency: string;
  upiVpa: string;
  payeeName: string;
  upiUri: string;
  paymentStatus: string;
}

export interface AppNotification {
  notificationId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  sentDate: string;
}

export interface Driver {
  driverId: string;
  facilityId: string;
  name: string;
  phone: string;
  licenceNumber: string;
  licenceExpiry?: string;
  languages: string;
  chargePerDay: number;
  nightAllowance: number;
  status: 'AVAILABLE' | 'ON_DUTY' | 'OFF';
  photoUrl: string;
  isActive: boolean;
}

export interface RenterLookup {
  renterProfileId?: string;
  phone: string;
  fullName: string;
  alternatePhone: string;
  email: string;
  nationality: string;
  homeAddress: string;
  localStayAddress: string;
  isBlacklisted: boolean;
  blacklistReason: string;
  totalPreviousRentals: number;
}

export interface RentalBoardItem {
  bookingId: string;
  rentalAgreementId: string;
  bookingNumber: string;
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  category: string;
  customerName: string;
  customerPhone: string;
  scheduledPickup: string;
  scheduledReturn: string;
  actualPickup?: string;
  actualReturn?: string;
  bookingStatus: string;
  paymentStatus: string;
  totalAmount: number;
  depositAmount: number;
  withDriver: boolean;
  driverName?: string;
  overdueMinutes?: number;
}

export interface TodayBoard {
  totalFleetCount: number;
  availableCount: number;
  onRentCount: number;
  maintenanceCount: number;
  pickupsDue: RentalBoardItem[];
  activeOnRent: RentalBoardItem[];
  returnsDue: RentalBoardItem[];
  overdue: RentalBoardItem[];
}

export interface ReturnEstimate {
  rentalAgreementId: string;
  startOdometer: number;
  endOdometer: number;
  totalKmDriven: number;
  freeKmAllowed?: number;
  extraKm: number;
  extraKmCharge: number;
  scheduledHours: number;
  actualHours: number;
  overtimeHours: number;
  lateFee: number;
  fuelPenaltyCharge: number;
  damageCharge: number;
  totalExtraCharges: number;
  depositHeld: number;
  netRefundOrDue: number;
  isRefundDue: boolean;
}

export interface DailyRentalReport {
  date: string;
  totalBookings: number;
  totalPickups: number;
  totalReturns: number;
  totalRentCollected: number;
  totalCashCollected: number;
  totalUpiCollected: number;
  totalDepositsHeld: number;
  totalDepositsRefunded: number;
}

