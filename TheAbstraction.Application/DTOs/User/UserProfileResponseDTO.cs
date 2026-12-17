#nullable enable
namespace TheAbstraction.Application.DTOs.User;

public class UserProfileResponseDTO
{
    public string UserId { get; set; } = string.Empty;
    public string? FullName { get; set; }
    public string? UserName { get; set; }
    public string? Bio { get; set; }
    public string? Headline { get; set; }
    public string? Location { get; set; }
    public string? AvatarUrl { get; set; }
    public string? CoverImageUrl { get; set; }
    public string? WebsiteUrl { get; set; }
    public string? Pronouns { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public string? Theme { get; set; }
    public string? AccentColor { get; set; }
    public List<string> Interests { get; set; } = [];
    public List<string> Skills { get; set; } = [];
    public Dictionary<string, string> SocialLinks { get; set; } = [];
}
