using System;
using System.Collections.Generic;

namespace LocalBooking.Application.DTOs;

public record FacilitySearchQueryDto(
    string? Keyword = null,
    string? FacilityType = null, // SPORTS, PARKING
    string? SportsType = null,
    string? VehicleType = null,
    double? Latitude = null,
    double? Longitude = null,
    double RadiusKm = 25.0,
    string? District = null,
    DateTime? StartDateTime = null,
    DateTime? EndDateTime = null
);

public record FacilityDto(
    Guid FacilityId,
    string Name,
    string Description,
    string Address,
    string District,
    string State,
    string PostalCode,
    double Latitude,
    double Longitude,
    string Landmark,
    double DistanceKm,
    bool Is24Hours,
    string OpeningTime,
    string ClosingTime,
    string FacilityType,
    string Status,
    double Rating,
    int ReviewCount,
    List<string> Photos,
    List<string> Features,
    List<ParkingAreaDto> ParkingAreas,
    List<ResourceDto> Resources,
    string? UpiVpa = null,
    string? UpiPayeeName = null,
    bool AcceptsDirectUpi = true,
    bool AcceptsCash = true,
    bool OffersDriver = false,
    bool OffersDelivery = false,
    decimal DeliveryFeeFlat = 0,
    decimal DeliveryFeePerKm = 0,
    string? ContactPhone = null,
    string? DocumentName = null,
    string? DocumentUrl = null,
    decimal CommissionRate = 10.0m
);

public record CreateFacilityParkingInputDto(
    int VehicleTypeId,
    int TotalCapacity,
    decimal PricePerHour
);

public record CreateFacilityRentalPlanInputDto(
    string Name,
    decimal PricePerDay,
    decimal? PricePerHour,
    decimal SecurityDepositAmount,
    int? FreeKmPerDay,
    decimal ExtraKmCharge,
    bool HelmetIncluded,
    string FuelPolicy = "SAME_TO_SAME"
);

public record CreateFacilityRequestDto(
    string FacilityType, // PARKING, SPORTS, RENTAL
    string Name,
    string Description,
    string Address,
    string District,
    string? State = "Kerala",
    string? PostalCode = "683101",
    double? Latitude = 10.1084,
    double? Longitude = 76.3572,
    string? Landmark = null,
    bool Is24Hours = true,
    string? OpeningTime = "06:00",
    string? ClosingTime = "22:00",
    string? PhotoUrl = null,
    List<CreateFacilityParkingInputDto>? ParkingAreas = null,
    string? SportsResourceName = null,
    int? SportsTypeId = 1,
    decimal? SportsPricePerHour = 1200,
    string? RentalCategory = null, // TWO_WHEELER, FOUR_WHEELER, BOTH
    List<CreateFacilityRentalPlanInputDto>? RentalPlans = null,
    string? ContactPhone = null,
    string? UpiVpa = null,
    bool OffersDriver = false,
    bool OffersDelivery = false,
    decimal DeliveryFeeFlat = 0,
    string? DocumentName = null,
    string? DocumentUrl = null
);

public record AdminFacilityApprovalRequestDto(
    string Status, // APPROVED, REJECTED, PENDING_REVIEW
    string? Remarks = null
);

public record AdminCommissionRequestDto(
    decimal CommissionRate
);

public record AdminDashboardStatsDto(
    int TotalFacilities,
    int ApprovedFacilities,
    int PendingFacilities,
    int RejectedFacilities,
    decimal TotalGrossVolume,
    decimal TotalPlatformCommission,
    decimal GlobalCommissionRate,
    int TotalUsers,
    int CustomerCount,
    int OwnerCount
);

public record ParkingAreaDto(
    Guid ParkingAreaId,
    int VehicleTypeId,
    string VehicleTypeCode,
    string VehicleTypeName,
    int TotalCapacity,
    int AvailableCapacity,
    decimal PricePerHour,
    decimal PricePerDay,
    decimal PricePerOvernight,
    decimal PricePerMonth
);

public record ResourceDto(
    Guid ResourceId,
    string Name,
    string Description,
    int? SportsTypeId,
    string? SportsTypeName,
    int Capacity,
    int SlotDurationMinutes,
    decimal PricePerHour,
    bool IsAvailable
);
