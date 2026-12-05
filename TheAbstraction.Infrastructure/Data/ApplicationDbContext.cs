using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace TheAbstraction.Infrastructure.Data
{
    public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> dbContextOptions) : IdentityDbContext<ApplicationUser>(dbContextOptions)
    {
        public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<UserProfile>().HasIndex(profile => profile.UserId).IsUnique();
            modelBuilder.Entity<UserProfile>().Property(profile => profile.UserId).IsRequired();
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);
        }
    }
}
