using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using LocalBooking.Application.DTOs;
using LocalBooking.Application.Interfaces;
using LocalBooking.Domain.Entities;
using LocalBooking.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace LocalBooking.Application.Services;

public class FacilityService : IFacilityService
{
    private readonly ILocalBookingDbContext _dbContext;
    private readonly IAvailabilityService _availabilityService;

    public FacilityService(ILocalBookingDbContext dbContext, IAvailabilityService availabilityService)
    {
        _dbContext = dbContext;
        _availabilityService = availabilityService;
    }

    public async Task<List<FacilityDto>> SearchFacilitiesAsync(FacilitySearchQueryDto query)
    {
        var dbQuery = BaseFacilityQuery()
            .Where(f => f.Status == FacilityStatusCode.APPROVED);

        if (!string.IsNullOrWhiteSpace(query.FacilityType))
        {
            dbQuery = dbQuery.Where(f => f.FacilityType.Code.ToUpper() == query.FacilityType.ToUpper());
        }

        if (!string.IsNullOrWhiteSpace(query.District))
        {
            dbQuery = dbQuery.Where(f => f.District.ToLower() == query.District.ToLower());
        }

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            string kw = query.Keyword.ToLower();
            dbQuery = dbQuery.Where(f => f.Name.ToLower().Contains(kw) ||
                                         f.Address.ToLower().Contains(kw) ||
                                         f.Landmark.ToLower().Contains(kw) ||
                                         f.Description.ToLower().Contains(kw));
        }

        var facilities = await dbQuery.ToListAsync();
        var resultList = new List<FacilityDto>();

        DateTime start = query.StartDateTime ?? DateTime.UtcNow;
        DateTime end = query.EndDateTime ?? start.AddHours(2);

        foreach (var f in facilities)
        {
            double distKm = 0.0;
            if (query.Latitude.HasValue && query.Longitude.HasValue)
            {
                distKm = CalculateHaversineDistanceKm(query.Latitude.Value, query.Longitude.Value, f.Latitude, f.Longitude);
                if (distKm > query.RadiusKm) continue;
            }

            resultList.Add(await MapFacilityToDtoAsync(f, start, end, distKm));
        }

