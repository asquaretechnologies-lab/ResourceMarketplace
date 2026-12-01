using System;
using System.Security.Claims;
using System.Threading.Tasks;
using LocalBooking.Application.Interfaces;
using LocalBooking.Domain.Entities;
using LocalBooking.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LocalBooking.API.Controllers;

public record ConfirmUpiPaymentRequestDto(
    Guid BookingId,
    string UpiReference,
    decimal? Amount = null
);

[ApiController]
[Route("api/payments")]
[Authorize]
public class PaymentsController : ControllerBase
{
    private readonly ILocalBookingDbContext _dbContext;

    public PaymentsController(ILocalBookingDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet("upi-intent/{bookingId:guid}")]
    public async Task<IActionResult> GetUpiIntent(Guid bookingId)
    {
        var userId = GetUserId();
        var isAdmin = User.IsInRole("ADMIN");

        var booking = await _dbContext.Bookings
            .AsNoTracking()
            .Include(b => b.Facility)
            .FirstOrDefaultAsync(b => b.BookingId == bookingId);

        if (booking == null)
            return NotFound(new { success = false, message = "Booking not found." });

        if (!isAdmin && booking.UserId != userId && booking.Facility.OwnerId != userId)
            return StatusCode(403, new { success = false, message = "You do not have permission to view payment details for this booking." });

        string vpa = !string.IsNullOrWhiteSpace(booking.Facility.UpiVpa)
            ? booking.Facility.UpiVpa
            : "playandpark@okaxis";
        string payeeName = !string.IsNullOrWhiteSpace(booking.Facility.UpiPayeeName)
            ? booking.Facility.UpiPayeeName
            : booking.Facility.Name;

        string upiUri = $"upi://pay?pa={Uri.EscapeDataString(vpa)}&pn={Uri.EscapeDataString(payeeName)}&am={booking.TotalAmount:F2}&cu=INR&tn={Uri.EscapeDataString(booking.BookingNumber)}";

        return Ok(new
        {
            success = true,
            data = new
            {
                bookingId = booking.BookingId,
                bookingNumber = booking.BookingNumber,
                amount = booking.TotalAmount,
                currency = "INR",
                upiVpa = vpa,
                payeeName,
                upiUri,
                paymentStatus = booking.PaymentStatus.ToString()
            }
        });
    }

    [HttpPost("confirm-upi")]
    public async Task<IActionResult> ConfirmUpiPayment([FromBody] ConfirmUpiPaymentRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.UpiReference) || request.UpiReference.Trim().Length < 6)
            return BadRequest(new { success = false, message = "Please enter a valid UPI UTR / Transaction reference (min 6 characters)." });

        var userId = GetUserId();
        var isAdmin = User.IsInRole("ADMIN");

        var booking = await _dbContext.Bookings
            .Include(b => b.Facility)
            .FirstOrDefaultAsync(b => b.BookingId == request.BookingId);

        if (booking == null)
            return NotFound(new { success = false, message = "Booking not found." });

        if (!isAdmin && booking.UserId != userId && booking.Facility.OwnerId != userId)
            return StatusCode(403, new { success = false, message = "You do not have permission to confirm payment for this booking." });

        decimal paidAmount = request.Amount.HasValue && request.Amount.Value > 0 ? request.Amount.Value : booking.TotalAmount;
        string cleanRef = request.UpiReference.Trim();

        var payment = new Payment
        {
            PaymentId = Guid.NewGuid(),
            BookingId = booking.BookingId,
            PaymentNumber = $"PAY-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(1000, 9999)}",
            TransactionId = cleanRef,
            UpiReference = cleanRef,
            PaymentGateway = "UPI_DIRECT",
            PaymentMethod = "UPI",
            Purpose = booking.BookingType == "RENTAL" ? PaymentPurpose.RENT : PaymentPurpose.BOOKING,
            Amount = paidAmount,
            Currency = "INR",
            Status = PaymentStatusCode.PAID,
            ReceivedByUserId = userId,
            ConfirmedAt = DateTime.UtcNow,
            CreatedDate = DateTime.UtcNow
        };

        booking.PaymentStatus = PaymentStatusCode.PAID;
        booking.UpdatedDate = DateTime.UtcNow;

        await _dbContext.Payments.AddAsync(payment);

        await _dbContext.Notifications.AddAsync(new Notification
        {
            NotificationId = Guid.NewGuid(),
            UserId = booking.UserId,
            Title = "UPI Payment Confirmed",
            Message = $"Payment of ₹{paidAmount:N0} (Ref: {cleanRef}) confirmed for {booking.BookingNumber} at {booking.Facility.Name}.",
            Type = "PAYMENT_CONFIRMED",
            IsRead = false,
            SentDate = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync();

        return Ok(new
        {
            success = true,
            message = "UPI payment confirmed successfully.",
            data = new
            {
                bookingId = booking.BookingId,
                paymentNumber = payment.PaymentNumber,
                upiReference = cleanRef,
                amount = paidAmount,
                paymentStatus = booking.PaymentStatus.ToString()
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

