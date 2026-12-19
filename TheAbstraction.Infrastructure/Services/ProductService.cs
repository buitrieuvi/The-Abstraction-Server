using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TheAbstraction.Application.Common.Exceptions;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Product;
using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Data;

namespace TheAbstraction.Infrastructure.Services;

public class ProductService(ApplicationDbContext context) : IProductService
{
    public async Task<ProductResponseDTO> CreateAsync(ProductWriteRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.OwnerId)) throw new BadRequestException("Product owner is required");
        Validate(request);
        await ValidateSkusAsync(request, null, cancellationToken);
        var product = new Product();
        await ApplyAsync(product, request, cancellationToken);
        context.Products.Add(product);
        await context.SaveChangesAsync(cancellationToken);
        return await ToResponseAsync(product, cancellationToken);
    }

    public async Task<ProductResponseDTO> UpdateAsync(string id, string ownerId, ProductWriteRequest request, CancellationToken cancellationToken)
    {
        Validate(request);
        await ValidateSkusAsync(request, id, cancellationToken);
        var product = await context.Products.Include(x => x.Variants).Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == ownerId, cancellationToken)
            ?? throw new NotFoundException("Product not found");
        await ApplyAsync(product, request, cancellationToken);
        product.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return await ToResponseAsync(product, cancellationToken);
    }

    public async Task<bool> DeleteAsync(string id, string ownerId, CancellationToken cancellationToken)
    {
        var product = await context.Products.FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == ownerId, cancellationToken);
        if (product is null) return false;
        context.Products.Remove(product);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteVariantAsync(string productId, string variantId, string ownerId, CancellationToken cancellationToken)
    {
        var product = await context.Products.Include(x => x.Variants).FirstOrDefaultAsync(x => x.Id == productId && x.OwnerId == ownerId, cancellationToken);
        if (product is null) return false;
        var variant = product.Variants.FirstOrDefault(x => x.Id == variantId);
        if (variant is null) return false;
        if (product.Variants.Count == 1)
            context.Products.Remove(product);
        else
        {
            context.ProductVariants.Remove(variant);
            var remaining = product.Variants.Where(x => x.Id != variantId).OrderBy(x => x.SortOrder).ToList();
            for (var i = 0; i < remaining.Count; i++) remaining[i].SortOrder = i;
        }
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<ProductResponseDTO> SortVariantsAsync(string productId, string ownerId, IReadOnlyList<string> variantIds, CancellationToken cancellationToken)
    {
        var product = await context.Products.Include(x => x.Variants).Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == productId && x.OwnerId == ownerId, cancellationToken)
            ?? throw new NotFoundException("Product not found");
        if (variantIds is null || variantIds.Count != product.Variants.Count || variantIds.Distinct(StringComparer.Ordinal).Count() != product.Variants.Count ||
            !variantIds.ToHashSet(StringComparer.Ordinal).SetEquals(product.Variants.Select(x => x.Id)))
            throw new BadRequestException("VariantIds must contain every product variant exactly once");
        var variantsById = product.Variants.ToDictionary(x => x.Id, StringComparer.Ordinal);
        for (var i = 0; i < variantIds.Count; i++) variantsById[variantIds[i]].SortOrder = i;
        product.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return await ToResponseAsync(product, cancellationToken);
    }

    public async Task<ProductResponseDTO> GetAsync(string id, CancellationToken cancellationToken)
    {
        var product = await context.Products.AsNoTracking().Include(x => x.Variants).Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Product not found");
        return await ToResponseAsync(product, cancellationToken);
    }

    public async Task<IReadOnlyList<ProductResponseDTO>> GetAllAsync(CancellationToken cancellationToken)
    {
        var products = await context.Products.AsNoTracking().Include(x => x.Variants).Include(x => x.Category).OrderBy(x => x.Name).ToListAsync(cancellationToken);
        return await ToResponsesAsync(products, cancellationToken);
    }

    public async Task<IReadOnlyList<ProductResponseDTO>> GetMineAsync(string ownerId, CancellationToken cancellationToken)
    {
        var products = await context.Products.AsNoTracking().Include(x => x.Variants).Include(x => x.Category)
            .Where(x => x.OwnerId == ownerId).OrderByDescending(x => x.ModifiedDate).ToListAsync(cancellationToken);
        return await ToResponsesAsync(products, cancellationToken);
    }

    private static void Validate(ProductWriteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) throw new BadRequestException("Product name is required");
        if (string.IsNullOrWhiteSpace(request.CategoryId)) throw new BadRequestException("CategoryId is required");
        if (request.Variants is null || request.Variants.Count == 0) throw new BadRequestException("Product must have at least one SKU");
    }

    private async Task ValidateSkusAsync(ProductWriteRequest request, string? productId, CancellationToken cancellationToken)
    {
        if (request.Variants.Any(v => string.IsNullOrWhiteSpace(v.Sku) || v.Price < 0 || v.Stock < 0))
            throw new BadRequestException("Variant SKU, price, or stock is invalid");
        var skus = request.Variants.Select(v => v.Sku.Trim()).ToArray();
        if (request.Variants.GroupBy(v => v.Sku.Trim(), StringComparer.OrdinalIgnoreCase).Any(g => g.Count() > 1))
            throw new BadRequestException("Duplicate SKU in product");
        var query = context.ProductVariants.AsQueryable();
        if (productId is not null) query = query.Where(v => v.ProductId != productId);
        if (skus.Length > 0 && await query.AnyAsync(v => skus.Contains(v.Sku), cancellationToken))
            throw new BadRequestException("SKU is already in use");
    }

    private async Task ApplyAsync(Product product, ProductWriteRequest request, CancellationToken cancellationToken)
    {
        var category = await context.Categories.FirstOrDefaultAsync(x => x.Id == request.CategoryId, cancellationToken)
            ?? throw new BadRequestException("Category does not exist");
        product.Name = request.Name.Trim();
        product.Description = request.Description ?? string.Empty;
        product.CategoryId = category.Id;
        product.Category = category;
        product.OwnerId ??= request.OwnerId;
        product.Variants.Clear();
        foreach (var variant in request.Variants)
            product.Variants.Add(new ProductVariant { Sku = variant.Sku.Trim(), Price = variant.Price, Stock = variant.Stock, SortOrder = product.Variants.Count, DynamicAttributes = JsonSerializer.Serialize(variant.Attributes) });
    }

    private async Task<ProductResponseDTO> ToResponseAsync(Product product, CancellationToken cancellationToken)
    {
        var owner = string.IsNullOrWhiteSpace(product.OwnerId) ? null : await context.Users.AsNoTracking()
            .Where(x => x.Id == product.OwnerId).Select(x => new { x.FullName, x.UserName }).FirstOrDefaultAsync(cancellationToken);
        return ToResponse(product, owner?.FullName, owner?.UserName);
    }

    private async Task<IReadOnlyList<ProductResponseDTO>> ToResponsesAsync(IReadOnlyList<Product> products, CancellationToken cancellationToken)
    {
        var ownerIds = products.Where(x => !string.IsNullOrWhiteSpace(x.OwnerId)).Select(x => x.OwnerId!).Distinct().ToArray();
        var owners = await context.Users.AsNoTracking().Where(x => ownerIds.Contains(x.Id))
            .Select(x => new { x.Id, x.FullName, x.UserName }).ToDictionaryAsync(x => x.Id, cancellationToken);
        return products.Select(product =>
        {
            owners.TryGetValue(product.OwnerId ?? string.Empty, out var owner);
            return ToResponse(product, owner?.FullName, owner?.UserName);
        }).ToList();
    }

    private static ProductResponseDTO ToResponse(Product product, string? ownerName, string? ownerUserName) => new()
    {
        Id = product.Id, Name = product.Name, Description = product.Description,
        OwnerId = product.OwnerId, OwnerName = ownerName, OwnerUserName = ownerUserName,
        CategoryId = product.CategoryId, CategoryName = product.Category?.Name ?? string.Empty,
        CreatedDate = product.CreatedDate, ModifiedDate = product.ModifiedDate,
        Variants = product.Variants.OrderBy(v => v.SortOrder).Select(v => new ProductVariantResponseDTO { Id = v.Id, Sku = v.Sku, Price = v.Price, Stock = v.Stock, SortOrder = v.SortOrder, Attributes = DeserializeAttributes(v.DynamicAttributes) }).ToList()
    };

    private static Dictionary<string, JsonElement> DeserializeAttributes(string json)
    {
        try { return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json) ?? []; }
        catch (JsonException) { return []; }
    }
}
