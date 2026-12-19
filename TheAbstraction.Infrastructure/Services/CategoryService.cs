using Microsoft.EntityFrameworkCore;
using TheAbstraction.Application.Common.Exceptions;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Category;
using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Data;

namespace TheAbstraction.Infrastructure.Services;

public class CategoryService(ApplicationDbContext context) : ICategoryService
{
    public async Task<IReadOnlyList<CategoryResponseDTO>> GetAllAsync(CancellationToken cancellationToken) =>
        await context.Categories.AsNoTracking().OrderBy(x => x.Name).Select(x => ToResponse(x)).ToListAsync(cancellationToken);

    public async Task<CategoryResponseDTO> GetAsync(string id, CancellationToken cancellationToken)
    {
        var category = await context.Categories.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Category not found");
        return ToResponse(category);
    }

    public async Task<CategoryResponseDTO> CreateAsync(CategoryWriteRequest request, CancellationToken cancellationToken)
    {
        var name = ValidateName(request.Name);
        await EnsureNameAvailableAsync(name, null, cancellationToken);
        var category = new Category { Name = name };
        context.Categories.Add(category);
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(category);
    }

    public async Task<CategoryResponseDTO> UpdateAsync(string id, CategoryWriteRequest request, CancellationToken cancellationToken)
    {
        var category = await context.Categories.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Category not found");
        var name = ValidateName(request.Name);
        await EnsureNameAvailableAsync(name, id, cancellationToken);
        category.Name = name;
        category.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(category);
    }

    public async Task<bool> DeleteAsync(string id, CancellationToken cancellationToken)
    {
        var category = await context.Categories.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (category is null) return false;
        if (await context.Products.AnyAsync(x => x.CategoryId == id, cancellationToken))
            throw new BadRequestException("Cannot delete a category that is assigned to products");
        context.Categories.Remove(category);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static string ValidateName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new BadRequestException("Category name is required");
        name = name.Trim();
        if (name.Length > 100) throw new BadRequestException("Category name cannot exceed 100 characters");
        return name;
    }

    private async Task EnsureNameAvailableAsync(string name, string? exceptId, CancellationToken cancellationToken)
    {
        var normalizedName = name.ToUpper();
        var query = context.Categories.AsQueryable();
        if (exceptId is not null) query = query.Where(x => x.Id != exceptId);
        if (await query.AnyAsync(x => x.Name.ToUpper() == normalizedName, cancellationToken))
            throw new BadRequestException("A category with this name already exists");
    }

    private static CategoryResponseDTO ToResponse(Category category) => new()
    {
        Id = category.Id,
        Name = category.Name,
        CreatedDate = category.CreatedDate,
        ModifiedDate = category.ModifiedDate
    };
}
