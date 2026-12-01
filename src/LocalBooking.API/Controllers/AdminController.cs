using System;
using System.Threading.Tasks;
using LocalBooking.Application.DTOs;
using LocalBooking.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LocalBooking.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "ADMIN")]
public class AdminController : ControllerBase
{
    private readonly IFacilityService _facilityService;

    public AdminController(IFacilityService facilityService)
    {
        _facilityService = facilityService;
    }

    [HttpGet("facilities")]
    public async Task<IActionResult> GetAllFacilities()
    {
        var result = await _facilityService.GetAllFacilitiesForAdminAsync();
        return Ok(new { success = true, count = result.Count, data = result });
    }

    [HttpPatch("facilities/{id:guid}/approval")]
    public async Task<IActionResult> UpdateFacilityApproval(Guid id, [FromBody] AdminFacilityApprovalRequestDto request)
    {
        try
        {
            var updated = await _facilityService.UpdateFacilityApprovalAsync(id, request.Status, request.Remarks);
            if (updated == null)
            {
                return NotFound(new { success = false, message = "Facility not found." });
            }
            return Ok(new { success = true, message = $"Facility status updated to {updated.Status}.", data = updated });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpPatch("settings/commission")]
    public async Task<IActionResult> UpdateCommission([FromBody] AdminCommissionRequestDto request)
    {
        try
        {
            var rate = await _facilityService.UpdateGlobalCommissionRateAsync(request.CommissionRate);
            return Ok(new { success = true, message = $"Global commission rate updated to {rate}%.", data = new { commissionRate = rate } });
        }
        catch (Exception ex)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var stats = await _facilityService.GetAdminStatsAsync();
        return Ok(new { success = true, data = stats });
    }
}

