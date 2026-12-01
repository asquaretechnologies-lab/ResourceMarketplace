using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LocalBooking.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly ILocalBookingDbContext _dbContext;

    public NotificationsController(ILocalBookingDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMyNotifications()
    {
        var userId = GetUserId();
        var items = await _dbContext.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.SentDate)
            .Take(25)
            .Select(n => new
            {
                n.NotificationId,
                n.Title,
                n.Message,
                n.Type,
                n.IsRead,
                n.SentDate
            })
            .ToListAsync();

        return Ok(new { success = true, count = items.Count, data = items });
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<IActionResult> MarkAsRead(Guid id)
    {
        var userId = GetUserId();
        var notification = await _dbContext.Notifications
            .FirstOrDefaultAsync(n => n.NotificationId == id && n.UserId == userId);

        if (notification == null)
            return NotFound(new { success = false, message = "Notification not found." });

        notification.IsRead = true;
        await _dbContext.SaveChangesAsync();
        return Ok(new { success = true });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (Guid.TryParse(claim, out var userId)) return userId;
        throw new UnauthorizedAccessException("Valid authentication token required.");
    }
}

