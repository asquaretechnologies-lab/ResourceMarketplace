using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.Interfaces;
using LocalBooking.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LocalBooking.API.Controllers;

public record CreateReviewRequestDto(
    Guid BookingId,
    int Rating,
    string Comment,
    int CleanlinessRating = 5,
    int SecurityRating = 5,
    int ServiceRating = 5,
    int AccessibilityRating = 5
);

[ApiController]
[Route("api/reviews")]
public class ReviewsController : ControllerBase
{
    private readonly ILocalBookingDbContext _dbContext;

    public ReviewsController(ILocalBookingDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet("facility/{facilityId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetFacilityReviews(Guid facilityId)
    {
        var reviews = await _dbContext.Reviews
            .AsNoTracking()
            .Include(r => r.User)
            .Where(r => r.FacilityId == facilityId && r.Status == "PUBLISHED")
            .OrderByDescending(r => r.CreatedDate)
            .Select(r => new
            {
                r.ReviewId,
                r.BookingId,
                r.FacilityId,
                reviewerName = r.User.Name,
                r.Rating,
                r.CleanlinessRating,
                r.SecurityRating,
                r.ServiceRating,
                r.AccessibilityRating,
                r.Comment,
                r.CreatedDate
            })
            .ToListAsync();

        double average = reviews.Any() ? Math.Round(reviews.Average(r => r.Rating), 1) : 0.0;
        return Ok(new { success = true, count = reviews.Count, averageRating = average, data = reviews });
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateReview([FromBody] CreateReviewRequestDto request)
    {
        if (request.Rating < 1 || request.Rating > 5)
            return BadRequest(new { success = false, message = "Rating must be between 1 and 5 stars." });

        var userId = GetUserId();

        var booking = await _dbContext.Bookings
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.BookingId == request.BookingId && b.UserId == userId);

        if (booking == null)
            return NotFound(new { success = false, message = "Booking not found for your account." });

        bool alreadyReviewed = await _dbContext.Reviews
            .AnyAsync(r => r.BookingId == request.BookingId && r.UserId == userId);

        if (alreadyReviewed)
            return BadRequest(new { success = false, message = "You have already submitted a review for this booking." });

        var review = new Review
        {
            ReviewId = Guid.NewGuid(),
            BookingId = booking.BookingId,
            FacilityId = booking.FacilityId,
            UserId = userId,
            Rating = request.Rating,
            CleanlinessRating = Math.Clamp(request.CleanlinessRating, 1, 5),
            SecurityRating = Math.Clamp(request.SecurityRating, 1, 5),
            ServiceRating = Math.Clamp(request.ServiceRating, 1, 5),
            AccessibilityRating = Math.Clamp(request.AccessibilityRating, 1, 5),
            Comment = request.Comment?.Trim() ?? string.Empty,
            Status = "PUBLISHED",
            CreatedDate = DateTime.UtcNow
        };

        await _dbContext.Reviews.AddAsync(review);
        await _dbContext.SaveChangesAsync();

        return Ok(new
        {
            success = true,
            message = "Thank you! Your review has been published.",
            data = new
            {
                review.ReviewId,
                review.BookingId,
                review.FacilityId,
                review.Rating,
                review.Comment,
                review.CreatedDate
            }
        });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (Guid.TryParse(claim, out var userId)) return userId;
        throw new UnauthorizedAccessException("Valid authentication token required.");
    }
}

