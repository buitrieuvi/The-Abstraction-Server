using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using TheAbstraction.Application.Commands.User;
using TheAbstraction.Application.DTOs.User;
using TheAbstraction.Application.Queries.User;

namespace TheAbstraction.Api.Controllers.Authentication;

[Route("api/v1/users")]
[ApiController]
[Authorize]
public class UserController(IMediator mediator) : ControllerBase
{
    private string? CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("UserId");
    private bool IsAdmin => User.IsInRole("admin") || User.IsInRole("Administrator");

    [HttpPost]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserCommand command)
    {
        // Public registration must never allow a caller to choose privileged roles.
        command.Roles = ["user"];
        var result = await mediator.Send(command);
        return CreatedAtAction(nameof(GetUserDetails), new { id = result }, new { id = result });
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<UserDetailsResponseDTO>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAllUsers([FromQuery] string? userName)
    {
        if (!string.IsNullOrWhiteSpace(userName))
        {
            var user = await mediator.Send(new GetUserDetailsByUserNameQuery { UserName = userName });
            return Ok(user);
        }

        if (!IsAdmin) return Forbid();
        return Ok(await mediator.Send(new GetAllUsersDetailsQuery()));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(UserDetailsResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUserDetails(string id)
    {
        var result = await mediator.Send(new GetUserDetailsQuery { UserId = id });
        return Ok(result);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateUser(string id, [FromBody] EditUserProfileCommand command)
    {
        if (!IsAdmin && !string.Equals(CurrentUserId, id, StringComparison.Ordinal)) return Forbid();
        command.Id = id;
        var result = await mediator.Send(command);
        return result > 0 ? NoContent() : NotFound();
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "admin,Administrator")]
    public async Task<IActionResult> DeleteUser(string id)
    {
        var result = await mediator.Send(new DeleteUserCommand { UserId = id });
        return result > 0 ? NoContent() : NotFound();
    }

    [HttpGet("{id}/profile")]
    [ProducesResponseType(typeof(UserProfileResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUserProfile(string id)
    {
        return Ok(await mediator.Send(new GetUserProfileQuery(id)));
    }

    [HttpPut("{id}/profile")]
    [ProducesResponseType(typeof(UserProfileResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateUserProfile(string id, [FromBody] UpsertUserProfileCommand command)
    {
        if (!IsAdmin && !string.Equals(CurrentUserId, id, StringComparison.Ordinal)) return Forbid();
        command.UserId = id;
        return Ok(await mediator.Send(command));
    }

    [HttpPut("{id}/roles")]
    [Authorize(Roles = "admin,Administrator")]
    public async Task<IActionResult> UpdateUserRoles(string id, [FromBody] UpdateUserRolesCommand command)
    {
        command.UserId = id;
        var result = await mediator.Send(command);
        return result > 0 ? NoContent() : NotFound();
    }
}
