using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TheAbstraction.Application.Commands.User;
using TheAbstraction.Application.Common.Exceptions;
using TheAbstraction.Application.Common.Interfaces.User;
using TheAbstraction.Application.DTOs.User;
using TheAbstraction.Infrastructure.Data;
using TheAbstraction.Infrastructure.Identity;
using TheAbstraction.Domain.Entities;

namespace TheAbstraction.Infrastructure.Services.User;

public class UserProfileService(ApplicationDbContext context, UserManager<ApplicationUser> userManager) : IUserProfileService
{
    public async Task<UserProfileResponseDTO> GetAsync(string userId, CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(userId) ?? throw new NotFoundException("User not found");
        var profile = await context.UserProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        return ToResponse(user, profile ?? new UserProfile { UserId = userId });
    }

    public async Task<UserProfileResponseDTO> UpsertAsync(UpsertUserProfileCommand request, CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(request.UserId) ?? throw new NotFoundException("User not found");
        var profile = await context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == request.UserId, cancellationToken);
        if (profile is null)
        {
            profile = new UserProfile { UserId = request.UserId };
            context.UserProfiles.Add(profile);
        }

        profile.Bio = request.Bio;
        profile.Headline = request.Headline;
        profile.Location = request.Location;
        profile.AvatarUrl = request.AvatarUrl;
        profile.CoverImageUrl = request.CoverImageUrl;
        profile.WebsiteUrl = request.WebsiteUrl;
        profile.Pronouns = request.Pronouns;
        profile.DateOfBirth = request.DateOfBirth;
        profile.Theme = request.Theme;
        profile.AccentColor = request.AccentColor;
        profile.Interests = JsonSerializer.Serialize(request.Interests ?? []);
        profile.Skills = JsonSerializer.Serialize(request.Skills ?? []);
        profile.SocialLinks = JsonSerializer.Serialize(request.SocialLinks ?? []);
        profile.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(user, profile);
    }

    private static UserProfileResponseDTO ToResponse(ApplicationUser user, UserProfile profile) => new()
    {
        UserId = user.Id,
        FullName = user.FullName,
        UserName = user.UserName,
        Bio = profile.Bio,
        Headline = profile.Headline,
        Location = profile.Location,
        AvatarUrl = profile.AvatarUrl,
        CoverImageUrl = profile.CoverImageUrl,
        WebsiteUrl = profile.WebsiteUrl,
        Pronouns = profile.Pronouns,
        DateOfBirth = profile.DateOfBirth,
        Theme = profile.Theme,
        AccentColor = profile.AccentColor,
        Interests = Read<List<string>>(profile.Interests) ?? [],
        Skills = Read<List<string>>(profile.Skills) ?? [],
        SocialLinks = Read<Dictionary<string, string>>(profile.SocialLinks) ?? []
    };

    private static T? Read<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return default;
        try { return JsonSerializer.Deserialize<T>(json); }
        catch (JsonException) { return default; }
    }
}
