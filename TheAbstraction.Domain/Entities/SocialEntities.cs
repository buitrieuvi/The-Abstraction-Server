namespace TheAbstraction.Domain.Entities;

public class SocialPost : BaseEntity
{
    public string AuthorId { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public List<SocialComment> Comments { get; set; } = [];
    public List<SocialPostLike> Likes { get; set; } = [];
}

public class SocialComment : BaseEntity
{
    public string PostId { get; set; } = string.Empty;
    public SocialPost Post { get; set; } = null!;
    public string AuthorId { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
}

public class SocialPostLike : BaseEntity
{
    public string PostId { get; set; } = string.Empty;
    public SocialPost Post { get; set; } = null!;
    public string UserId { get; set; } = string.Empty;
}

public class SocialFriendship : BaseEntity
{
    public string RequesterId { get; set; } = string.Empty;
    public string AddresseeId { get; set; } = string.Empty;
    public string Status { get; set; } = Pending;

    public const string Pending = "Pending";
    public const string Accepted = "Accepted";
}
