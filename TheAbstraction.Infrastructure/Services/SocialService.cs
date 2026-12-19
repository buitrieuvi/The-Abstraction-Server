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
                x.Likes.Count, x.Comments.Count, Array.Empty<string>())).ToListAsync(ct);
        var postIds = posts.Select(post => post.Id).ToArray();
        var imageRows = await context.SocialPostImages.AsNoTracking().Where(image => postIds.Contains(image.PostId))
            .OrderBy(image => image.SortOrder).Select(image => new { image.PostId, image.Id }).ToListAsync(ct);
        return posts.Select(post => post with { ImageIds = imageRows.Where(image => image.PostId == post.Id).Select(image => image.Id).ToArray() }).ToList();
    }

    public async Task<SocialPostDto> CreatePostAsync(string userId, string content, IReadOnlyList<PostImageUpload> images, CancellationToken ct)
    {
        await EnsureUserAsync(userId, ct);
        if (string.IsNullOrWhiteSpace(content) && images.Count == 0) throw new BadRequestException("Post content or at least one image is required");
        if (content?.Length > 2000) throw new BadRequestException("Post content cannot exceed 2000 characters");
        if (images.Count > 5) throw new BadRequestException("A post can contain up to 5 images");
        if (images.Any(image => image.Data.Length == 0 || image.Data.Length > 5 * 1024 * 1024 || !IsValidImage(image)))
            throw new BadRequestException("Images must be JPEG, PNG, WebP, or GIF and no larger than 5 MB each");
        var post = new SocialPost { AuthorId = userId, Content = (content ?? string.Empty).Trim() };
        post.Images = images.Select((image, index) => new SocialPostImage
        {
            FileName = Path.GetFileName(image.FileName),
            ContentType = image.ContentType,
            Data = image.Data,
            SortOrder = index
        }).ToList();
        context.SocialPosts.Add(post);
        await context.SaveChangesAsync(ct);
        return new(post.Id, post.AuthorId, post.Content, post.CreatedDate, 0, 0, post.Images.Select(image => image.Id).ToArray());
    }

    public async Task<SocialPostImageContent?> GetPostImageAsync(string userId, string postId, string imageId, CancellationToken ct)
    {
        var postAuthorId = await context.SocialPosts.AsNoTracking().Where(post => post.Id == postId).Select(post => post.AuthorId).FirstOrDefaultAsync(ct);
        if (postAuthorId is null) return null;
        if (postAuthorId != userId && !await context.SocialFriendships.AsNoTracking().AnyAsync(friendship => friendship.Status == SocialFriendship.Accepted &&
            ((friendship.RequesterId == userId && friendship.AddresseeId == postAuthorId) || (friendship.RequesterId == postAuthorId && friendship.AddresseeId == userId)), ct))
            throw new ForbiddenOperationException("You cannot view this post image");
        return await context.SocialPostImages.AsNoTracking().Where(image => image.Id == imageId && image.PostId == postId)
            .Select(image => new SocialPostImageContent(image.FileName, image.ContentType, image.Data)).FirstOrDefaultAsync(ct);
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

    public async Task<SocialPostDto> UpdatePostAsync(string userId, string postId, string content, CancellationToken ct)
    {
        var post = await context.SocialPosts.Include(item => item.Images).Include(item => item.Likes).Include(item => item.Comments)
            .FirstOrDefaultAsync(item => item.Id == postId, ct) ?? throw new NotFoundException("Post not found");
        if (post.AuthorId != userId) throw new ForbiddenOperationException("Only the post author can edit it");
        if (content.Length > 2000 || (string.IsNullOrWhiteSpace(content) && post.Images.Count == 0))
            throw new BadRequestException("Post content is required unless the post contains images, and cannot exceed 2000 characters");
        post.Content = content.Trim();
        post.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(ct);
        return new(post.Id, post.AuthorId, post.Content, post.CreatedDate, post.Likes.Count, post.Comments.Count,
            post.Images.OrderBy(image => image.SortOrder).Select(image => image.Id).ToArray());
    }

    public async Task<IReadOnlyList<SocialPostDto>> GetUserPostsAsync(string viewerId, string authorId, CancellationToken ct)
    {
        if (viewerId != authorId && !await context.SocialFriendships.AsNoTracking().AnyAsync(friendship => friendship.Status == SocialFriendship.Accepted &&
            ((friendship.RequesterId == viewerId && friendship.AddresseeId == authorId) || (friendship.RequesterId == authorId && friendship.AddresseeId == viewerId)), ct))
            throw new ForbiddenOperationException("Only friends can view this user's posts");
        var posts = await context.SocialPosts.AsNoTracking().Where(post => post.AuthorId == authorId)
            .OrderByDescending(post => post.CreatedDate).ThenByDescending(post => post.Id).Take(100)
            .Select(post => new SocialPostDto(post.Id, post.AuthorId, post.Content, post.CreatedDate, post.Likes.Count, post.Comments.Count, Array.Empty<string>()))
            .ToListAsync(ct);
        var ids = posts.Select(post => post.Id).ToArray();
        var imageRows = await context.SocialPostImages.AsNoTracking().Where(image => ids.Contains(image.PostId))
            .OrderBy(image => image.SortOrder).Select(image => new { image.PostId, image.Id }).ToListAsync(ct);
        return posts.Select(post => post with { ImageIds = imageRows.Where(image => image.PostId == post.Id).Select(image => image.Id).ToArray() }).ToList();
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

    public async Task<IReadOnlyList<SocialMessageDto>> GetMessagesAsync(string userId, string otherUserId, int take, CancellationToken ct)
    {
        await EnsureFriendsAsync(userId, otherUserId, ct);
        var messages = await context.SocialMessages.AsNoTracking()
            .Where(message => (message.SenderId == userId && message.RecipientId == otherUserId) || (message.SenderId == otherUserId && message.RecipientId == userId))
            .OrderByDescending(message => message.CreatedDate).Take(take).ToListAsync(ct);
        return messages.OrderBy(message => message.CreatedDate).Select(ToDto).ToList();
    }

    public async Task<SocialMessageDto> SendMessageAsync(string userId, string otherUserId, string content, CancellationToken ct)
    {
        await EnsureFriendsAsync(userId, otherUserId, ct);
        if (string.IsNullOrWhiteSpace(content) || content.Trim().Length > 4000) throw new BadRequestException("Message must contain 1 to 4000 characters");
        var message = new SocialMessage { SenderId = userId, RecipientId = otherUserId, Content = content.Trim() };
        context.SocialMessages.Add(message);
        await context.SaveChangesAsync(ct);
        return ToDto(message);
    }

    private async Task EnsureFriendsAsync(string userId, string otherUserId, CancellationToken ct)
    {
        if (!await context.SocialFriendships.AnyAsync(friendship => friendship.Status == SocialFriendship.Accepted &&
            ((friendship.RequesterId == userId && friendship.AddresseeId == otherUserId) || (friendship.RequesterId == otherUserId && friendship.AddresseeId == userId)), ct))
            throw new ForbiddenOperationException("Chat is available between friends only");
    }

    private static SocialMessageDto ToDto(SocialMessage message) => new(message.Id, message.SenderId, message.RecipientId, message.Content, message.CreatedDate, message.ReadAt);

    public async Task<IReadOnlyList<FriendDto>> GetFriendRequestsAsync(string userId, CancellationToken ct)
    {
        var requests = await context.SocialFriendships.AsNoTracking().Where(x => x.AddresseeId == userId && x.Status == SocialFriendship.Pending)
            .Select(x => new { x.RequesterId, x.Status, x.CreatedDate }).ToListAsync(ct);
        var ids = requests.Select(x => x.RequesterId).ToArray();
        var users = await context.Users.AsNoTracking().Where(x => ids.Contains(x.Id)).Select(x => new { x.Id, x.UserName, x.FullName }).ToListAsync(ct);
        return requests.Join(users, request => request.RequesterId, user => user.Id,
            (request, user) => new FriendDto(user.Id, user.UserName ?? string.Empty, user.FullName, request.Status, request.CreatedDate)).ToList();
    }

    public async Task<IReadOnlyList<FriendDto>> SearchUsersAsync(string userId, string query, CancellationToken ct)
    {
        var term = query.Trim();
        if (term.Length < 2) return [];
        var pattern = $"%{term}%";
        var users = await context.Users.AsNoTracking()
            .Where(user => user.Id != userId &&
                (EF.Functions.Like(user.UserName ?? string.Empty, pattern) || EF.Functions.Like(user.FullName ?? string.Empty, pattern)))
            .OrderBy(user => user.UserName).Take(25)
            .Select(user => new { user.Id, user.UserName, user.FullName }).ToListAsync(ct);
        var ids = users.Select(user => user.Id).ToArray();
        var links = await context.SocialFriendships.AsNoTracking()
            .Where(link => (link.RequesterId == userId && ids.Contains(link.AddresseeId)) || (link.AddresseeId == userId && ids.Contains(link.RequesterId)))
            .ToListAsync(ct);
        return users.Select(user =>
        {
            var link = links.FirstOrDefault(item => item.RequesterId == user.Id || item.AddresseeId == user.Id);
            var status = link is null ? "None" : link.Status == SocialFriendship.Accepted ? "Accepted" : link.RequesterId == userId ? "Sent" : "Received";
            return new FriendDto(user.Id, user.UserName ?? string.Empty, user.FullName ?? string.Empty, status, link?.CreatedDate ?? DateTime.MinValue);
        }).ToList();
    }

    private async Task EnsureUserAsync(string userId, CancellationToken ct)
    {
        if (!await context.Users.AnyAsync(x => x.Id == userId, ct)) throw new NotFoundException("User not found");
    }

    private static bool IsValidImage(PostImageUpload image)
    {
        var data = image.Data;
        return image.ContentType switch
        {
            "image/jpeg" => data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF,
            "image/png" => data.Length >= 8 && data.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            "image/gif" => data.Length >= 6 && (System.Text.Encoding.ASCII.GetString(data, 0, 6) is "GIF87a" or "GIF89a"),
            "image/webp" => data.Length >= 12 && System.Text.Encoding.ASCII.GetString(data, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(data, 8, 4) == "WEBP",
            _ => false
        };
    }
}
