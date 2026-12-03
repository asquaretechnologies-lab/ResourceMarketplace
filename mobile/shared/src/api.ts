import axios, { AxiosInstance } from 'axios';
import {
  AppNotification,
  AuthResponse,
  Booking,
  CheckInResult,
  CreateFacilityPayload,
  Facility,
  FacilityReview,
  PublicRentalVehicle,
  RentalPlan,
  ReturnEstimate,
  TodayBoard,
  UpiPaymentIntent,
  Vehicle,
  VehicleModel,
} from './types';

export interface ApiClientConfig {
  baseUrl: string;
  getToken: () => Promise<string | null>;
  onUnauthorized?: () => void;
}

export const extractErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Cannot reach the server. Check your internet connection or API URL.';
    }
    const msg = (error.response.data as { message?: string } | undefined)?.message;
    if (msg) return msg;
    if (error.response.status === 401) return 'Session expired. Please sign in again.';
    if (error.response.status === 403) return 'You do not have permission to perform this action.';
    return `Server error (${error.response.status}). Please try again.`;
  }
  return error instanceof Error ? error.message : 'Unexpected error occurred.';
};

export function createApiClient(config: ApiClientConfig) {
  const client: AxiosInstance = axios.create({
    baseURL: config.baseUrl,
    timeout: 15000,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use(async (req) => {
    const token = await config.getToken();
    if (token) {
      req.headers.Authorization = `Bearer ${token}`;
    }
    return req;
  });

  client.interceptors.response.use(
    (res) => res,
    (error) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const url = error.config?.url || '';
        if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
          config.onUnauthorized?.();
        }
      }
      return Promise.reject(error);
    }
  );

  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (error) {
      throw new Error(extractErrorMessage(error));
    }
  };

  return {
    // ---------- Auth ----------
    login: (emailOrMobile: string, password: string) =>
      wrap<AuthResponse>(async () => (await client.post('/auth/login', { emailOrMobile, password })).data),

    register: (payload: {
      name: string;
      email: string;
      mobile: string;
      password: string;
      userType: 'CUSTOMER' | 'OWNER';
    }) =>
      wrap<AuthResponse>(async () =>
        (
          await client.post('/auth/register', {
            ...payload,
            userType: payload.userType === 'OWNER' ? 1 : 0,
          })
        ).data
      ),

    // ---------- Facilities ----------
    searchFacilities: (params: { keyword?: string; facilityType?: string; district?: string }) =>
      wrap<Facility[]>(async () => (await client.get('/facilities/search', { params })).data.data),

    getFacilityById: (id: string) =>
      wrap<Facility>(async () => (await client.get(`/facilities/${id}`)).data.data),

    getOwnerFacilities: () =>
      wrap<Facility[]>(async () => (await client.get('/facilities/owner')).data.data),

    createFacility: (payload: CreateFacilityPayload) =>
      wrap<Facility>(async () => (await client.post('/facilities', payload)).data.data),

    // ---------- Bookings ----------
    createBooking: (payload: {
      facilityId: string;
      bookingType: 'SPORTS' | 'PARKING' | 'RENTAL';
      startDateTime: string;
      endDateTime: string;
      resourceId?: string;
      parkingAreaId?: string;
      vehicleTypeId?: number;
      vehicleNumber?: string;
      quantity?: number;
      couponCode?: string;
    }) => wrap<Booking>(async () => (await client.post('/bookings', payload)).data.data),

    getMyBookings: () =>
      wrap<Booking[]>(async () => (await client.get('/bookings/my-bookings')).data.data),

    processCheckIn: (qrCodeTokenOrBookingNumber: string) =>
      wrap<CheckInResult>(async () =>
        (await client.post('/bookings/check-in', { qrCodeTokenOrBookingNumber })).data.data
      ),

    // ---------- Customer Online Rentals ----------
    getPublicFacilityVehicles: (
      facilityId: string,
      params?: { startDateTime?: string; endDateTime?: string; wheelerType?: 'ALL' | '2W' | '4W' }
    ) =>
      wrap<PublicRentalVehicle[]>(async () =>
        (await client.get(`/rentals/facilities/${facilityId}/vehicles`, { params })).data.data
      ),

    createCustomerRentalBooking: (payload: {
      facilityId: string;
      vehicleId: string;
      startDateTime: string;
      endDateTime: string;
      withDriver?: boolean;
      pickupMode?: number;
      pickupAddress?: string;
      dropMode?: number;
      dropAddress?: string;
      drivingLicenceNumber?: string;
      customerPhone?: string;
      notes?: string;
    }) => wrap<Booking>(async () => (await client.post('/rentals/bookings', payload)).data.data),

    // ---------- Owner Rental Register & Fleet ----------
    getVehicleModels: () =>
      wrap<VehicleModel[]>(async () => (await client.get('/owner/rentals/vehicle-models')).data.data),

    getOwnerVehicles: (facilityId: string) =>
      wrap<Vehicle[]>(async () =>
        (await client.get('/owner/rentals/vehicles', { params: { facilityId } })).data.data
      ),

    createVehicle: (payload: {
      facilityId: string;
      vehicleModelId: number;
      rentalPlanId: string;
      registrationNumber: string;
      color: string;
      year?: number;
      description?: string;
      odometerKm: number;
      fuelLevelPercent: number;
      isListedOnline: boolean;
      photoUrls?: string[];
    }) => wrap<Vehicle>(async () => (await client.post('/owner/rentals/vehicles', payload)).data.data),

    getRentalPlans: (facilityId: string) =>
      wrap<RentalPlan[]>(async () =>
        (await client.get('/owner/rentals/plans', { params: { facilityId } })).data.data
      ),

    createRentalPlan: (payload: any) =>
      wrap<RentalPlan>(async () => (await client.post('/owner/rentals/plans', payload)).data.data),

    getTodayBoard: (facilityId: string) =>
      wrap<TodayBoard>(async () =>
        (await client.get('/owner/rentals/today-board', { params: { facilityId } })).data.data
      ),

    createWalkInBooking: (payload: any) =>
      wrap<Booking>(async () => (await client.post('/owner/rentals/walk-in', payload)).data.data),

    processPickupHandover: (
      bookingId: string,
      payload: { odometerKm: number; fuelLevelPercent: number; helmetsGiven: number; damageNotes?: string }
    ) =>
      wrap<boolean>(async () =>
        (await client.post(`/owner/rentals/bookings/${bookingId}/pickup`, payload)).data.success
      ),

    processReturnInspection: (
      bookingId: string,
      payload: { odometerKm: number; fuelLevelPercent: number; damageNotes?: string }
    ) =>
      wrap<ReturnEstimate>(async () =>
        (await client.post(`/owner/rentals/bookings/${bookingId}/return`, payload)).data.data
      ),

    settleRental: (bookingId: string, payload: any) =>
      wrap<boolean>(async () =>
        (await client.post(`/owner/rentals/bookings/${bookingId}/settle`, payload)).data.success
      ),

    // ---------- Reviews, UPI Payments & Notifications ----------
    getFacilityReviews: (facilityId: string) =>
      wrap<{ count: number; averageRating: number; data: FacilityReview[] }>(async () => {
        const res = await client.get(`/reviews/facility/${facilityId}`);
        return { count: res.data.count, averageRating: res.data.averageRating, data: res.data.data };
      }),

    createReview: (payload: { bookingId: string; rating: number; comment: string }) =>
      wrap<FacilityReview>(async () => (await client.post('/reviews', payload)).data.data),

    getUpiIntent: (bookingId: string) =>
      wrap<UpiPaymentIntent>(async () => (await client.get(`/payments/upi-intent/${bookingId}`)).data.data),

    confirmUpiPayment: (bookingId: string, upiReference: string) =>
      wrap<any>(async () => (await client.post('/payments/confirm-upi', { bookingId, upiReference })).data.data),

    getMyNotifications: () =>
      wrap<AppNotification[]>(async () => (await client.get('/notifications/my')).data.data),

    markNotificationRead: (id: string) =>
      wrap<void>(async () => {
        await client.patch(`/notifications/${id}/read`);
      }),
  };
}

export type LocalBookingApi = ReturnType<typeof createApiClient>;

