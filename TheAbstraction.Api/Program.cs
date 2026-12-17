
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;

using TheAbstraction.Api.Middleware;
using TheAbstraction.Application;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.Common.Interfaces.Auth;
using TheAbstraction.Domain.Repositories.Command.Base;
using TheAbstraction.Infrastructure;
using TheAbstraction.Infrastructure.Data;
using TheAbstraction.Infrastructure.Repository.Command.Base;
using TheAbstraction.Infrastructure.Services;
using TheAbstraction.Infrastructure.Services.User;
using TheAbstraction.Domain.Entities;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// 1. CONTROLLERS
// ==========================================
builder.Services.AddControllers();

builder.Services.AddEndpointsApiExplorer();

// ==========================================
// 2. DATABASE - SQLITE
// ==========================================
var connectionString = builder.Configuration
    .GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing."
    );

// ==========================================
// 3. JWT CONFIGURATION
// ==========================================
var key = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key is missing.");

var issuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException("Jwt:Issuer is missing.");

var audience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException("Jwt:Audience is missing.");

var expiryMinutes = builder.Configuration["Jwt:ExpiryMinutes"]
    ?? throw new InvalidOperationException("Jwt:ExpiryMinutes is missing.");

// ==========================================
// 4. JWT AUTHENTICATION
// ==========================================
builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme =
            JwtBearerDefaults.AuthenticationScheme;

        options.DefaultChallengeScheme =
            JwtBearerDefaults.AuthenticationScheme;

        options.DefaultScheme =
            JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = true;
        options.SaveToken = true;

        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,

                ValidIssuer = issuer,
                ValidAudience = audience,

                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(key)
                ),

                ClockSkew = TimeSpan.Zero
            };
    });

// ==========================================
// 5. TOKEN GENERATOR
// ==========================================
builder.Services.AddSingleton<ITokenGenerator>(
    new TokenGenerator(
        key,
        issuer,
        audience,
        expiryMinutes
    )
);

// ==========================================
// 6. APPLICATION & INFRASTRUCTURE
// ==========================================
builder.Services.AddApplicationServices();

builder.Services.AddInfrastructure(builder.Configuration);

// ==========================================
// 7. CORS
// ==========================================
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy
            .WithOrigins("https://localhost:7219")
            .AllowAnyMethod()
            .AllowAnyHeader()
            .AllowCredentials();
    });
});

// ==========================================
// 8. DEPENDENCY INJECTION
// ==========================================
builder.Services.AddHttpContextAccessor();

builder.Services.AddScoped<IIdentityService, IdentityService>();

builder.Services.AddScoped(
    typeof(ICommandRepository<>),
    typeof(CommandRepository<>)
);

// ==========================================
// 9. SWAGGER + JWT
// ==========================================
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "TheAbstraction API",
        Version = "v1",
        Description = "TheAbstraction API Documentation"
    });

    options.AddSecurityDefinition("Bearer",
        new OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "Enter your JWT token."
        });

    options.AddSecurityRequirement(
        new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference
                    {
                        Type = ReferenceType.SecurityScheme,
                        Id = "Bearer"
                    }
                },
                Array.Empty<string>()
            }
        }
    );
});

// ==========================================
// 10. BUILD APPLICATION
// ==========================================
var app = builder.Build();

