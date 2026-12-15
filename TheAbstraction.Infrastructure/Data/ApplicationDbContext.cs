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
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<UserProfile>().HasIndex(profile => profile.UserId).IsUnique();
            modelBuilder.Entity<UserProfile>().Property(profile => profile.UserId).IsRequired();
            modelBuilder.Entity<Product>().HasIndex(product => product.Category);
            modelBuilder.Entity<Product>().Property(product => product.DynamicAttributes).IsRequired();
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);
        }
    }
}