        return resultList.OrderBy(x => x.DistanceKm).ToList();
    }

    public async Task<FacilityDto?> GetFacilityByIdAsync(Guid facilityId, DateTime? startDateTime = null, DateTime? endDateTime = null)
    {
        var facility = await BaseFacilityQuery()
            .FirstOrDefaultAsync(f => f.FacilityId == facilityId);

        if (facility == null) return null;

        DateTime start = startDateTime ?? DateTime.UtcNow;
        DateTime end = endDateTime ?? start.AddHours(2);
        return await MapFacilityToDtoAsync(facility, start, end, 0.0);
    }

    public async Task<FacilityDto> CreateFacilityAsync(Guid ownerId, CreateFacilityRequestDto request)
    {
        string typeCode = (request.FacilityType ?? "PARKING").Trim().ToUpperInvariant();
        var facilityType = await _dbContext.FacilityTypes
            .FirstOrDefaultAsync(ft => ft.Code.ToUpper() == typeCode);

        if (facilityType == null)
        {
            throw new InvalidOperationException($"Invalid facility type '{request.FacilityType}'. Expected PARKING, SPORTS, or RENTAL.");
        }

        TimeSpan opening = TimeSpan.TryParse(request.OpeningTime, out var o) ? o : new TimeSpan(6, 0, 0);
        TimeSpan closing = TimeSpan.TryParse(request.ClosingTime, out var c) ? c : new TimeSpan(22, 0, 0);

        var facility = new Facility
        {
            FacilityId = Guid.NewGuid(),
            OwnerId = ownerId,
            FacilityTypeId = facilityType.FacilityTypeId,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            Address = request.Address.Trim(),
            District = request.District.Trim(),
            State = string.IsNullOrWhiteSpace(request.State) ? "Kerala" : request.State.Trim(),
            PostalCode = string.IsNullOrWhiteSpace(request.PostalCode) ? "683101" : request.PostalCode.Trim(),
            Latitude = request.Latitude ?? 10.1084,
            Longitude = request.Longitude ?? 76.3572,
            Landmark = request.Landmark?.Trim() ?? string.Empty,
            Is24Hours = request.Is24Hours,
            OpeningTime = opening,
            ClosingTime = closing,
            Status = FacilityStatusCode.PENDING_REVIEW,
            ApprovalStatus = VerificationStatus.PENDING,
            CommissionRate = typeCode == "RENTAL" ? 0.0m : 10.0m,
            ContactPhone = request.ContactPhone?.Trim() ?? string.Empty,
            UpiVpa = request.UpiVpa?.Trim() ?? string.Empty,
            UpiPayeeName = request.Name.Trim(),
            AcceptsDirectUpi = !string.IsNullOrWhiteSpace(request.UpiVpa),
            AcceptsCash = true,
            OffersDriver = request.OffersDriver,
            OffersDelivery = request.OffersDelivery,
            DeliveryFeeFlat = request.DeliveryFeeFlat,
            CreatedDate = DateTime.UtcNow,
            UpdatedDate = DateTime.UtcNow
        };

        string defaultPhoto = typeCode switch
        {
            "PARKING" => "https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=800&q=80",
            "SPORTS" => "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=800&q=80",
            _ => "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80"
        };

        facility.Photos.Add(new FacilityPhoto
        {
            ImageUrl = string.IsNullOrWhiteSpace(request.PhotoUrl) ? defaultPhoto : request.PhotoUrl.Trim(),
            DisplayOrder = 1,
            IsPrimary = true
        });

        await _dbContext.Facilities.AddAsync(facility);

        // Parking Areas
        if (typeCode == "PARKING" && request.ParkingAreas != null && request.ParkingAreas.Any())
        {
            foreach (var pa in request.ParkingAreas)
            {
                await _dbContext.ParkingAreas.AddAsync(new ParkingArea
                {
                    FacilityId = facility.FacilityId,
                    VehicleTypeId = pa.VehicleTypeId,
                    TotalCapacity = pa.TotalCapacity,
                    PricePerHour = pa.PricePerHour,
                    PricePerDay = pa.PricePerHour * 7,
                    PricePerOvernight = pa.PricePerHour * 8,
                    PricePerMonth = pa.PricePerHour * 120
                });
            }
        }

        // Sports Resource + PricingRule
        if (typeCode == "SPORTS")
        {
            var resource = new Resource
            {
                FacilityId = facility.FacilityId,
                SportsTypeId = request.SportsTypeId ?? 1,
                Name = string.IsNullOrWhiteSpace(request.SportsResourceName) ? $"{facility.Name} Main Turf" : request.SportsResourceName.Trim(),
                Description = facility.Description,
                Capacity = 14,
                SlotDurationMinutes = 60,
                Status = "ACTIVE"
            };
            await _dbContext.Resources.AddAsync(resource);

            await _dbContext.PricingRules.AddAsync(new PricingRule
            {
                FacilityId = facility.FacilityId,
                ResourceId = resource.ResourceId,
                PricingModel = PricingModelCode.HOURLY,
                PricePerHour = request.SportsPricePerHour ?? 1200m
            });
        }

        // Rental Plans
        if (typeCode == "RENTAL")
        {
            var plans = request.RentalPlans;
            if (plans != null && plans.Any())
            {
                foreach (var p in plans)
                {
                    Enum.TryParse<FuelPolicy>(p.FuelPolicy, true, out var fp);
                    await _dbContext.RentalPlans.AddAsync(new RentalPlan
                    {
                        FacilityId = facility.FacilityId,
                        Name = p.Name,
                        PricePerDay = p.PricePerDay,
                        PricePerHour = p.PricePerHour,
                        SecurityDepositAmount = p.SecurityDepositAmount,
                        FreeKmPerDay = p.FreeKmPerDay,
                        ExtraKmCharge = p.ExtraKmCharge,
                        LateFeePerHour = 100m,
                        GraceMinutes = 30,
                        HelmetIncluded = p.HelmetIncluded,
                        FuelPolicy = fp,
                        IsActive = true
                    });
                }
            }
            else
            {
                await _dbContext.RentalPlans.AddAsync(new RentalPlan
                {
                    FacilityId = facility.FacilityId,
                    Name = "Standard Daily Plan",
                    PricePerDay = 650m,
                    PricePerHour = 70m,
                    SecurityDepositAmount = 1000m,
                    FreeKmPerDay = 150,
                    ExtraKmCharge = 3m,
                    LateFeePerHour = 100m,
                    GraceMinutes = 30,
                    HelmetIncluded = true,
                    FuelPolicy = FuelPolicy.SAME_TO_SAME,
                    IsActive = true
                });
            }
        }

        // Verification Document
        if (!string.IsNullOrWhiteSpace(request.DocumentUrl) || !string.IsNullOrWhiteSpace(request.DocumentName))
        {
            await _dbContext.OwnerDocuments.AddAsync(new OwnerDocument
            {
                OwnerId = ownerId,
                FacilityId = facility.FacilityId,
                DocumentType = typeCode == "RENTAL" ? DocumentType.AUTHORIZATION : DocumentType.LAND_PROOF,
                DocumentUrl = !string.IsNullOrWhiteSpace(request.DocumentUrl)
                    ? request.DocumentUrl.Trim()
                    : request.DocumentName!.Trim(),
                VerificationStatus = VerificationStatus.PENDING,
                UploadedDate = DateTime.UtcNow
            });
        }

        await _dbContext.SaveChangesAsync();

        var created = await GetFacilityByIdAsync(facility.FacilityId);
        return created ?? throw new InvalidOperationException("Failed to load created facility.");
    }

    public async Task<List<FacilityDto>> GetOwnerFacilitiesAsync(Guid ownerId)
    {
        var facilities = await BaseFacilityQuery()
            .Where(f => f.OwnerId == ownerId)
            .OrderByDescending(f => f.CreatedDate)
            .ToListAsync();

        var now = DateTime.UtcNow;
        var list = new List<FacilityDto>();
        foreach (var f in facilities)
        {
            list.Add(await MapFacilityToDtoAsync(f, now, now.AddHours(2), 0.0));
        }
        return list;
    }

    public async Task<List<FacilityDto>> GetAllFacilitiesForAdminAsync()
    {
        var facilities = await BaseFacilityQuery()
            .OrderByDescending(f => f.Status == FacilityStatusCode.PENDING_REVIEW)
            .ThenByDescending(f => f.CreatedDate)
            .ToListAsync();

        var now = DateTime.UtcNow;
        var list = new List<FacilityDto>();
        foreach (var f in facilities)
        {
            list.Add(await MapFacilityToDtoAsync(f, now, now.AddHours(2), 0.0));
        }
        return list;
    }

    public async Task<FacilityDto?> UpdateFacilityApprovalAsync(Guid facilityId, string status, string? remarks = null)
    {
        var facility = await _dbContext.Facilities.FirstOrDefaultAsync(f => f.FacilityId == facilityId);
        if (facility == null) return null;

        if (!Enum.TryParse<FacilityStatusCode>(status, true, out var statusCode))
        {
            throw new InvalidOperationException($"Invalid facility status '{status}'.");
        }

        facility.Status = statusCode;
        facility.ApprovalStatus = statusCode switch
        {
            FacilityStatusCode.APPROVED => VerificationStatus.APPROVED,
            FacilityStatusCode.REJECTED => VerificationStatus.REJECTED,
            _ => VerificationStatus.PENDING
        };
        facility.UpdatedDate = DateTime.UtcNow;

        var docs = await _dbContext.OwnerDocuments
            .Where(d => d.FacilityId == facilityId)
            .ToListAsync();
        foreach (var doc in docs)
        {
            doc.VerificationStatus = facility.ApprovalStatus;
            if (!string.IsNullOrWhiteSpace(remarks))
            {
                doc.RejectionReason = remarks;
            }
        }

        await _dbContext.SaveChangesAsync();
        return await GetFacilityByIdAsync(facilityId);
    }

    public async Task<decimal> UpdateGlobalCommissionRateAsync(decimal commissionRate)
    {
        if (commissionRate < 0 || commissionRate > 50)
        {
            throw new InvalidOperationException("Commission rate must be between 0% and 50%.");
        }

        var facilities = await _dbContext.Facilities.ToListAsync();
        foreach (var f in facilities)
        {
            f.CommissionRate = commissionRate;
            f.UpdatedDate = DateTime.UtcNow;
        }

        await _dbContext.SaveChangesAsync();
        return commissionRate;
    }

    public async Task<AdminDashboardStatsDto> GetAdminStatsAsync()
    {
        var facilities = await _dbContext.Facilities.AsNoTracking().ToListAsync();
        var bookings = await _dbContext.Bookings.AsNoTracking()
            .Where(b => b.BookingStatus != BookingStatusCode.CANCELLED)
            .ToListAsync();
        var users = await _dbContext.Users.AsNoTracking().ToListAsync();

        decimal grossVolume = bookings.Sum(b => b.TotalAmount);
        decimal totalCommission = bookings.Sum(b => b.PlatformFee);
        decimal avgCommissionRate = facilities.Any()
            ? Math.Round(facilities.Average(f => f.CommissionRate), 1)
            : 10.0m;

        return new AdminDashboardStatsDto(
            TotalFacilities: facilities.Count,
            ApprovedFacilities: facilities.Count(f => f.Status == FacilityStatusCode.APPROVED),
            PendingFacilities: facilities.Count(f => f.Status == FacilityStatusCode.PENDING_REVIEW),
            RejectedFacilities: facilities.Count(f => f.Status == FacilityStatusCode.REJECTED),
            TotalGrossVolume: grossVolume,
            TotalPlatformCommission: totalCommission,
            GlobalCommissionRate: avgCommissionRate,
            TotalUsers: users.Count,
            CustomerCount: users.Count(u => u.UserType == UserType.CUSTOMER),
            OwnerCount: users.Count(u => u.UserType == UserType.OWNER)
        );
    }

    private IQueryable<Facility> BaseFacilityQuery()
    {
        return _dbContext.Facilities
            .AsNoTracking()
            .Include(f => f.FacilityType)
            .Include(f => f.Photos)
            .Include(f => f.FacilityFeatures).ThenInclude(ff => ff.Feature)
            .Include(f => f.ParkingAreas).ThenInclude(pa => pa.VehicleType)
            .Include(f => f.Resources).ThenInclude(r => r.SportsType)
            .Include(f => f.PricingRules)
            .Include(f => f.RentalPlans)
            .Include(f => f.Vehicles).ThenInclude(v => v.VehicleModel)
            .Include(f => f.Reviews);
    }

    private async Task<FacilityDto> MapFacilityToDtoAsync(Facility f, DateTime start, DateTime end, double distKm)
    {
        var parkingDtos = new List<ParkingAreaDto>();
        foreach (var pa in f.ParkingAreas)
        {
            int availableCap = await _availabilityService.GetAvailableParkingCapacityAsync(pa.ParkingAreaId, start, end);
            parkingDtos.Add(new ParkingAreaDto(
                pa.ParkingAreaId,
                pa.VehicleTypeId,
                pa.VehicleType?.Code ?? "",
                pa.VehicleType?.Name ?? "",
                pa.TotalCapacity,
                availableCap,
                pa.PricePerHour,
                pa.PricePerDay,
                pa.PricePerOvernight,
                pa.PricePerMonth
            ));
        }

        var resourceDtos = new List<ResourceDto>();
        foreach (var r in f.Resources)
        {
            bool isAvail = await _availabilityService.IsSportsResourceAvailableAsync(r.ResourceId, start, end);
            decimal price = f.PricingRules
                .FirstOrDefault(pr => pr.ResourceId == r.ResourceId)?.PricePerHour ?? 1200.0m;
            resourceDtos.Add(new ResourceDto(
                r.ResourceId,
                r.Name,
                r.Description,
                r.SportsTypeId,
                r.SportsType?.Name,
                r.Capacity,
                r.SlotDurationMinutes,
                price,
                isAvail
            ));
        }

        // For RENTAL facilities with no Sports Resources, expose active RentalPlans as resource summaries for search cards
        if (f.FacilityType.Code == "RENTAL" && !resourceDtos.Any() && f.RentalPlans.Any())
        {
            foreach (var plan in f.RentalPlans.Where(p => p.IsActive))
            {
                int vehicleCount = f.Vehicles.Count(v => v.RentalPlanId == plan.RentalPlanId && v.Status == VehicleStatus.AVAILABLE);
                resourceDtos.Add(new ResourceDto(
                    plan.RentalPlanId,
                    plan.Name,
                    $"Deposit ₹{plan.SecurityDepositAmount} • {plan.FreeKmPerDay ?? 150} km/day free",
                    null,
                    "RENTAL",
                    vehicleCount > 0 ? vehicleCount : 1,
                    1440,
                    plan.PricePerDay,
                    true
                ));
            }
        }

        var latestDoc = await _dbContext.OwnerDocuments
            .AsNoTracking()
            .Where(d => d.FacilityId == f.FacilityId)
            .OrderByDescending(d => d.UploadedDate)
            .FirstOrDefaultAsync();

        string? docUrl = latestDoc?.DocumentUrl;
        string? docName = !string.IsNullOrWhiteSpace(docUrl)
            ? docUrl.Split('/').Last()
            : null;

        double avgRating = f.Reviews.Any() ? f.Reviews.Average(r => r.Rating) : 4.5;
        int reviewCount = f.Reviews.Count;

        return new FacilityDto(
            f.FacilityId,
            f.Name,
            f.Description,
            f.Address,
            f.District,
            f.State,
            f.PostalCode,
            f.Latitude,
            f.Longitude,
            f.Landmark,
            Math.Round(distKm, 2),
            f.Is24Hours,
            f.OpeningTime.ToString(@"hh\:mm"),
            f.ClosingTime.ToString(@"hh\:mm"),
            f.FacilityType.Code,
            f.Status.ToString(),
            Math.Round(avgRating, 1),
            reviewCount,
            f.Photos.OrderByDescending(p => p.IsPrimary).Select(p => p.ImageUrl).ToList(),
            f.FacilityFeatures.Select(ff => ff.Feature.Name).ToList(),
            parkingDtos,
            resourceDtos,
            f.UpiVpa,
            f.UpiPayeeName,
            f.AcceptsDirectUpi,
            f.AcceptsCash,
            f.OffersDriver,
            f.OffersDelivery,
            f.DeliveryFeeFlat,
            f.DeliveryFeePerKm,
            f.ContactPhone,
            docName,
            docUrl,
            f.CommissionRate
        );
    }

    private static double CalculateHaversineDistanceKm(double lat1, double lon1, double lat2, double lon2)
    {
        var R = 6371; // Earth radius in km
        var dLat = ToRadians(lat2 - lat1);
        var dLon = ToRadians(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRadians(lat1)) * Math.Cos(ToRadians(lat2)) *
                Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return R * c;
    }

    private static double ToRadians(double val) => (Math.PI / 180) * val;
}
