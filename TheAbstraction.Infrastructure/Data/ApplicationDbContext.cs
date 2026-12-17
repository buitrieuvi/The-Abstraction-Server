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
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<UserProfile>().HasIndex(profile => profile.UserId).IsUnique();
            modelBuilder.Entity<UserProfile>().Property(profile => profile.UserId).IsRequired();
            modelBuilder.Entity<Category>().HasIndex(category => category.Name).IsUnique();
            modelBuilder.Entity<Product>().HasOne(product => product.Category).WithMany(category => category.Products).HasForeignKey(product => product.CategoryId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<Product>().HasMany(product => product.Variants).WithOne(variant => variant.Product).HasForeignKey(variant => variant.ProductId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<ProductVariant>().HasIndex(variant => variant.Sku).IsUnique();
            modelBuilder.Entity<ProductVariant>().Property(variant => variant.DynamicAttributes).IsRequired();
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);
        }
    }
}
