using MediatR;
using TheAbstraction.Application.Common.Interfaces.User;
using TheAbstraction.Application.DTOs.User;

namespace TheAbstraction.Application.Queries.User;

public record GetUserProfileQuery(string UserId) : IRequest<UserProfileResponseDTO>;

public class GetUserProfileQueryHandler(IUserProfileService service) : IRequestHandler<GetUserProfileQuery, UserProfileResponseDTO>
{
    public Task<UserProfileResponseDTO> Handle(GetUserProfileQuery request, CancellationToken cancellationToken) => service.GetAsync(request.UserId, cancellationToken);
}
