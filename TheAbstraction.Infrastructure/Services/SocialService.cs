using Microsoft.EntityFrameworkCore;
using TheAbstraction.Application.Common.Exceptions;
using TheAbstraction.Application.DTOs.Social;
using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Data;

namespace TheAbstraction.Infrastructure.Services;

public class SocialService(ApplicationDbContext context)
{
    public async Task<IReadOnlyList<SocialPostDto>> GetFeedAsync(string userId, int page, int pageSize, CancellationToken ct)
    {
        var friendIds = await context.SocialFriendships.AsNoTracking()
            .Where(x => x.Status == SocialFriendship.Accepted && (x.RequesterId == userId || x.AddresseeId == userId))
            .Select(x => x.RequesterId == userId ? x.AddresseeId : x.RequesterId).ToListAsync(ct);
        var authorIds = friendIds.Append(userId).ToArray();
        var posts = await context.SocialPosts.AsNoTracking().Where(x => authorIds.Contains(x.AuthorId))
            .OrderByDescending(x => x.CreatedDate).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new SocialPostDto(x.Id, x.AuthorId, x.Content, x.CreatedDate,
                x.Likes.Count, x.Comments.Count)).ToListAsync(ct);
        return posts;
    }

    public async Task<SocialPostDto> CreatePostAsync(string userId, string content, CancellationToken ct)
    {
        await EnsureUserAsync(userId, ct);
        if (string.IsNullOrWhiteSpace(content)) throw new BadRequestException("Post content is required");
        var post = new SocialPost { AuthorId = userId, Content = content.Trim() };
        context.SocialPosts.Add(post);
        await context.SaveChangesAsync(ct);
        return new(post.Id, post.AuthorId, post.Content, post.CreatedDate, 0, 0);
    }

    public async Task<bool> DeletePostAsync(string userId, string postId, CancellationToken ct)
    {
        var post = await context.SocialPosts.FirstOrDefaultAsync(x => x.Id == postId, ct);
        if (post is null) return false;
        if (post.AuthorId != userId) throw new ForbiddenOperationException("Only the post author can delete it");
        context.SocialPosts.Remove(post);
        await context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<IReadOnlyList<SocialCommentDto>> GetCommentsAsync(string postId, CancellationToken ct)
    {
        if (!await context.SocialPosts.AnyAsync(x => x.Id == postId, ct)) throw new NotFoundException("Post not found");
        return await context.SocialComments.AsNoTracking().Where(x => x.PostId == postId).OrderBy(x => x.CreatedDate)
            .Select(x => new SocialCommentDto(x.Id, x.PostId, x.AuthorId, x.Content, x.CreatedDate)).ToListAsync(ct);
    }

    public async Task<SocialCommentDto> CreateCommentAsync(string userId, string postId, string content, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(content)) throw new BadRequestException("Comment content is required");
        if (!await context.SocialPosts.AnyAsync(x => x.Id == postId, ct)) throw new NotFoundException("Post not found");
        var comment = new SocialComment { PostId = postId, AuthorId = userId, Content = content.Trim() };
        context.SocialComments.Add(comment);
        await context.SaveChangesAsync(ct);
        return new(comment.Id, comment.PostId, comment.AuthorId, comment.Content, comment.CreatedDate);
    }

    public async Task<bool> DeleteCommentAsync(string userId, string commentId, CancellationToken ct)
    {
        var comment = await context.SocialComments.FirstOrDefaultAsync(x => x.Id == commentId, ct);
        if (comment is null) return false;
        if (comment.AuthorId != userId) throw new ForbiddenOperationException("Only the comment author can delete it");
        context.SocialComments.Remove(comment);
        await context.SaveChangesAsync(ct);
        return true;
    }

    public async Task SetLikeAsync(string userId, string postId, bool liked, CancellationToken ct)
    {
        if (!await context.SocialPosts.AnyAsync(x => x.Id == postId, ct)) throw new NotFoundException("Post not found");
        var like = await context.SocialPostLikes.FirstOrDefaultAsync(x => x.PostId == postId && x.UserId == userId, ct);
        if (liked && like is null) context.SocialPostLikes.Add(new SocialPostLike { PostId = postId, UserId = userId });
        if (!liked && like is not null) context.SocialPostLikes.Remove(like);
        await context.SaveChangesAsync(ct);
    }

    public async Task SendFriendRequestAsync(string userId, string addresseeId, CancellationToken ct)
    {
        if (userId == addresseeId) throw new BadRequestException("You cannot send a friend request to yourself");
        await EnsureUserAsync(addresseeId, ct);
        var existing = await context.SocialFriendships.FirstOrDefaultAsync(x =>
            (x.RequesterId == userId && x.AddresseeId == addresseeId) || (x.RequesterId == addresseeId && x.AddresseeId == userId), ct);
        if (existing is not null)
        {
            if (existing.Status == SocialFriendship.Accepted) throw new BadRequestException("You are already friends");
            if (existing.RequesterId == userId) throw new BadRequestException("Friend request already sent");
            throw new BadRequestException("This user already sent you a request; accept it instead");
        }
        context.SocialFriendships.Add(new SocialFriendship { RequesterId = userId, AddresseeId = addresseeId });
        await context.SaveChangesAsync(ct);
    }

    public async Task AcceptFriendRequestAsync(string userId, string requesterId, CancellationToken ct)
    {
        var request = await context.SocialFriendships.FirstOrDefaultAsync(x => x.RequesterId == requesterId && x.AddresseeId == userId && x.Status == SocialFriendship.Pending, ct)
            ?? throw new NotFoundException("Friend request not found");
        request.Status = SocialFriendship.Accepted;
        request.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(ct);
    }

    public async Task<bool> RemoveFriendshipAsync(string userId, string otherUserId, CancellationToken ct)
    {
        var friendship = await context.SocialFriendships.FirstOrDefaultAsync(x =>
            (x.RequesterId == userId && x.AddresseeId == otherUserId) || (x.RequesterId == otherUserId && x.AddresseeId == userId), ct);
        if (friendship is null) return false;
        context.SocialFriendships.Remove(friendship);
        await context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<IReadOnlyList<FriendDto>> GetFriendsAsync(string userId, CancellationToken ct)
    {
        var rows = await context.SocialFriendships.AsNoTracking().Where(x => x.Status == SocialFriendship.Accepted && (x.RequesterId == userId || x.AddresseeId == userId))
            .Select(x => new { UserId = x.RequesterId == userId ? x.AddresseeId : x.RequesterId, x.Status, x.CreatedDate }).ToListAsync(ct);
        var ids = rows.Select(x => x.UserId).ToArray();
        var users = await context.Users.AsNoTracking().Where(x => ids.Contains(x.Id)).Select(x => new { x.Id, x.UserName, x.FullName }).ToListAsync(ct);
        return rows.Join(users, row => row.UserId, user => user.Id, (row, user) => new FriendDto(user.Id, user.UserName ?? string.Empty, user.FullName, row.Status, row.CreatedDate)).ToList();
    }

    public async Task<IReadOnlyList<FriendDto>> GetFriendRequestsAsync(string userId, CancellationToken ct)
    {
        var requests = await context.SocialFriendships.AsNoTracking().Where(x => x.AddresseeId == userId && x.Status == SocialFriendship.Pending)
            .Select(x => new { x.RequesterId, x.Status, x.CreatedDate }).ToListAsync(ct);
        var ids = requests.Select(x => x.RequesterId).ToArray();
        var users = await context.Users.AsNoTracking().Where(x => ids.Contains(x.Id)).Select(x => new { x.Id, x.UserName, x.FullName }).ToListAsync(ct);
        return requests.Join(users, request => request.RequesterId, user => user.Id,
            (request, user) => new FriendDto(user.Id, user.UserName ?? string.Empty, user.FullName, request.Status, request.CreatedDate)).ToList();
    }

    private async Task EnsureUserAsync(string userId, CancellationToken ct)
    {
        if (!await context.Users.AnyAsync(x => x.Id == userId, ct)) throw new NotFoundException("User not found");
    }
}
