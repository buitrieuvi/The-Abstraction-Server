
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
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
using TheAbstraction.Infrastructure.Identity;
using TheAbstraction.Infrastructure.Repository.Command.Base;
using TheAbstraction.Infrastructure.Services;
using TheAbstraction.Infrastructure.Services.User;
using TheAbstraction.Domain.Entities;
using TheAbstraction.Api.Hubs;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// 1. CONTROLLERS
// ==========================================
builder.Services.AddControllers();
builder.Services.AddSignalR();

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
if (Encoding.UTF8.GetByteCount(key) < 32)
    throw new InvalidOperationException("Jwt:Key must contain at least 32 bytes.");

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
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(accessToken) && context.HttpContext.Request.Path.StartsWithSegments("/hubs/chat"))
                    context.Token = accessToken;
                return Task.CompletedTask;
            }
        };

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

// AddIdentity configures cookie authentication defaults. This API uses JWT,
// so set the bearer scheme after Identity has been registered.
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
});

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
    var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    if (await roleManager.FindByNameAsync("user") is null)
    {
        var roleResult = await roleManager.CreateAsync(new IdentityRole("user"));
        if (!roleResult.Succeeded)
            throw new InvalidOperationException($"Unable to create the default user role: {string.Join(", ", roleResult.Errors.Select(error => error.Description))}");
    }
    var adminRole = await roleManager.FindByNameAsync("admin");
    if (adminRole is null)
    {
        var result = await roleManager.CreateAsync(new IdentityRole("admin"));
        if (!result.Succeeded) throw new InvalidOperationException($"Unable to create the admin role: {string.Join(", ", result.Errors.Select(error => error.Description))}");
    }
    var bootstrapEmail = builder.Configuration["AdminBootstrap:Email"];
    var bootstrapUserName = builder.Configuration["AdminBootstrap:UserName"];
    var bootstrapPassword = builder.Configuration["AdminBootstrap:Password"];
    if (!string.IsNullOrWhiteSpace(bootstrapEmail) && !string.IsNullOrWhiteSpace(bootstrapUserName) && !string.IsNullOrWhiteSpace(bootstrapPassword))
    {
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var adminUser = await userManager.FindByEmailAsync(bootstrapEmail);
        if (adminUser is null)
        {
            adminUser = new ApplicationUser { Email = bootstrapEmail, UserName = bootstrapUserName, FullName = "Administrator", EmailConfirmed = true };
            var createResult = await userManager.CreateAsync(adminUser, bootstrapPassword);
            if (!createResult.Succeeded) throw new InvalidOperationException($"Unable to create the bootstrap administrator: {string.Join(", ", createResult.Errors.Select(error => error.Description))}");
        }
        if (!await userManager.IsInRoleAsync(adminUser, "admin"))
        {
            var addRoleResult = await userManager.AddToRoleAsync(adminUser, "admin");
            if (!addRoleResult.Succeeded) throw new InvalidOperationException($"Unable to grant the admin role: {string.Join(", ", addRoleResult.Errors.Select(error => error.Description))}");
        }
    }

    await dbContext.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS Categories (Id TEXT NOT NULL CONSTRAINT PK_Categories PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, Name TEXT NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS IX_Categories_Name ON Categories (Name);
        CREATE TABLE IF NOT EXISTS ProductVariants (Id TEXT NOT NULL CONSTRAINT PK_ProductVariants PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, ProductId TEXT NOT NULL, Sku TEXT NOT NULL, Price TEXT NOT NULL, Stock INTEGER NOT NULL, SortOrder INTEGER NOT NULL DEFAULT 0, DynamicAttributes TEXT NOT NULL, CONSTRAINT FK_ProductVariants_Products_ProductId FOREIGN KEY (ProductId) REFERENCES Products (Id) ON DELETE CASCADE);
        CREATE UNIQUE INDEX IF NOT EXISTS IX_ProductVariants_Sku ON ProductVariants (Sku);
        CREATE TABLE IF NOT EXISTS SocialPosts (Id TEXT NOT NULL CONSTRAINT PK_SocialPosts PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, AuthorId TEXT NOT NULL, Content TEXT NOT NULL, CONSTRAINT FK_SocialPosts_AspNetUsers_AuthorId FOREIGN KEY (AuthorId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE);
        CREATE INDEX IF NOT EXISTS IX_SocialPosts_CreatedDate ON SocialPosts (CreatedDate);
        CREATE TABLE IF NOT EXISTS SocialComments (Id TEXT NOT NULL CONSTRAINT PK_SocialComments PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, PostId TEXT NOT NULL, AuthorId TEXT NOT NULL, Content TEXT NOT NULL, CONSTRAINT FK_SocialComments_SocialPosts_PostId FOREIGN KEY (PostId) REFERENCES SocialPosts (Id) ON DELETE CASCADE, CONSTRAINT FK_SocialComments_AspNetUsers_AuthorId FOREIGN KEY (AuthorId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE);
        CREATE INDEX IF NOT EXISTS IX_SocialComments_PostId ON SocialComments (PostId);
        CREATE TABLE IF NOT EXISTS SocialPostLikes (Id TEXT NOT NULL CONSTRAINT PK_SocialPostLikes PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, PostId TEXT NOT NULL, UserId TEXT NOT NULL, CONSTRAINT FK_SocialPostLikes_SocialPosts_PostId FOREIGN KEY (PostId) REFERENCES SocialPosts (Id) ON DELETE CASCADE, CONSTRAINT FK_SocialPostLikes_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE);
        CREATE UNIQUE INDEX IF NOT EXISTS IX_SocialPostLikes_PostId_UserId ON SocialPostLikes (PostId, UserId);
        CREATE TABLE IF NOT EXISTS SocialFriendships (Id TEXT NOT NULL CONSTRAINT PK_SocialFriendships PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, RequesterId TEXT NOT NULL, AddresseeId TEXT NOT NULL, Status TEXT NOT NULL, CONSTRAINT FK_SocialFriendships_AspNetUsers_RequesterId FOREIGN KEY (RequesterId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE, CONSTRAINT FK_SocialFriendships_AspNetUsers_AddresseeId FOREIGN KEY (AddresseeId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE);
        CREATE UNIQUE INDEX IF NOT EXISTS IX_SocialFriendships_RequesterId_AddresseeId ON SocialFriendships (RequesterId, AddresseeId);
        CREATE INDEX IF NOT EXISTS IX_SocialFriendships_AddresseeId_Status ON SocialFriendships (AddresseeId, Status);
        """);
    await dbContext.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS SocialMessages (Id TEXT NOT NULL CONSTRAINT PK_SocialMessages PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, SenderId TEXT NOT NULL, RecipientId TEXT NOT NULL, Content TEXT NOT NULL, ReadAt TEXT NULL, CONSTRAINT FK_SocialMessages_AspNetUsers_SenderId FOREIGN KEY (SenderId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE, CONSTRAINT FK_SocialMessages_AspNetUsers_RecipientId FOREIGN KEY (RecipientId) REFERENCES AspNetUsers (Id) ON DELETE CASCADE);
        CREATE INDEX IF NOT EXISTS IX_SocialMessages_SenderId_RecipientId_CreatedDate ON SocialMessages (SenderId, RecipientId, CreatedDate);
        """);
    await dbContext.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS SocialPostImages (Id TEXT NOT NULL CONSTRAINT PK_SocialPostImages PRIMARY KEY, CreatedDate TEXT NOT NULL, ModifiedDate TEXT NOT NULL, PostId TEXT NOT NULL, FileName TEXT NOT NULL, ContentType TEXT NOT NULL, SortOrder INTEGER NOT NULL, Data BLOB NOT NULL, CONSTRAINT FK_SocialPostImages_SocialPosts_PostId FOREIGN KEY (PostId) REFERENCES SocialPosts (Id) ON DELETE CASCADE);
        CREATE INDEX IF NOT EXISTS IX_SocialPostImages_PostId_SortOrder ON SocialPostImages (PostId, SortOrder);
        """);
    try { await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products ADD COLUMN CategoryId TEXT NOT NULL DEFAULT '';"); }
    catch (Microsoft.Data.Sqlite.SqliteException exception) when (exception.SqliteErrorCode == 1) { }
    try { await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products ADD COLUMN OwnerId TEXT NULL;"); }
    catch (Microsoft.Data.Sqlite.SqliteException exception) when (exception.SqliteErrorCode == 1) { }
    await dbContext.Database.ExecuteSqlRawAsync("CREATE INDEX IF NOT EXISTS IX_Products_OwnerId ON Products (OwnerId);");
    try { await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE ProductVariants ADD COLUMN SortOrder INTEGER NOT NULL DEFAULT 0;"); }
    catch (Microsoft.Data.Sqlite.SqliteException exception) when (exception.SqliteErrorCode == 1) { }
    var hasLegacyCategory = await dbContext.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM pragma_table_info('Products') WHERE name = 'Category'").SingleAsync();
    if (hasLegacyCategory > 0)
    {
        await dbContext.Database.ExecuteSqlRawAsync("""
            INSERT OR IGNORE INTO Categories (Id, CreatedDate, ModifiedDate, Name)
            SELECT lower(hex(randomblob(16))), datetime('now'), datetime('now'), Category
            FROM Products WHERE Category IS NOT NULL AND Category <> '' GROUP BY Category;
            """);
        await dbContext.Database.ExecuteSqlRawAsync("""
            UPDATE Products SET CategoryId = (SELECT c.Id FROM Categories c WHERE c.Name = Products.Category)
            WHERE CategoryId = '';
            """);
        await dbContext.Database.ExecuteSqlRawAsync("DROP INDEX IF EXISTS IX_Products_Category;");
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products DROP COLUMN Category;");
    }
    var hasLegacyPriceAndStock = await dbContext.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM pragma_table_info('Products') WHERE name IN ('Price', 'Stock')").SingleAsync();
    if (hasLegacyPriceAndStock == 2)
    {
        await dbContext.Database.ExecuteSqlRawAsync("""
            INSERT INTO ProductVariants (Id, CreatedDate, ModifiedDate, ProductId, Sku, Price, Stock, DynamicAttributes)
            SELECT lower(hex(randomblob(16))), CreatedDate, ModifiedDate, Id, 'LEGACY-' || Id, Price, Stock, {0} FROM Products p
            WHERE NOT EXISTS (SELECT 1 FROM ProductVariants v WHERE v.ProductId = p.Id);
            """, "{}");
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products DROP COLUMN Price;");
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products DROP COLUMN Stock;");
    }
    var hasProductDynamicAttributes = await dbContext.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM pragma_table_info('Products') WHERE name = 'DynamicAttributes'").SingleAsync();
    if (hasProductDynamicAttributes > 0)
    {
        await dbContext.Database.ExecuteSqlRawAsync("""
            UPDATE ProductVariants
            SET DynamicAttributes = json_patch(
                COALESCE((SELECT p.DynamicAttributes FROM Products p WHERE p.Id = ProductVariants.ProductId), json_object()),
                CASE WHEN json_valid(ProductVariants.DynamicAttributes) THEN ProductVariants.DynamicAttributes ELSE json_object() END)
            WHERE ProductId IN (SELECT Id FROM Products);
            """);
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE Products DROP COLUMN DynamicAttributes;");
    }
    if (!await dbContext.Categories.AnyAsync())
    {
        var categories = new[] { "Electronics", "Fashion", "Home", "Sports", "Books", "Beauty", "Toys", "Office", "Food", "Accessories" }.Select(name => new Category { Name = name }).ToArray();
        dbContext.Categories.AddRange(categories);
        await dbContext.SaveChangesAsync();
    }
}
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
app.MapHub<ChatHub>("/hubs/chat").RequireAuthorization();

// ==========================================
// 15. RUN APPLICATION
// ==========================================
app.Run();

public partial class Program
{
}
