using System.Text;
using LocalBooking.Application.Interfaces;
using LocalBooking.Application.Services;
using LocalBooking.Infrastructure.Data;
using LocalBooking.Infrastructure.Identity;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Add Services to DI
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "Local Resource Booking Platform API (Kerala)",
        Version = "v1",
        Description = "Generic resource booking backend engine for sports facilities and parking spaces."
    });
});

// Configure Database (PostgreSQL with automatic InMemory fallback for local testing)
var rawPgConnString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(rawPgConnString))
{
    rawPgConnString = Environment.GetEnvironmentVariable("DATABASE_URL");
}
if (string.IsNullOrWhiteSpace(rawPgConnString))
{
    rawPgConnString = "Host=localhost;Database=LocalBookingDb;Username=postgres;Password=postgres";
}

var pgConnString = NormalizePostgresConnectionString(rawPgConnString);

bool usePostgres = false;
string? pgConnectionError = null;
try
{
    using var testConn = new Npgsql.NpgsqlConnection(pgConnString);
    testConn.Open();
    usePostgres = true;
}
catch (Exception ex)
{
    usePostgres = false;
    pgConnectionError = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
    Console.WriteLine($"[DB WARNING] PostgreSQL connection failed: {pgConnectionError}");
}

if (usePostgres)
{
    builder.Services.AddDbContext<LocalBookingDbContext>(options =>
        options.UseNpgsql(pgConnString));
    Console.WriteLine("[DB INFO] Using PostgreSQL Database Provider.");
}
else
{
    builder.Services.AddDbContext<LocalBookingDbContext>(options =>
        options.UseInMemoryDatabase("LocalBookingDb"));
    Console.WriteLine("[DB INFO] PostgreSQL not active locally. Using InMemory Database for testing.");
}

// Bind ILocalBookingDbContext interface
builder.Services.AddScoped<ILocalBookingDbContext>(provider => 
    provider.GetRequiredService<LocalBookingDbContext>());

// Bind IJwtTokenGenerator
builder.Services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();

// Application Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IAvailabilityService, AvailabilityService>();
builder.Services.AddScoped<IFacilityService, FacilityService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IRentalService, RentalService>();

// CORS: production origins come from config (Cors:AllowedOrigins, comma-separated or array).
// Development falls back to allow-all for convenience.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? (builder.Configuration["Cors:AllowedOrigins"] ?? string.Empty)
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        if (allowedOrigins.Length > 0)
            policy.WithOrigins(allowedOrigins).AllowAnyMethod().AllowAnyHeader();
        else
        {
            if (!builder.Environment.IsDevelopment())
                Console.WriteLine("[CORS WARNING] Cors:AllowedOrigins not set; allowing ALL origins. Set Cors__AllowedOrigins to your Vercel URL.");
            policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader();
        }
    });
});

// JWT Authentication (must use the SAME settings as JwtTokenGenerator)
var jwtSecret = builder.Configuration["JwtSettings:Secret"] ?? "SuperSecretLocalBookingPlatformKey2026!WithExtraLengthForHS256AlgorithmSafety";
var jwtIssuer = builder.Configuration["JwtSettings:Issuer"] ?? "LocalBookingPlatform";
var jwtAudience = builder.Configuration["JwtSettings:Audience"] ?? "LocalBookingClients";
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
    };
});

var app = builder.Build();

// Configure HTTP Pipeline
// Enable Swagger UI for easy API testing in both Dev and Production
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "LocalBooking API v1");
    c.RoutePrefix = "swagger";
});

app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Auto-seed Database on Startup
string seedStatus = "ok";
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<LocalBookingDbContext>();
    try
    {
        await DatabaseSeeder.SeedAsync(context);
        Console.WriteLine("[DB SEED SUCCESS] Database successfully initialized & seeded!");
    }
    catch (Exception ex)
    {
        seedStatus = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
        Console.WriteLine($"[DB SEED ERROR] {seedStatus}");
    }
}

// Health check endpoint to verify active DB provider (PostgreSQL vs InMemory) and table counts
app.MapGet("/api/health", async (LocalBookingDbContext db) =>
{
    try
    {
        var usersCount = await db.Users.CountAsync();
        var facilitiesCount = await db.Facilities.CountAsync();
        var rentalPlansCount = await db.RentalPlans.CountAsync();
        var vehiclesCount = await db.Vehicles.CountAsync();

        return Results.Ok(new
        {
            status = "ok",
            databaseProvider = usePostgres ? "PostgreSQL" : "InMemory",
            connectionError = pgConnectionError,
            seedStatus,
            counts = new
            {
                users = usersCount,
                facilities = facilitiesCount,
                rentalPlans = rentalPlansCount,
                vehicles = vehiclesCount
            },
            timestampUtc = DateTime.UtcNow
        });
    }
    catch (Exception ex)
    {
        return Results.Json(new
        {
            status = "degraded",
            databaseProvider = usePostgres ? "PostgreSQL" : "InMemory",
            connectionError = pgConnectionError,
            seedStatus,
            queryError = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message,
            timestampUtc = DateTime.UtcNow
        }, statusCode: 500);
    }
});