// ==========================================
// 11. DATABASE MIGRATION
// ==========================================
using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider
        .GetRequiredService<ApplicationDbContext>();

    await dbContext.Database.EnsureCreatedAsync();

    // EnsureCreated does not add new tables to an existing SQLite database.
    await dbContext.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS ProductVariants (
            Id TEXT NOT NULL CONSTRAINT PK_ProductVariants PRIMARY KEY,
            CreatedDate TEXT NOT NULL,
            ModifiedDate TEXT NOT NULL,
            ProductId TEXT NOT NULL,
            Sku TEXT NOT NULL,
            Price TEXT NOT NULL,
            Stock INTEGER NOT NULL,
            DynamicAttributes TEXT NOT NULL,
            CONSTRAINT FK_ProductVariants_Products_ProductId FOREIGN KEY (ProductId) REFERENCES Products (Id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX IF NOT EXISTS IX_ProductVariants_Sku ON ProductVariants (Sku);
        """);
    // Preserve each existing product's current price and stock as its initial SKU.
    await dbContext.Database.ExecuteSqlRawAsync("""
        INSERT INTO ProductVariants (Id, CreatedDate, ModifiedDate, ProductId, Sku, Price, Stock, DynamicAttributes)
        SELECT lower(hex(randomblob(16))), CreatedDate, ModifiedDate, Id, 'LEGACY-' || Id, Price, Stock, DynamicAttributes
        FROM Products p
        WHERE NOT EXISTS (SELECT 1 FROM ProductVariants v WHERE v.ProductId = p.Id);
        """);
    await dbContext.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS Products (
            Id TEXT NOT NULL CONSTRAINT PK_Products PRIMARY KEY,
            CreatedDate TEXT NOT NULL,
            ModifiedDate TEXT NOT NULL,
            Name TEXT NOT NULL,
            Description TEXT NOT NULL,
            Category TEXT NOT NULL,
            SellerId TEXT NULL,
            Price TEXT NOT NULL,
            Stock INTEGER NOT NULL,
            DynamicAttributes TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS IX_Products_Category ON Products (Category);
        """);
    // Add the owner column to databases created before seller ownership was introduced.
    try
    {
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products ADD COLUMN SellerId TEXT NULL;");
    }
    catch (Microsoft.Data.Sqlite.SqliteException exception) when (exception.SqliteErrorCode == 1)
    {
        // The column already exists.
    }

    const string sampleSellerId = "8eae1a5b-2b9b-46b1-a915-14c675ccf5f2";
    // Assign the supplied seller to existing sample products that were seeded before ownership was added.
    await dbContext.Database.ExecuteSqlRawAsync(
        "UPDATE Products SET SellerId = {0} WHERE SellerId IS NULL OR SellerId = ''",
        sampleSellerId);

    if (!await dbContext.Products.AnyAsync())
    {
        var categories = new[] { "Điện tử", "Thời trang", "Nhà cửa", "Thể thao", "Sách", "Làm đẹp", "Đồ chơi", "Văn phòng phẩm", "Ẩm thực", "Phụ kiện" };
        var names = new[] { "Tai nghe", "Áo thun", "Bình giữ nhiệt", "Balo", "Đèn bàn", "Chuột không dây", "Giày chạy bộ", "Sổ tay", "Loa Bluetooth", "Máy xay mini" };
        var colors = new[] { "Đen", "Trắng", "Xanh", "Đỏ", "Bạc" };
        var products = Enumerable.Range(0, 100).Select(i => new Product
        {
            SellerId = sampleSellerId,
            Name = $"{names[i % names.Length]} {(i / names.Length) + 1:00}",
            Description = $"Sản phẩm chất lượng thuộc danh mục {categories[i % categories.Length]}.",
            Category = categories[i % categories.Length],
            Price = 49000m + (i * 17300m % 1951000m),
            Stock = (i * 7) % 101,
            DynamicAttributes = JsonSerializer.Serialize(new Dictionary<string, object>
            {
                ["color"] = colors[i % colors.Length],
                ["brand"] = $"Thương hiệu {(char)('A' + i % 12)}",
                ["weightGrams"] = 100 + (i * 37 % 4900),
                ["warrantyMonths"] = i % 3 == 0 ? 24 : 12,
                ["featured"] = i % 4 == 0
            })
        }).ToList();
        dbContext.Products.AddRange(products);
        await dbContext.SaveChangesAsync();
    }
}

// ==========================================
// 12. SWAGGER MIDDLEWARE
// ==========================================
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/swagger/v1/swagger.json",
            "TheAbstraction API v1"
        );

        options.RoutePrefix = "swagger";
    });
}

// ==========================================
// 13. HTTP MIDDLEWARE PIPELINE
// ==========================================
app.UseHttpsRedirection();

app.UseMiddleware<ExceptionHandlingMiddleware>();

app.UseCors("CorsPolicy");

app.UseAuthentication();

app.UseAuthorization();

// ==========================================
// 14. MAP CONTROLLERS
// ==========================================
app.MapControllers();

// ==========================================
// 15. RUN APPLICATION
// ==========================================
app.Run();

public partial class Program
{
}
