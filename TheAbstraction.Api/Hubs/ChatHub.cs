using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using TheAbstraction.Infrastructure.Services;

namespace TheAbstraction.Api.Hubs;

[Authorize]
public sealed class ChatHub(SocialService social) : Hub
{
    public async Task SendMessage(string recipientId, string content)
    {
        var senderId = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new HubException("User identity is missing.");
        var message = await social.SendMessageAsync(senderId, recipientId, content, Context.ConnectionAborted);
        await Clients.Users(new[] { senderId, recipientId }).SendAsync("MessageReceived", message, Context.ConnectionAborted);
    }
}
