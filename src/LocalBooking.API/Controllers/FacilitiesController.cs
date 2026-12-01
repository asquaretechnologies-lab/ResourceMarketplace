using System;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.DTOs;
using LocalBooking.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LocalBooking.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FacilitiesController : ControllerBase
{
    private readonly IFacilityService _facilityService;

    public FacilitiesController(IFacilityService facilityService)
    {
        _facilityService = facilityService;
    }

    [HttpGet("search")]
    public async Task<IActionResult> SearchFacilities([FromQuery] FacilitySearchQueryDto query)
    {
        var result = await _facilityService.SearchFacilitiesAsync(query);
        return Ok(new { success = true, count = result.Count, data = result });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetFacilityById(Guid id, [FromQuery] DateTime? startDateTime, [FromQuery] DateTime? endDateTime)
    {
        var facility = await _facilityService.GetFacilityByIdAsync(id, startDateTime, endDateTime);
        if (facility == null)
        {
            return NotFound(new { success = false, message = "Facility not found." });
        }
        return Ok(new { success = true, data = facility });
    }

    [HttpGet("owner")]
    [Authorize(Roles = "OWNER,ADMIN")]
    public async Task<IActionResult> GetOwnerFacilities()
    {
        try
        {
            var ownerId = GetUserId();
            var result = await _facilityService.GetOwnerFacilitiesAsync(ownerId);
            return Ok(new { success = true, count = result.Count, data = result });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpPost]
    [Authorize(Roles = "OWNER,ADMIN")]
    public async Task<IActionResult> CreateFacility([FromBody] CreateFacilityRequestDto request)
    {
        try
        {
            var ownerId = GetUserId();
            var created = await _facilityService.CreateFacilityAsync(ownerId, request);
            return Ok(new { success = true, message = "Facility registered and submitted for admin approval.", data = created });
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
        throw new UnauthorizedAccessException("Valid user authentication token required.");
    }
}
