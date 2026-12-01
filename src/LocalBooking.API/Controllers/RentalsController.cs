using System;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.DTOs;
using LocalBooking.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LocalBooking.API.Controllers;

[ApiController]
[Route("api/rentals")]
public class RentalsController : ControllerBase
{
    private readonly IRentalService _rentalService;

    public RentalsController(IRentalService rentalService)
    {
        _rentalService = rentalService;
    }

    [HttpGet("facilities/{facilityId:guid}/vehicles")]
    [AllowAnonymous]
    public async Task<IActionResult> GetFacilityVehicles(
        Guid facilityId,
        [FromQuery] DateTime? startDateTime,
        [FromQuery] DateTime? endDateTime,
        [FromQuery] string? wheelerType)
    {
        var vehicles = await _rentalService.GetPublicFacilityVehiclesAsync(
            facilityId,
            startDateTime,
            endDateTime,
            wheelerType);

        return Ok(new { success = true, count = vehicles.Count, data = vehicles });
    }

    [HttpPost("bookings")]
    [Authorize]
    public async Task<IActionResult> CreateCustomerRentalBooking([FromBody] CustomerRentalBookingRequestDto request)
    {
        try
        {
            var userId = GetUserId();
            var booking = await _rentalService.CreateCustomerRentalBookingAsync(userId, request);
            return Ok(new { success = true, message = "Vehicle rental booking confirmed!", data = booking });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (Guid.TryParse(claim, out var userId)) return userId;
        throw new UnauthorizedAccessException("Please log in to book a rental vehicle.");
    }
}

