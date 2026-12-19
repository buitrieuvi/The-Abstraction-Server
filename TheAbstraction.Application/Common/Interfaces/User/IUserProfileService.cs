using TheAbstraction.Application.Commands.User;
using TheAbstraction.Application.DTOs.User;

namespace TheAbstraction.Application.Common.Interfaces.User;

public interface IUserProfileService
{
    Task<UserProfileResponseDTO> GetAsync(string userId, CancellationToken cancellationToken);
    Task<UserProfileResponseDTO> UpsertAsync(UpsertUserProfileCommand request, CancellationToken cancellationToken);
}
