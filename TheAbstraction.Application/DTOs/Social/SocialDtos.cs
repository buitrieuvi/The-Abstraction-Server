namespace TheAbstraction.Application.DTOs.Social;

public record SocialPostDto(string Id, string AuthorId, string Content, DateTime CreatedDate, int LikeCount, int CommentCount);
public record SocialCommentDto(string Id, string PostId, string AuthorId, string Content, DateTime CreatedDate);
public record FriendDto(string UserId, string UserName, string FullName, string Status, DateTime CreatedDate);
public record CreatePostRequest(string Content);
public record CreateCommentRequest(string Content);
public record SocialMessageDto(string Id, string SenderId, string RecipientId, string Content, DateTime CreatedDate, DateTime? ReadAt);
