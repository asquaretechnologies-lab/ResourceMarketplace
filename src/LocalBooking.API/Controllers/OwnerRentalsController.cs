using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.DTOs;
using LocalBooking.Application.Interfaces;
using LocalBooking.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LocalBooking.API.Controllers;

[ApiController]
[Route("api/owner/rentals")]
[Authorize(Roles = "OWNER,STAFF,ADMIN")]
public class OwnerRentalsController : ControllerBase
{
    private readonly IRentalService _rentalService;
    private readonly ILocalBookingDbContext _dbContext;

    public OwnerRentalsController(IRentalService rentalService, ILocalBookingDbContext dbContext)
    {
        _rentalService = rentalService;
        _dbContext = dbContext;
    }

    [HttpGet("vehicle-models")]
    public async Task<IActionResult> GetVehicleModels()
    {
        var models = await _rentalService.GetVehicleModelsAsync();
        return Ok(new { success = true, data = models });
    }

    [HttpGet("vehicles")]
    public async Task<IActionResult> GetVehicles([FromQuery] Guid facilityId)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to access this facility's fleet." });

        var vehicles = await _rentalService.GetOwnerVehiclesAsync(facilityId);
        return Ok(new { success = true, data = vehicles });
    }

    [HttpPost("vehicles")]
    [Authorize(Roles = "OWNER,ADMIN")]
    public async Task<IActionResult> CreateVehicle([FromBody] CreateVehicleRequestDto request)
    {
        if (!await CanAccessFacilityAsync(request.FacilityId))
            return StatusCode(403, new { success = false, message = "You can only add vehicles to your own rental facilities." });

        try
        {
            var userId = GetUserId();
            var vehicle = await _rentalService.CreateVehicleAsync(userId, request);
            return Ok(new { success = true, message = "Vehicle added to fleet successfully.", data = vehicle });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpPatch("vehicles/{id:guid}/status")]
    [Authorize(Roles = "OWNER,STAFF,ADMIN")]
    public async Task<IActionResult> UpdateVehicleStatus(Guid id, [FromBody] UpdateStatusDto dto)
    {
        var vehicleFacilityId = await _dbContext.Vehicles
            .AsNoTracking()
            .Where(v => v.VehicleId == id)
            .Select(v => (Guid?)v.FacilityId)
            .FirstOrDefaultAsync();

        if (!vehicleFacilityId.HasValue)
            return NotFound(new { success = false, message = "Vehicle not found." });

        if (!await CanAccessFacilityAsync(vehicleFacilityId.Value))
            return StatusCode(403, new { success = false, message = "You do not have permission to modify this vehicle." });

        var userId = GetUserId();
        if (!Enum.TryParse<VehicleStatus>(dto.Status, true, out var status))
            return BadRequest(new { success = false, message = "Invalid vehicle status." });

        bool ok = await _rentalService.UpdateVehicleStatusAsync(userId, id, status);
        if (!ok) return NotFound(new { success = false, message = "Vehicle not found." });
        return Ok(new { success = true, message = $"Vehicle status updated to {status}." });
    }

    [HttpGet("plans")]
    public async Task<IActionResult> GetPlans([FromQuery] Guid facilityId)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to view this facility's plans." });

        var plans = await _rentalService.GetRentalPlansAsync(facilityId);
        return Ok(new { success = true, data = plans });
    }

    [HttpPost("plans")]
    [Authorize(Roles = "OWNER,ADMIN")]
    public async Task<IActionResult> CreatePlan([FromBody] CreateRentalPlanRequestDto request)
    {
        if (!await CanAccessFacilityAsync(request.FacilityId))
            return StatusCode(403, new { success = false, message = "You can only create pricing plans for your own facilities." });

        try
        {
            var userId = GetUserId();
            var plan = await _rentalService.CreateRentalPlanAsync(userId, request);
            return Ok(new { success = true, message = "Pricing plan created successfully.", data = plan });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("drivers")]
    public async Task<IActionResult> GetDrivers([FromQuery] Guid facilityId)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to view this facility's drivers." });

        var drivers = await _rentalService.GetDriversAsync(facilityId);
        return Ok(new { success = true, data = drivers });
    }

    [HttpPost("drivers")]
    [Authorize(Roles = "OWNER,ADMIN")]
    public async Task<IActionResult> CreateDriver([FromBody] CreateDriverRequestDto request)
    {
        if (!await CanAccessFacilityAsync(request.FacilityId))
            return StatusCode(403, new { success = false, message = "You can only add drivers to your own facilities." });

        try
        {
            var userId = GetUserId();
            var driver = await _rentalService.CreateDriverAsync(userId, request);
            return Ok(new { success = true, message = "Driver profile created successfully.", data = driver });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("renter-lookup")]
    public async Task<IActionResult> LookupRenter([FromQuery] Guid facilityId, [FromQuery] string phone)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to look up renters for this facility." });

        if (string.IsNullOrWhiteSpace(phone))
            return BadRequest(new { success = false, message = "Phone number is required." });

        var renter = await _rentalService.LookupRenterByPhoneAsync(facilityId, phone);
        return Ok(new { success = true, data = renter });
    }

    [HttpPost("walk-in")]
    [Authorize(Roles = "OWNER,STAFF,ADMIN")]
    public async Task<IActionResult> CreateWalkIn([FromBody] WalkInBookingRequestDto request)
    {
        if (!await CanAccessFacilityAsync(request.FacilityId))
            return StatusCode(403, new { success = false, message = "You can only register walk-in bookings for your own facilities." });

        try
        {
            var staffId = GetUserId();
            var response = await _rentalService.CreateWalkInBookingAsync(staffId, request);
            return Ok(new { success = true, message = "Walk-in booking registered successfully.", data = response });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("today-board")]
    public async Task<IActionResult> GetTodayBoard([FromQuery] Guid facilityId, [FromQuery] DateTime? date)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to view this facility's board." });

        var board = await _rentalService.GetTodayBoardAsync(facilityId, date);
        return Ok(new { success = true, data = board });
    }

    [HttpPost("bookings/{bookingId:guid}/pickup")]
    [Authorize(Roles = "OWNER,STAFF,ADMIN")]
    public async Task<IActionResult> ProcessPickup(Guid bookingId, [FromBody] PickupHandoverRequestDto request)
    {
        if (!await CanAccessBookingFacilityAsync(bookingId))
            return StatusCode(403, new { success = false, message = "You do not have permission to hand over this booking." });

        try
        {
            var staffId = GetUserId();
            bool ok = await _rentalService.ProcessPickupAsync(staffId, bookingId, request);
            if (!ok) return BadRequest(new { success = false, message = "Unable to process pickup handover." });
            return Ok(new { success = true, message = "Vehicle handover recorded. Status changed to ON_RENT." });
        }
        catch (Exception ex)
        {
            var detail = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
            Console.WriteLine($"[PICKUP ERROR] {detail}");
            return BadRequest(new { success = false, message = detail });
        }
    }

    [HttpPost("bookings/{bookingId:guid}/return")]
    [Authorize(Roles = "OWNER,STAFF,ADMIN")]
    public async Task<IActionResult> ProcessReturn(Guid bookingId, [FromBody] ReturnInspectionRequestDto request)
    {
        if (!await CanAccessBookingFacilityAsync(bookingId))
            return StatusCode(403, new { success = false, message = "You do not have permission to inspect return for this booking." });

        try
        {
            var staffId = GetUserId();
            var estimate = await _rentalService.ProcessReturnInspectionAsync(staffId, bookingId, request);
            return Ok(new { success = true, message = "Return inspection recorded. Final charges calculated.", data = estimate });
        }
        catch (Exception ex)
        {
            var detail = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
            Console.WriteLine($"[RETURN ERROR] {detail}");
            return BadRequest(new { success = false, message = detail });
        }
    }

    [HttpPost("bookings/{bookingId:guid}/settle")]
    [Authorize(Roles = "OWNER,STAFF,ADMIN")]
    public async Task<IActionResult> SettleRental(Guid bookingId, [FromBody] SettleRentalRequestDto request)
    {
        if (!await CanAccessBookingFacilityAsync(bookingId))
            return StatusCode(403, new { success = false, message = "You do not have permission to settle this rental." });

        try
        {
            var staffId = GetUserId();
            bool ok = await _rentalService.SettleRentalAsync(staffId, bookingId, request);
            if (!ok) return BadRequest(new { success = false, message = "Unable to complete settlement." });
            return Ok(new { success = true, message = "Rental settled and security deposit refunded/closed successfully." });
        }
        catch (Exception ex)
        {
            var detail = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
            Console.WriteLine($"[SETTLE ERROR] {detail}");
            return BadRequest(new { success = false, message = detail });
        }
    }

    [HttpGet("reports/daily")]
    public async Task<IActionResult> GetDailyReport([FromQuery] Guid facilityId, [FromQuery] DateTime? date)
    {
        if (!await CanAccessFacilityAsync(facilityId))
            return StatusCode(403, new { success = false, message = "You do not have permission to view reports for this facility." });

        var targetDate = date ?? DateTime.UtcNow;
        var report = await _rentalService.GetDailyReportAsync(facilityId, targetDate);
        return Ok(new { success = true, data = report });
    }

    private async Task<bool> CanAccessFacilityAsync(Guid facilityId)
    {
        if (User.IsInRole("ADMIN")) return true;
        var userId = GetUserId();
        return await _dbContext.Facilities
            .AsNoTracking()
            .AnyAsync(f => f.FacilityId == facilityId && f.OwnerId == userId);
    }

    private async Task<bool> CanAccessBookingFacilityAsync(Guid bookingId)
    {
        if (User.IsInRole("ADMIN")) return true;
        var userId = GetUserId();
        return await _dbContext.Bookings
            .AsNoTracking()
            .Include(b => b.Facility)
            .AnyAsync(b => b.BookingId == bookingId && b.Facility.OwnerId == userId);
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (Guid.TryParse(claim, out var userId)) return userId;
        throw new UnauthorizedAccessException("Valid user authentication token required.");
    }
}

public record UpdateStatusDto(string Status);
