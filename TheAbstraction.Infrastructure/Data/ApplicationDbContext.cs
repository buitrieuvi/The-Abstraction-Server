using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace TheAbstraction.Infrastructure.Data
{
    public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> dbContextOptions) : IdentityDbContext<ApplicationUser>(dbContextOptions)
    {
        public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
        public DbSet<Product> Products => Set<Product>();
        public DbSet<Category> Categories => Set<Category>();
        public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
        public DbSet<SocialPost> SocialPosts => Set<SocialPost>();
        public DbSet<SocialPostImage> SocialPostImages => Set<SocialPostImage>();
        public DbSet<SocialComment> SocialComments => Set<SocialComment>();
        public DbSet<SocialPostLike> SocialPostLikes => Set<SocialPostLike>();
        public DbSet<SocialFriendship> SocialFriendships => Set<SocialFriendship>();
        public DbSet<SocialMessage> SocialMessages => Set<SocialMessage>();
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<UserProfile>().HasIndex(profile => profile.UserId).IsUnique();
            modelBuilder.Entity<UserProfile>().Property(profile => profile.UserId).IsRequired();
            modelBuilder.Entity<Category>().HasIndex(category => category.Name).IsUnique();
            modelBuilder.Entity<Product>().HasOne(product => product.Category).WithMany(category => category.Products).HasForeignKey(product => product.CategoryId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<Product>().HasOne<ApplicationUser>().WithMany().HasForeignKey(product => product.OwnerId).OnDelete(DeleteBehavior.SetNull);
            modelBuilder.Entity<Product>().HasIndex(product => product.OwnerId);
            modelBuilder.Entity<Product>().HasMany(product => product.Variants).WithOne(variant => variant.Product).HasForeignKey(variant => variant.ProductId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<ProductVariant>().HasIndex(variant => variant.Sku).IsUnique();
            modelBuilder.Entity<ProductVariant>().Property(variant => variant.DynamicAttributes).IsRequired();
            modelBuilder.Entity<SocialPost>().HasMany(post => post.Comments).WithOne(comment => comment.Post).HasForeignKey(comment => comment.PostId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialPost>().HasMany(post => post.Likes).WithOne(like => like.Post).HasForeignKey(like => like.PostId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialPost>().HasMany(post => post.Images).WithOne(image => image.Post).HasForeignKey(image => image.PostId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialPostImage>().HasIndex(image => new { image.PostId, image.SortOrder });
            modelBuilder.Entity<SocialPost>().HasOne<ApplicationUser>().WithMany().HasForeignKey(post => post.AuthorId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialComment>().HasOne<ApplicationUser>().WithMany().HasForeignKey(comment => comment.AuthorId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialPostLike>().HasOne<ApplicationUser>().WithMany().HasForeignKey(like => like.UserId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialFriendship>().HasOne<ApplicationUser>().WithMany().HasForeignKey(friendship => friendship.RequesterId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialFriendship>().HasOne<ApplicationUser>().WithMany().HasForeignKey(friendship => friendship.AddresseeId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialPost>().HasIndex(post => post.CreatedDate);
            modelBuilder.Entity<SocialComment>().HasIndex(comment => comment.PostId);
            modelBuilder.Entity<SocialPostLike>().HasIndex(like => new { like.PostId, like.UserId }).IsUnique();
            modelBuilder.Entity<SocialFriendship>().HasIndex(friendship => new { friendship.RequesterId, friendship.AddresseeId }).IsUnique();
            modelBuilder.Entity<SocialFriendship>().HasIndex(friendship => new { friendship.AddresseeId, friendship.Status });
            modelBuilder.Entity<SocialMessage>().HasOne<ApplicationUser>().WithMany().HasForeignKey(message => message.SenderId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialMessage>().HasOne<ApplicationUser>().WithMany().HasForeignKey(message => message.RecipientId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<SocialMessage>().HasIndex(message => new { message.SenderId, message.RecipientId, message.CreatedDate });
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);
        }
    }
}