var port = Environment.GetEnvironmentVariable("PORT") ?? "5168";
app.Run($"http://0.0.0.0:{port}");

static string NormalizePostgresConnectionString(string raw)
{
    var trimmed = raw.Trim();

    // Strip accidental surrounding quotes from dashboard env-var copy/paste
    if ((trimmed.StartsWith('"') && trimmed.EndsWith('"')) ||
        (trimmed.StartsWith('\'') && trimmed.EndsWith('\'')))
    {
        trimmed = trimmed[1..^1].Trim();
    }

    // NpgsqlConnection does not natively accept postgres:// or postgresql:// URIs.
    // Parse them safely (including passwords with unencoded '@' or '#') into an Npgsql key-value string.
    string? withoutScheme = null;
    if (trimmed.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        withoutScheme = trimmed["postgresql://".Length..];
    else if (trimmed.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase))
        withoutScheme = trimmed["postgres://".Length..];

    if (withoutScheme == null)
    {
        return trimmed;
    }

    var csb = new Npgsql.NpgsqlConnectionStringBuilder();

    // Split userinfo@host[:port][/database][?query] on the LAST '@' so passwords containing '@' still work
    var atIndex = withoutScheme.LastIndexOf('@');
    string hostAndPath;
    if (atIndex >= 0)
    {
        var userInfo = withoutScheme[..atIndex];
        hostAndPath = withoutScheme[(atIndex + 1)..];

        var colonIndex = userInfo.IndexOf(':');
        if (colonIndex >= 0)
        {
            csb.Username = SafeUnescape(userInfo[..colonIndex]);
            csb.Password = SafeUnescape(userInfo[(colonIndex + 1)..]);
        }
        else
        {
            csb.Username = SafeUnescape(userInfo);
        }
    }
    else
    {
        hostAndPath = withoutScheme;
    }

    string? queryPart = null;
    var queryIndex = hostAndPath.IndexOf('?');
    if (queryIndex >= 0)
    {
        queryPart = hostAndPath[(queryIndex + 1)..];
        hostAndPath = hostAndPath[..queryIndex];
    }

    var slashIndex = hostAndPath.IndexOf('/');
    string hostPort;
    if (slashIndex >= 0)
    {
        hostPort = hostAndPath[..slashIndex];
        var dbName = hostAndPath[(slashIndex + 1)..].Trim();
        csb.Database = string.IsNullOrEmpty(dbName) ? "postgres" : SafeUnescape(dbName);
    }
    else
    {
        hostPort = hostAndPath;
        csb.Database = "postgres";
    }

    // Parse host and optional port (supporting IPv6 [host]:port)
    if (hostPort.StartsWith('['))
    {
        var closeBracket = hostPort.IndexOf(']');
        if (closeBracket > 0)
        {
            csb.Host = hostPort[1..closeBracket];
            if (closeBracket + 2 <= hostPort.Length && hostPort[closeBracket + 1] == ':' &&
                int.TryParse(hostPort[(closeBracket + 2)..], out var ipv6Port))
            {
                csb.Port = ipv6Port;
            }
        }
    }
    else
    {
        var portColon = hostPort.LastIndexOf(':');
        if (portColon > 0 && int.TryParse(hostPort[(portColon + 1)..], out var parsedPort))
        {
            csb.Host = hostPort[..portColon];
            csb.Port = parsedPort;
        }
        else
        {
            csb.Host = hostPort;
            csb.Port = 5432;
        }
    }

    // Default to SSL Require for cloud Postgres providers like Supabase/Render unless overridden
    csb.SslMode = Npgsql.SslMode.Require;

    if (!string.IsNullOrWhiteSpace(queryPart))
    {
        foreach (var pair in queryPart.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = pair.Split('=', 2);
            var key = SafeUnescape(kv[0]).Trim().ToLowerInvariant();
            var value = kv.Length > 1 ? SafeUnescape(kv[1]).Trim() : string.Empty;

            if (key == "sslmode" && Enum.TryParse<Npgsql.SslMode>(value, ignoreCase: true, out var sslMode))
            {
                csb.SslMode = sslMode;
            }
        }
    }

    return csb.ConnectionString;
}

static string SafeUnescape(string value)
{
    try
    {
        return Uri.UnescapeDataString(value);
    }
    catch
    {
        return value;
    }
}
