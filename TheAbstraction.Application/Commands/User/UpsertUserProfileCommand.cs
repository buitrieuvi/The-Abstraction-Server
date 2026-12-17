#nullable enable
using MediatR;
using TheAbstraction.Application.DTOs.User;
using TheAbstraction.Application.Common.Interfaces.User;

namespace TheAbstraction.Application.Commands.User;

public class UpsertUserProfileCommand : IRequest<UserProfileResponseDTO>
{
    public string UserId { get; set; } = string.Empty;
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

public class UpsertUserProfileCommandHandler(IUserProfileService service) : IRequestHandler<UpsertUserProfileCommand, UserProfileResponseDTO>
{
    public Task<UserProfileResponseDTO> Handle(UpsertUserProfileCommand request, CancellationToken cancellationToken) => service.UpsertAsync(request, cancellationToken);
}
